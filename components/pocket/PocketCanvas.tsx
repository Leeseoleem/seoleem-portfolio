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
import { pocketPalette } from '@/lib/pocket/palette';
import { CUSHION_AT, type ThingId } from '@/lib/pocket/layout';
import { sideViewAt, waking } from '@/lib/pocket/waking';
import { TOUCH_QUERY } from '@/lib/pocket/use-touch';
import { closeupOf } from '@/lib/pocket/closeups';
import { CAMERA_YAW, closeup, glance, heading, lens, player, roomCamera, roomClock } from '@/lib/pocket/runtime';
import { Player } from './Player';
import { RoomModel } from './RoomModel';

/** 방을 그리는 점의 상한. 화면의 점 하나하나를 그대로 그리되, 아주 큰 화면과 휴대폰에서 버거워지지 않게 막아 둔다 */
const PIXELS_MAX = 6_000_000;
const PIXELS_MAX_TOUCH = 3_400_000;
/** 점이 성긴 화면(밀도 1)에서는 이만큼 크게 그린 뒤 줄인다. 가느다란 선과 모서리가 매끄러워진다 */
const SUPERSAMPLE = 1.5;
/** 치와와를 비출 때 카메라가 다가가는 정도. 작을수록 가깝다 */
const GLANCE_ZOOM = 0.46;
/** 화면 픽셀 밀도의 상한 */
const DPR_MAX = 3;
/** 한 프레임이 평균 이보다 오래 걸리는 채로 SLOW_SECONDS가 지나면 해상도를 한 단계 낮춘다(초) */
const SLOW_FRAME = 1 / 22;
const SLOW_SECONDS = 3;
/** 해상도의 단계. 뒤로 갈수록 흐리지만 가볍다 */
const QUALITIES = [1, 0.8, 0.65] as const;
/** 방을 내려다보는 기본 각도(라디안) */
const BASE_PITCH = 0.58;
/** 번짐을 만드는 그림의 짧은 변. 해상도와 상관없이 번지는 폭이 같다 */
const GLOW_SIDE = 150;
const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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

/** 말을 건 상대에게 다가가는 시간(초) */
const CLOSEUP_SECONDS = 0.85;
/** 상대가 차지할 화면 높이의 비율과, 대화창만큼 위로 올리는 비율 */
const CLOSEUP_FILL = 0.56;
const CLOSEUP_LIFT = 0.17;

/** 세로 화면에서 조작부 높이의 절반쯤 되는 거리 */
const PAD_LIFT = 1.05;

/** PC에서 아래쪽 안내와 메뉴에 캐릭터가 가리지 않게 방을 올리는 정도 */
const MENU_LIFT = 0.75;

