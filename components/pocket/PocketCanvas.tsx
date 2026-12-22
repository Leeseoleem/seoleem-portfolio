'use client';

import { useEffect, useMemo } from 'react';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import {
  Color,
  HalfFloatType,
  MathUtils,
  Mesh,
  NearestFilter,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { useDeskStore } from '@/stores/useDeskStore';
import { usePocketStore } from '@/stores/usePocketStore';
import { lcdShades, pocketPalette } from '@/lib/pocket/palette';
import { CAMERA_YAW, dive, player, roomCamera } from '@/lib/pocket/runtime';
import { Confetti, DeviceModel, LCD } from './DeviceModel';
import { Player } from './Player';
import { snapGrid } from './Psx';
import { RoomModel } from './RoomModel';

/** 짧은 변의 렌더 해상도. 이보다 낮추면 물건이 무엇인지 알아보기 어렵다 */
const SHORT_SIDE = 270;
/** 들어가고 나오는 데 걸리는 시간(초) */
const DIVE_SECONDS = 2.4;

const BAYER = /* glsl */ `
  float bayer(vec2 cell) {
    vec2 p = mod(floor(cell), 4.0);
    vec2 a = mod(p, 2.0);
    vec2 b = floor(p / 2.0);
    float fine = a.x * 2.0 + a.y * 3.0 - a.x * a.y * 4.0;
    float coarse = b.x * 2.0 + b.y * 3.0 - b.x * b.y * 4.0;
    return (fine * 4.0 + coarse + 0.5) / 16.0;
  }
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * 액정. 방 그림을 네 단계 색으로 줄여 보여 주다가, 들어가는 동안 원래 색으로 풀린다.
 * 끝에서는 액정 좌표 대신 화면 좌표로 그림을 읽는다. 그래야 방 화면으로 바뀌는 순간 그림이 튀지 않는다.
 */
const LCD_FRAGMENT = /* glsl */ `
  uniform sampler2D uRoom;
  uniform vec2 uResolution;
  uniform vec2 uCrop;
  uniform float uDive;
  uniform vec3 uShades[4];
  varying vec2 vUv;
  ${BAYER}
  void main() {
    float unfold = smoothstep(0.35, 0.95, uDive);
    vec2 screenUv = gl_FragCoord.xy / uResolution;
    vec2 cells = vec2(72.0, 60.0);
    vec2 lcdUv = (floor(vUv * cells) + 0.5) / cells;
    vec2 smoothUv = mix(lcdUv, vUv, smoothstep(0.1, 0.4, uDive));
    vec3 color = texture2D(uRoom, mix((smoothUv - 0.5) * uCrop + 0.5, screenUv, unfold)).rgb;
    float light = pow(clamp(dot(color, vec3(0.3, 0.6, 0.1)), 0.0, 1.0), 0.4545);
    float level = clamp(floor((light * 1.7 - 0.42) * 4.0 + (bayer(vUv * cells) - 0.5) * 0.25), 0.0, 3.0);
    vec3 shade = level < 0.5 ? uShades[0] : level < 1.5 ? uShades[1] : level < 2.5 ? uShades[2] : uShades[3];
    gl_FragColor = vec4(mix(shade, color, smoothstep(0.3, 0.85, uDive)), 1.0);
  }
`;

/** 마지막 단계. 색을 채널당 5비트로 줄이고 그 사이를 점묘로 메운다. PS1이 화면에 내보내던 방식이다 */
const OUTPUT_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uResolution;
  varying vec2 vUv;
  ${BAYER}
  void main() {
    vec3 color = pow(clamp(texture2D(uImage, vUv).rgb, 0.0, 1.0), vec3(0.4545));
    float dither = bayer(vUv * uResolution) - 0.5;
    gl_FragColor = vec4(floor(color * 31.0 + dither + 0.5) / 31.0, 1.0);
  }
`;

/** 렌더 순서와 그림 버퍼를 한데 모은 것. 방 → 액정이 달린 기기 → 화면 순으로 그린다 */
class PocketPipeline {
  readonly room = new Scene();
  readonly device = new Scene();
  readonly deviceCamera = new PerspectiveCamera(35, 1, 0.01, 50);
  private readonly target = new Vector3();
  private readonly roomTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter });
  private readonly deviceTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter });
  private readonly resolution = new Vector2(1, 1);
  private readonly crop = new Vector2(1, 1);
  private readonly outputScene = new Scene();
  private readonly outputCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new PlaneGeometry(2, 2);
  readonly lcdMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: LCD_FRAGMENT,
    uniforms: {
      uRoom: { value: this.roomTarget.texture },
      uResolution: { value: this.resolution },
      uCrop: { value: this.crop },
      uDive: { value: 0 },
      uShades: { value: lcdShades.map((hex) => new Color(hex)) },
    },
  });
  private readonly outputMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: OUTPUT_FRAGMENT,
    uniforms: { uImage: { value: this.roomTarget.texture }, uResolution: { value: this.resolution } },
    depthTest: false,
  });

  constructor() {
    this.room.background = new Color(pocketPalette.room.void);
    this.device.background = new Color(pocketPalette.device.background);
    this.outputScene.add(new Mesh(this.quad, this.outputMaterial));
  }

  resize(width: number, height: number) {
    const scale = SHORT_SIDE / Math.min(width, height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    this.roomTarget.setSize(w, h);
    this.deviceTarget.setSize(w, h);
    this.resolution.set(w, h);
    snapGrid.value.set(w, h);
    const aspect = w / h;
    for (const camera of [roomCamera, this.deviceCamera]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const lcdAspect = LCD.w / LCD.h;
    this.crop.set(Math.min(1, lcdAspect / aspect), Math.min(1, aspect / lcdAspect));
  }

  /** t는 기기 바깥이 0, 방 안이 1 */
  aim(t: number, delta: number) {
    const ease = MathUtils.smootherstep(t, 0, 1);

    // 기기 카메라. 액정이 화면을 덮을 때까지 다가간다
    const cam = this.deviceCamera;
    const half = Math.tan(MathUtils.degToRad(cam.fov / 2));
    const covered = LCD.z + (Math.min(LCD.h / 2 / half, LCD.w / 2 / (half * cam.aspect)) * 0.9);
    const far = Math.max(6.2, 1.55 / (half * cam.aspect));
    const near = MathUtils.smoothstep(t, 0, 0.9);
    // 가로로 넓으면 왼쪽에 제목을 두고 기기는 오른쪽으로 비켜 세운다
    const aside = MathUtils.smoothstep(cam.aspect, 1, 1.5) * -1.15 * (1 - near);
    cam.position.set(aside, MathUtils.lerp(-0.1, LCD.y, near), MathUtils.lerp(far, covered, near));
    cam.lookAt(aside, cam.position.y, 0);

    // 방 카메라. 액정으로 볼 때는 캐릭터를 크게 잡고, 들어오면서 방 전체로 물러난다
    const aspect = roomCamera.aspect;
    const wide = MathUtils.clamp((aspect - 0.6) / 0.9, 0, 1);
    const follow = MathUtils.lerp(0.95, 0.18, wide);
    const roomX = player.x * follow;
    const roomZ = player.z * follow - 0.1 * wide;
    const goalX = MathUtils.lerp(player.x, roomX, ease);
    const goalY = MathUtils.lerp(0.75, MathUtils.lerp(0.7, 0.75, wide), ease);
    const goalZ = MathUtils.lerp(player.z, roomZ, ease);
    // 처음 한 번은 바로 맞추고, 그 뒤로는 조금 늦게 따라간다
    const chase = t < 1 ? 1 : 1 - Math.exp(-delta * 5);
    this.target.set(
      MathUtils.lerp(this.target.x, goalX, chase),
      MathUtils.lerp(this.target.y, goalY, chase),
      MathUtils.lerp(this.target.z, goalZ, chase),
    );
    const roomDistance = MathUtils.lerp(15, Math.max(13, 22 / aspect), wide);
    const distance = MathUtils.lerp(Math.min(9, 3.6 / this.crop.y), roomDistance, ease);
    const pitch = MathUtils.lerp(0.22, 0.58, ease);
    const flat = Math.cos(pitch) * distance;
    roomCamera.position.set(
      this.target.x + Math.sin(CAMERA_YAW) * flat,
      this.target.y + Math.sin(pitch) * distance,
      this.target.z + Math.cos(CAMERA_YAW) * flat,
    );
    roomCamera.lookAt(this.target);
    roomCamera.updateMatrixWorld();
    this.lcdMaterial.uniforms.uDive.value = t;
  }

  render(gl: WebGLRenderer, t: number) {
    gl.setRenderTarget(this.roomTarget);
    gl.render(this.room, roomCamera);
    if (t < 1) {
      gl.setRenderTarget(this.deviceTarget);
      gl.render(this.device, this.deviceCamera);
    }
    this.outputMaterial.uniforms.uImage.value = t < 1 ? this.deviceTarget.texture : this.roomTarget.texture;
    gl.setRenderTarget(null);
    gl.render(this.outputScene, this.outputCamera);
  }

  dispose() {
    this.roomTarget.dispose();
    this.deviceTarget.dispose();
    this.quad.dispose();
    this.lcdMaterial.dispose();
    this.outputMaterial.dispose();
  }
}

function Stage() {
  const size = useThree((s) => s.size);
  const pipeline = useMemo(() => new PocketPipeline(), []);
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useEffect(() => pipeline.resize(size.width, size.height), [pipeline, size]);

  // 우선순위를 주면 R3F가 스스로 그리지 않는다. 버퍼를 거쳐 직접 그린다
  useFrame(({ gl }, delta) => {
    const { stage, arrived, setArrived } = usePocketStore.getState();
    const goal = stage === 'room' ? 1 : 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pace = reduced ? 1 : Math.min(delta, 0.05) / DIVE_SECONDS;
    dive.t = goal > dive.t ? Math.min(goal, dive.t + pace) : Math.max(goal, dive.t - pace);
    if (stage === 'room' && dive.t === 1 && !arrived) setArrived(true);
    pipeline.aim(dive.t, delta);
    pipeline.render(gl, dive.t);
  }, 1);

  return (
    <>
      {createPortal(
        <>
          <hemisphereLight args={[pocketPalette.light.sky, pocketPalette.light.ground, 1.9]} />
          <directionalLight position={[4, 7, 5]} color={pocketPalette.light.sun} intensity={2.1} />
          <RoomModel />
          <Player />
        </>,
        pipeline.room,
      )}
      {createPortal(
        <>
          <hemisphereLight args={[pocketPalette.light.sun, pocketPalette.light.sky, 1.8]} />
          <directionalLight position={[-2.5, 4, 5]} color={pocketPalette.light.sun} intensity={2.2} />
          <Confetti />
          <DeviceModel lcdMaterial={pipeline.lcdMaterial} />
        </>,
        pipeline.device,
      )}
    </>
  );
}

/** 포켓 씬의 캔버스. 내용을 읽는 동안에는 뒤가 가려지므로 그리기를 멈춘다 */
export function PocketCanvas() {
  const opened = usePocketStore((s) => s.opened);
  return (
    <Canvas
      frameloop={opened ? 'never' : 'always'}
      dpr={1}
      gl={{ antialias: false, toneMapping: NoToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          useDeskStore.getState().setCrashed();
        });
      }}
    >
      <Stage />
    </Canvas>
  );
}
