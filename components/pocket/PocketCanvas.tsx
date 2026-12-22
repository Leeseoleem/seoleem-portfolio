'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import {
  Color,
  HalfFloatType,
  MathUtils,
  Mesh,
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
import { CUSHION_AT } from '@/lib/pocket/layout';
import { sideViewAt, waking } from '@/lib/pocket/waking';
import { TOUCH_QUERY } from '@/lib/pocket/use-touch';
import { CAMERA_YAW, dive, glance, heading, lens, player, roomCamera, roomClock } from '@/lib/pocket/runtime';
import { Confetti, DeviceModel, LCD } from './DeviceModel';
import { Player } from './Player';
import { RoomModel } from './RoomModel';

/** 방을 그리는 해상도의 상한(짧은 변). 화면 그대로 또렷하게 그리되 휴대폰이 버거워하지 않게 막아 둔다 */
const SHORT_SIDE_MAX = 900;
/** 치와와를 비출 때 카메라가 다가가는 정도. 작을수록 가깝다 */
const GLANCE_ZOOM = 0.46;
/** 화면 픽셀 밀도의 상한 */
const DPR_MAX = 2;
/** 한 프레임이 평균 이보다 오래 걸리는 채로 SLOW_SECONDS가 지나면 해상도를 한 단계 낮춘다(초) */
const SLOW_FRAME = 1 / 32;
const SLOW_SECONDS = 1.5;
/** 해상도의 단계. 뒤로 갈수록 흐리지만 가볍다 */
const QUALITIES = [1, 0.75, 0.55] as const;
/** 번짐을 만드는 그림의 짧은 변. 해상도와 상관없이 번지는 폭이 같다 */
const GLOW_SIDE = 150;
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
    vec2 at = mix((smoothUv - 0.5) * uCrop + 0.5, screenUv, unfold);
    // 액정 한 칸에 들어가는 만큼을 고루 읽는다. 한 점만 읽으면 윤곽이 자글거린다
    vec2 spread = uCrop / cells / 3.0 * (1.0 - smoothstep(0.1, 0.4, uDive));
    vec3 color = vec3(0.0);
    for (int i = 0; i < 9; i++) color += texture2D(uRoom, at + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * spread).rgb / 9.0;
    float light = pow(clamp(dot(color, vec3(0.3, 0.6, 0.1)), 0.0, 1.0), 0.4545);
    float level = clamp(floor((light * 1.7 - 0.42) * 4.0 + (bayer(vUv * cells) - 0.5) * 0.25), 0.0, 3.0);
    vec3 shade = level < 0.5 ? uShades[0] : level < 1.5 ? uShades[1] : level < 2.5 ? uShades[2] : uShades[3];
    gl_FragColor = vec4(mix(shade, color, smoothstep(0.3, 0.85, uDive)), 1.0);
  }
`;

/** 한 방향으로 번지게 한다. 가로와 세로로 한 번씩 돌린다 */
const BLUR_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(uImage, vUv).rgb * 0.2;
    sum += (texture2D(uImage, vUv + uStep).rgb + texture2D(uImage, vUv - uStep).rgb) * 0.17;
    sum += (texture2D(uImage, vUv + uStep * 2.0).rgb + texture2D(uImage, vUv - uStep * 2.0).rgb) * 0.12;
    sum += (texture2D(uImage, vUv + uStep * 3.0).rgb + texture2D(uImage, vUv - uStep * 3.0).rgb) * 0.075;
    sum += (texture2D(uImage, vUv + uStep * 4.0).rgb + texture2D(uImage, vUv - uStep * 4.0).rgb) * 0.035;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

/**
 * 마지막 단계. 그림은 또렷하게 두고, 화면이나 전등처럼 아주 밝은 곳만 살짝 번지게 한다.
 * 뿌옇지 않게 대비와 채도를 조금 올린다.
 */
const OUTPUT_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform sampler2D uGlow;
  varying vec2 vUv;
  void main() {
    vec3 sharp = pow(clamp(texture2D(uImage, vUv).rgb, 0.0, 1.0), vec3(0.4545));
    vec3 glow = pow(clamp(texture2D(uGlow, vUv).rgb, 0.0, 1.0), vec3(0.4545));
    vec3 color = 1.0 - (1.0 - sharp) * (1.0 - smoothstep(0.7, 1.0, glow) * 0.14);
    color = mix(color, color * color * (3.0 - 2.0 * color), 0.22);
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    gl_FragColor = vec4(mix(vec3(gray), color, 1.1), 1.0);
  }
`;

/** 세로 화면에서 조작부 높이의 절반쯤 되는 거리 */
const PAD_LIFT = 1.05;