/** 렌더 순서와 그림 버퍼를 한데 모은 것. 방 → 번짐 → 화면 순으로 그린다 */
class PocketPipeline {
  readonly room = new Scene();
  private readonly target = new Vector3();
  /** 카메라가 첫 자리를 잡았는지 */
  private placed = false;
  private focus = 1;
  private glance = 0;
  /** 사용자가 맞춘 화면(lens)을 부드럽게 따라가는 값 */
  private zoom = 1;
  private yaw = 0;
  private pitch = 0;
  /** 아래쪽 조작부에 가리지 않게 방을 화면 위로 올리는 정도 */
  private lift = 0;
  private readonly view = new Vector3();
  private readonly eye = new Vector3();
  /** 말을 건 상대를 비추는 자리. 대화가 끝난 뒤 물러나는 동안에도 쓴다 */
  private readonly closeEye = new Vector3();
  private readonly closeView = new Vector3();
  private closeYaw = 0;
  private talked: ThingId | null = null;
  private approach = 0;
  private readonly dog = new Vector3(CUSHION_AT[0], CUSHION_AT[1] + 0.3, CUSHION_AT[2]);
  private readonly roomTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly glowA = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly glowB = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly outputScene = new Scene();
  private readonly outputCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new PlaneGeometry(2, 2);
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
    this.outputScene.add(this.screen);
  }

  resize(width: number, height: number, dpr: number, quality: number) {
    const short = Math.min(width, height);
    const touch = window.matchMedia(TOUCH_QUERY).matches;
    const limit = Math.sqrt((touch ? PIXELS_MAX_TOUCH : PIXELS_MAX) / (width * height));
    const scale = Math.min(dpr < 1.5 ? SUPERSAMPLE : 1, limit) * quality;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    this.roomTarget.setSize(w, h);
    for (const glow of [this.glowA, this.glowB]) glow.setSize(Math.round((width / short) * GLOW_SIDE), Math.round((height / short) * GLOW_SIDE));
    const aspect = w / h;
    this.lift = touch ? PAD_LIFT * (1 - MathUtils.smoothstep(aspect, 0.8, 1.2)) : MENU_LIFT;
    roomCamera.aspect = aspect;
    roomCamera.updateProjectionMatrix();
  }

  aim(delta: number, reduced: boolean) {
    const aspect = roomCamera.aspect;
    const wide = MathUtils.clamp((aspect - 0.6) / 0.9, 0, 1);
    // 사용자가 크기를 맞춰 두었으면 표정 때문에 다가가지 않는다
    const framed = lens.zoom !== 1;
    this.focus += ((player.focus && !framed ? 1 : 0) - this.focus) * (1 - Math.exp(-delta * 2.5));
    // 확대할수록 캐릭터를 가운데에 둔다
    const follow = MathUtils.lerp(MathUtils.lerp(0.95, MathUtils.lerp(0.35, 0.8, this.focus), wide), 1, MathUtils.clamp((this.zoom - 1) / 0.8, 0, 1));
    const roomX = player.x * follow;
    const roomZ = player.z * follow - 0.1 * wide;
    const goalY = MathUtils.lerp(0.7, 0.75, wide);
    const turn = 1 - Math.exp(-delta * 18);
    this.yaw = MathUtils.lerp(this.yaw, lens.yaw, turn);
    this.pitch = MathUtils.lerp(this.pitch, lens.pitch, turn);
    this.zoom = MathUtils.lerp(this.zoom, lens.zoom, 1 - Math.exp(-delta * 14));
    // 처음 한 번은 바로 맞추고, 그 뒤로는 조금 늦게 따라간다
    const chase = this.placed ? 1 - Math.exp(-delta * 5) : 1;
    this.placed = true;
    this.target.set(
      MathUtils.lerp(this.target.x, roomX, chase),
      MathUtils.lerp(this.target.y, goalY, chase),
      MathUtils.lerp(this.target.z, roomZ, chase),
    );
    // 세로로 좁은 화면에서는 침대가 잘리므로, 치와와가 화낼 때 잠깐 그쪽을 비춘다. 움직임을 줄이라는 설정이면 하지 않는다
    const narrow = 1 - MathUtils.smoothstep(aspect, 0.8, 1.2);
    this.glance += ((glance.on && !reduced ? narrow : 0) - this.glance) * (1 - Math.exp(-delta * 4.5));
    this.view.copy(this.target);
    this.view.lerp(this.dog, this.glance);
    const reach = MathUtils.lerp(MathUtils.lerp(1, 0.72, this.focus) / this.zoom, GLANCE_ZOOM, this.glance);
    this.view.y -= this.lift * reach;
    const distance = MathUtils.lerp(13, Math.max(12, 21 / aspect), wide) * reach;
    const pitch = BASE_PITCH + this.pitch;
    const yaw = CAMERA_YAW + this.yaw + sideViewAt(waking.t);
    this.place(this.eye, this.view, yaw, pitch, distance);

    // 말을 걸면 상대에게 다가가고, 끝나면 보던 자리로 물러난다. 움직임을 줄이라는 설정이면 바로 바뀐다
    const { talk } = usePocketStore.getState();
    if (talk && talk.id !== this.talked) this.frame(talk.id, aspect);
    this.talked = talk?.id ?? null;
    const step = delta / CLOSEUP_SECONDS;
    this.approach = MathUtils.clamp(this.approach + (talk ? step : -step), 0, 1);
    if (reduced) this.approach = talk ? 1 : 0;
    const k = MathUtils.smootherstep(this.approach, 0, 1);
    closeup.k = k;
    heading.yaw = MathUtils.lerp(yaw, this.closeYaw, k);
    roomCamera.position.lerpVectors(this.eye, this.closeEye, k);
    this.view.lerp(this.closeView, k);
    roomCamera.lookAt(this.view);
    roomCamera.updateMatrixWorld();
  }

  /** 상대가 대화창 위쪽에 꽉 차게 들어오는 카메라 자리를 잡는다 */
  private frame(id: ThingId, aspect: number) {
    const { at, w, h, yaw, pitch } = closeupOf(id, player.x, player.z);
    const tall = Math.max(h / CLOSEUP_FILL, w / aspect);
    this.closeYaw = yaw;
    this.closeView.set(...at);
    this.closeView.y -= tall * CLOSEUP_LIFT;
    this.place(this.closeEye, this.closeView, yaw, pitch, tall / 2 / Math.tan(MathUtils.degToRad(roomCamera.fov / 2)));
  }

  /** target에서 yaw, pitch 방향으로 distance만큼 떨어진 자리 */
  private place(out: Vector3, target: Vector3, yaw: number, pitch: number, distance: number) {
    const flat = Math.cos(pitch) * distance;
    out.set(target.x + Math.sin(yaw) * flat, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * flat);
  }

  render(gl: WebGLRenderer) {
    gl.setRenderTarget(this.roomTarget);
    gl.render(this.room, roomCamera);
    const picture = this.roomTarget.texture;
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
    this.glowA.dispose();
    this.glowB.dispose();
    this.blurMaterial.dispose();
    this.quad.dispose();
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
  useEffect(() => pipeline.resize(size.width * dpr, size.height * dpr, dpr, QUALITIES[quality]), [pipeline, size, dpr, quality]);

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

    const { arrived, setArrived } = usePocketStore.getState();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (waking.done && !arrived) setArrived(true);
    pipeline.aim(delta, reduced);
    pipeline.render(gl);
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