/** 렌더 순서와 그림 버퍼를 한데 모은 것. 방 → 액정이 달린 기기 → 화면 순으로 그린다 */
class PocketPipeline {
  readonly room = new Scene();
  readonly device = new Scene();
  readonly deviceCamera = new PerspectiveCamera(35, 1, 0.01, 50);
  private readonly target = new Vector3();
  private focus = 0;
  private glance = 0;
  /** 사용자가 맞춘 화면(lens)을 부드럽게 따라가는 값 */
  private zoom = 1;
  private yaw = 0;
  private pitch = 0;
  /** 아래쪽 조작부에 가리지 않게 방을 화면 위로 올리는 정도 */
  private lift = 0;
  private readonly view = new Vector3();
  private readonly dog = new Vector3(CUSHION_AT[0], CUSHION_AT[1] + 0.3, CUSHION_AT[2]);
  private readonly roomTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly deviceTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly glowA = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly glowB = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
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
    uniforms: { uImage: { value: this.roomTarget.texture }, uGlow: { value: this.glowB.texture } },
    depthTest: false,
  });
  private readonly blurMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: BLUR_FRAGMENT,
    uniforms: { uImage: { value: this.roomTarget.texture }, uStep: { value: new Vector2() } },
    depthTest: false,
  });
  private readonly screen: Mesh<PlaneGeometry, ShaderMaterial> = new Mesh(this.quad, this.outputMaterial);

  constructor() {
    this.room.background = new Color(pocketPalette.room.void);
    this.device.background = new Color(pocketPalette.device.background);
    this.outputScene.add(this.screen);
  }

  resize(width: number, height: number, quality: number) {
    const short = Math.min(width, height);
    const scale = Math.min(1, SHORT_SIDE_MAX / short) * quality;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    this.roomTarget.setSize(w, h);
    this.deviceTarget.setSize(w, h);
    for (const glow of [this.glowA, this.glowB]) glow.setSize(Math.round((width / short) * GLOW_SIDE), Math.round((height / short) * GLOW_SIDE));
    this.resolution.set(w, h);
    const aspect = w / h;
    this.lift = window.matchMedia(TOUCH_QUERY).matches ? PAD_LIFT * (1 - MathUtils.smoothstep(aspect, 0.8, 1.2)) : 0;
    for (const camera of [roomCamera, this.deviceCamera]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const lcdAspect = LCD.w / LCD.h;
    this.crop.set(Math.min(1, lcdAspect / aspect), Math.min(1, aspect / lcdAspect));
  }

  /** t는 기기 바깥이 0, 방 안이 1 */
  aim(t: number, delta: number, reduced: boolean) {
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
    // 사용자가 크기를 맞춰 두었으면 표정 때문에 다가가지 않는다
    const framed = lens.zoom !== 1;
    this.focus += ((player.focus && !framed ? 1 : 0) - this.focus) * (1 - Math.exp(-delta * 2.5));
    // 확대할수록 캐릭터를 가운데에 둔다
    const follow = MathUtils.lerp(MathUtils.lerp(0.95, MathUtils.lerp(0.35, 0.8, this.focus), wide), 1, MathUtils.clamp((this.zoom - 1) / 0.8, 0, 1));
    const roomX = player.x * follow;
    const roomZ = player.z * follow - 0.1 * wide;
    const goalX = MathUtils.lerp(player.x, roomX, ease);
    const goalY = MathUtils.lerp(0.75, MathUtils.lerp(0.7, 0.75, wide), ease);
    const goalZ = MathUtils.lerp(player.z, roomZ, ease);
    const turn = 1 - Math.exp(-delta * 18);
    this.yaw = MathUtils.lerp(this.yaw, lens.yaw, turn);
    this.pitch = MathUtils.lerp(this.pitch, lens.pitch, turn);
    this.zoom = MathUtils.lerp(this.zoom, lens.zoom, 1 - Math.exp(-delta * 14));
    // 처음 한 번은 바로 맞추고, 그 뒤로는 조금 늦게 따라간다
    const chase = t < 1 ? 1 : 1 - Math.exp(-delta * 5);
    this.target.set(
      MathUtils.lerp(this.target.x, goalX, chase),
      MathUtils.lerp(this.target.y, goalY, chase),
      MathUtils.lerp(this.target.z, goalZ, chase),
    );
    // 세로로 좁은 화면에서는 침대가 잘리므로, 치와와가 화낼 때 잠깐 그쪽을 비춘다. 움직임을 줄이라는 설정이면 하지 않는다
    const narrow = 1 - MathUtils.smoothstep(aspect, 0.8, 1.2);
    this.glance += ((glance.on && !reduced ? narrow : 0) - this.glance) * (1 - Math.exp(-delta * 4.5));
    this.view.copy(this.target);
    this.view.lerp(this.dog, this.glance);
    const reach = MathUtils.lerp(MathUtils.lerp(1, 0.72, this.focus) / this.zoom, GLANCE_ZOOM, this.glance);
    this.view.y -= this.lift * ease * reach;
    const roomDistance = MathUtils.lerp(13, Math.max(12, 21 / aspect), wide) * reach;
    const distance = MathUtils.lerp(Math.min(9, (waking.done ? 3.6 : 3) / this.crop.y), roomDistance, ease);
    const pitch = MathUtils.lerp(waking.done ? 0.22 : 0.5, 0.58 + this.pitch, ease);
    heading.yaw = CAMERA_YAW + this.yaw * ease + sideViewAt(waking.t);
    const flat = Math.cos(pitch) * distance;
    roomCamera.position.set(
      this.view.x + Math.sin(heading.yaw) * flat,
      this.view.y + Math.sin(pitch) * distance,
      this.view.z + Math.cos(heading.yaw) * flat,
    );
    roomCamera.lookAt(this.view);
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
    const picture = t < 1 ? this.deviceTarget.texture : this.roomTarget.texture;
    const { uImage, uStep } = this.blurMaterial.uniforms;
    this.screen.material = this.blurMaterial;
    uImage.value = picture;
    uStep.value.set(1 / this.glowA.width, 0);
    gl.setRenderTarget(this.glowA);
    gl.render(this.outputScene, this.outputCamera);
    uImage.value = this.glowA.texture;
    uStep.value.set(0, 1 / this.glowA.height);
    gl.setRenderTarget(this.glowB);
    gl.render(this.outputScene, this.outputCamera);

    this.screen.material = this.outputMaterial;
    this.outputMaterial.uniforms.uImage.value = picture;
    gl.setRenderTarget(null);
    gl.render(this.outputScene, this.outputCamera);
  }

  dispose() {
    this.roomTarget.dispose();
    this.deviceTarget.dispose();
    this.glowA.dispose();
    this.glowB.dispose();
    this.blurMaterial.dispose();
    this.quad.dispose();
    this.lcdMaterial.dispose();
    this.outputMaterial.dispose();
  }
}

function Stage() {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const [quality, setQuality] = useState(0);
  const pace = useRef({ frame: 0, slowFor: 0 });
  const pipeline = useMemo(() => new PocketPipeline(), []);
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useEffect(() => pipeline.resize(size.width * dpr, size.height * dpr, QUALITIES[quality]), [pipeline, size, dpr, quality]);

  // 우선순위를 주면 R3F가 스스로 그리지 않는다. 버퍼를 거쳐 직접 그린다
  useFrame(({ gl }, delta) => {
    // 멈췄다 돌아온 첫 프레임처럼 튀는 값은 0.1초로 눌러 평균을 낸다
    const p = pace.current;
    p.frame += (Math.min(delta, 0.1) - p.frame) * 0.1;
    p.slowFor = p.frame > SLOW_FRAME ? p.slowFor + Math.min(delta, 0.1) : 0;
    if (p.slowFor > SLOW_SECONDS && quality < QUALITIES.length - 1) {
      p.slowFor = 0;
      setQuality(quality + 1);
    }

    const { stage, arrived, setArrived } = usePocketStore.getState();
    const goal = stage === 'room' ? 1 : 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = reduced ? 1 : Math.min(delta, 0.05) / DIVE_SECONDS;
    dive.t = goal > dive.t ? Math.min(goal, dive.t + step) : Math.max(goal, dive.t - step);
    if (stage === 'room' && dive.t === 1 && waking.done && !arrived) setArrived(true);
    pipeline.aim(dive.t, delta, reduced);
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

/** 한 프레임이 길어져도 시간은 이만큼만 흐른다(초) */
const LONGEST_FRAME = 0.1;

/** 씬의 시계를 민다. 다른 움직임보다 먼저 돌도록 순서를 앞에 둔다 */
function Ticker() {
  useFrame((_, delta) => {
    roomClock.now += Math.min(delta, LONGEST_FRAME);
  }, -1);
  return null;
}

/** 포켓 씬의 캔버스. 내용을 읽는 동안에는 뒤가 가려지므로 그리기를 멈춘다 */
export function PocketCanvas() {
  const opened = usePocketStore((s) => s.opened);
  return (
    <Canvas
      frameloop={opened ? 'never' : 'always'}
      dpr={[1, DPR_MAX]}
      gl={{ antialias: false, toneMapping: NoToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          useDeskStore.getState().setCrashed();
        });
      }}
    >
      <Ticker />
      <Stage />
    </Canvas>
  );
}
