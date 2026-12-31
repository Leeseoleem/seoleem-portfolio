'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import {
  BasicShadowMap,
  Color,
  HalfFloatType,
  MathUtils,
  Material,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  NoToneMapping,
  Object3D,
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
import { CUSHION_AT, ROOM_D, ROOM_W, type ThingId } from '@/lib/pocket/layout';
import { sideViewAt, waking } from '@/lib/pocket/waking';
import { makeLawn } from '@/lib/pocket/textures';
import { TOUCH_QUERY } from '@/lib/pocket/use-touch';
import { closeupOf } from '@/lib/pocket/closeups';
import { CAMERA_YAW, closeup, glance, heading, lens, orbit, player, roomCamera, roomClock } from '@/lib/pocket/runtime';
import { Player } from './Player';
import { RoomModel } from './RoomModel';

/** 방을 그리는 점의 상한. 화면의 점 하나하나를 그대로 그리되, 아주 큰 화면과 휴대폰에서 버거워지지 않게 막아 둔다 */
const PIXELS_MAX = 4_800_000;
const PIXELS_MAX_TOUCH = 2_000_000;
/** 점이 성긴 화면(밀도 1)에서는 이만큼 크게 그린 뒤 줄인다. 가느다란 선과 모서리가 매끄러워진다 */
const SUPERSAMPLE = 1.5;
/** 치와와를 비출 때 카메라가 다가가는 정도. 작을수록 가깝다 */
const GLANCE_ZOOM = 0.46;
/** 화면 픽셀 밀도의 상한. 2를 넘기면 눈에 띄는 차이 없이 무거워지기만 한다 */
const DPR_MAX = 2;
/** 이만큼의 구간마다 속도를 재서, 한 프레임이 평균 SLOW_FRAME보다 오래 걸리면 해상도를 낮춘다(초) */
const WINDOW = 1.2;
const SLOW_FRAME = 1 / 42;
/** 처음과 해상도를 바꾼 직후에는 준비하느라 느리므로 이만큼의 프레임을 재지 않는다 */
const WARMUP = 2;
/** 해상도의 배율과 모서리를 다듬는 횟수. 뒤로 갈수록 흐리지만 가볍다. 마지막 두 단계는 그래픽 가속이 없는 기기를 위한 것이다 */
const QUALITIES = [
  { scale: 1, samples: 2 },
  { scale: 0.82, samples: 2 },
  { scale: 0.68, samples: 2 },
  { scale: 0.52, samples: 0 },
  { scale: 0.38, samples: 0 },
] as const;
/** 기준보다 이만큼 더 느리면 한 번에 두 단계씩 낮춘다 */
const FAR_TOO_SLOW = 2.5;
/** 한 단계 낮췄는데 이만큼도 빨라지지 않으면 해상도 탓이 아니다. 되돌리고 더 낮추지 않는다 */
const WORTH = 0.9;
/** 멈췄다 돌아온 프레임처럼 튀는 값은 이만큼으로 친다(초) */
const SPIKE = 0.5;
/** 이보다 자주 그리지 않는다(초). 주사율이 높은 화면에서 같은 그림을 두 배로 그리지 않게 한다 */
const SHORTEST_FRAME = 1 / 75;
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

/**
 * 도트 화풍의 마지막 단계. 색 수를 줄이고 그 사이는 바둑판 점무늬로 섞는다.
 * 2000년대 PC 게임처럼 대비와 채도를 높인다.
 */
const PIXEL_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uSize;
  varying vec2 vUv;
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
  }
  void main() {
    vec2 cell = floor(vUv * uSize);
    vec3 color = pow(clamp(texture2D(uImage, (cell + 0.5) / uSize).rgb, 0.0, 1.0), vec3(0.4545));
    color = mix(color, color * color * (3.0 - 2.0 * color), 0.45);
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    color = clamp(mix(vec3(gray), color, 1.32), 0.0, 1.0);
    float dither = bayer2(cell * 0.5) * 0.25 + bayer2(cell);
    gl_FragColor = vec4(floor(color * LEVELS + dither) / LEVELS, 1.0);
  }
`;
/** 도트 화풍에서 점 하나의 크기(CSS 픽셀), 색 하나의 단계 수, 원근감을 누르는 정도 */
const PIXEL = { dot: 2, dotTouch: 1.5, levels: 22, flatten: 5 } as const;
/** 도트 화풍의 해. 한쪽에서 세게 비춰 그림자를 진하게 떨어뜨린다 */
const PIXEL_SUN = { at: [5.5, 8, 4.5], sun: 3.6, sky: 1.35, reach: 6.5, map: 2048 } as const;
/** 가구와 벽의 겉면에 뿌리는 점의 크기(1 길이에 들어가는 개수)와 농담의 폭 */
const GRAIN = { cells: 26, amount: 0.15 } as const;

/** 나무와 천의 결처럼 겉면에 점을 뿌린다. 물건에 붙어 있어 카메라가 움직여도 흐르지 않는다 */
const addGrain: Material['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvGrain = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 grainCell = floor(vGrain * ${GRAIN.cells.toFixed(1)} + 0.37);
      float grain = fract(sin(dot(grainCell, vec3(12.99, 78.23, 37.72))) * 43758.55);
      diffuseColor.rgb *= 1.0 + (grain - 0.5) * ${GRAIN.amount.toFixed(3)};`,
    );
};

/** 사람과 동물에 달아 두는 표시(userData.figure) */
const isFigure = (o: Object3D | null): boolean => o !== null && (o.userData.figure === true || isFigure(o.parent));

/** 기본은 도트 화풍이다. 주소에 ?look=soft를 붙이면 매끈하던 예전 화풍으로 그려 비교할 수 있다 */
const isPixelLook = () => new URLSearchParams(window.location.search).get('look') !== 'soft';

/** 말을 건 상대에게 다가가는 시간(초) */
const CLOSEUP_SECONDS = 0.65;
/** 다가간 채로 돌릴 수 있는 방향과 높이. 카메라가 벽을 뚫고 나가지 않게 벽에서 WALL_GAP만큼 떨어진다 */
const ORBIT_YAW = [-1, 1.5] as const;
const ORBIT_PITCH = [0.04, 1.15] as const;
const WALL_GAP = 0.25;
/** 캐릭터가 선 방향에서 이만큼은 떨어져 돈다. 더 가면 캐릭터의 등이 동물을 가린다 */
const CLEAR = 0.95;
/** 상대가 차지할 화면 높이의 비율과, 대화창만큼 위로 올리는 비율 */
const CLOSEUP_FILL = 0.56;
const CLOSEUP_LIFT = 0.17;

/** 세로 화면에서 조작부 높이의 절반쯤 되는 거리 */
const PAD_LIFT = 1.05;

/** PC에서 아래쪽 안내와 메뉴에 캐릭터가 가리지 않게 방을 올리는 정도 */
const MENU_LIFT = 0.75;

/** 기기에 맞는 해상도의 단계를 찾는다 */
class Pace {
  private skip = WARMUP;
  private time = 0;
  private frames = 0;
  private slow = 0;
  /** 낮추기 전의 단계와 그때 한 프레임에 걸린 시간 */
  private last = 0;
  private before = Infinity;
  private settled = false;

  /** 프레임마다 부른다. 단계를 바꿔야 할 때만 새 단계를 돌려준다 */
  next(delta: number, quality: number): number | null {
    if (this.settled) return null;
    if (this.skip > 0) {
      this.skip -= 1;
      return null;
    }
    const took = Math.min(delta, SPIKE);
    this.time += took;
    this.frames += 1;
    if (took > SLOW_FRAME) this.slow += 1;
    if (this.time < WINDOW) return null;
    const mean = this.time / this.frames;
    // 몇 번 튄 것이 아니라 대부분의 프레임이 느릴 때만 낮춘다
    const steady = this.slow > this.frames * 0.5;
    this.time = this.frames = this.slow = 0;
    if (mean < SLOW_FRAME || !steady) {
      this.before = Infinity;
      return null;
    }
    this.skip = WARMUP;
    if (mean > this.before * WORTH) {
      // 절전 모드처럼 낮춰도 소용이 없으면 또렷한 쪽을 택한다
      this.settled = true;
      return this.last;
    }
    if (quality === QUALITIES.length - 1) return null;
    this.before = mean;
    this.last = quality;
    return Math.min(QUALITIES.length - 1, quality + (mean > SLOW_FRAME * FAR_TOO_SLOW ? 2 : 1));
  }
}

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
  private closePitch = 0;
  private closeDistance = 1;
  /** 처음 자리에서 캐릭터의 등 뒤까지 남은 각도. 부호는 도는 방향이다 */
  private untilBlocked = 0;
  /** 사용자가 돌린 각도(orbit)를 부드럽게 따라가는 값 */
  private orbitYaw = 0;
  private orbitPitch = 0;
  private talked: ThingId | null = null;
  private approach = 0;
  private readonly dog = new Vector3(CUSHION_AT[0], CUSHION_AT[1] + 0.3, CUSHION_AT[2]);
  private readonly roomTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: QUALITIES[0].samples });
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

  private readonly pixelMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: PIXEL_FRAGMENT,
    defines: { LEVELS: PIXEL.levels.toFixed(1) },
    uniforms: { uImage: { value: this.roomTarget.texture }, uSize: { value: new Vector2(1, 1) } },
    depthTest: false,
  });
  private readonly fov = roomCamera.fov;
  private readonly far = roomCamera.far;

  constructor(private readonly pixel: boolean) {
    if (pixel) {
      this.roomTarget.samples = 0;
      this.roomTarget.texture.minFilter = this.roomTarget.texture.magFilter = NearestFilter;
    }
    this.room.background = new Color(pocketPalette.room.void);
    this.outputScene.add(this.screen);
  }

  resize(width: number, height: number, dpr: number, { scale: quality, samples }: (typeof QUALITIES)[number]) {
    const short = Math.min(width, height);
    const touch = window.matchMedia(TOUCH_QUERY).matches;
    const limit = Math.sqrt((touch ? PIXELS_MAX_TOUCH : PIXELS_MAX) / (width * height));
    const scale = this.pixel ? 1 / ((touch ? PIXEL.dotTouch : PIXEL.dot) * dpr) : Math.min(dpr < 1.5 ? SUPERSAMPLE : 1, limit) * quality;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (!this.pixel && this.roomTarget.samples !== samples) {
      this.roomTarget.samples = samples;
      this.roomTarget.dispose();
    }
    this.roomTarget.setSize(w, h);
    this.pixelMaterial.uniforms.uSize.value.set(w, h);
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
    if (talk) this.circle(turn);
    this.talked = talk?.id ?? null;
    const step = delta / CLOSEUP_SECONDS;
    this.approach = MathUtils.clamp(this.approach + (talk ? step : -step), 0, 1);
    if (reduced) this.approach = talk ? 1 : 0;
    const k = MathUtils.smootherstep(this.approach, 0, 1);
    closeup.k = k;
    heading.yaw = MathUtils.lerp(yaw, this.closeYaw, k);
    roomCamera.position.lerpVectors(this.eye, this.closeEye, k);
    this.view.lerp(this.closeView, k);
    if (this.pixel) {
      // 멀리서 좁게 봐서 원근감을 누른다. 보이는 크기는 같고, 말을 걸면 원래대로 돌아온다
      const far = MathUtils.lerp(PIXEL.flatten, 1, k);
      roomCamera.position.sub(this.view).multiplyScalar(far).add(this.view);
      roomCamera.fov = MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(this.fov / 2)) / far)) * 2;
      roomCamera.far = this.far * far;
      roomCamera.updateProjectionMatrix();
    }
    roomCamera.lookAt(this.view);
    roomCamera.updateMatrixWorld();
  }

  /** 상대가 대화창 위쪽에 꽉 차게 들어오는 카메라 자리를 잡는다 */
  private frame(id: ThingId, aspect: number) {
    const { at, w, h, yaw, pitch, blocked } = closeupOf(id, player.x, player.z);
    const tall = Math.max(h / CLOSEUP_FILL, w / aspect);
    this.closeYaw = yaw;
    this.closePitch = pitch;
    this.closeDistance = tall / 2 / Math.tan(MathUtils.degToRad(this.fov / 2));
    this.orbitYaw = this.orbitPitch = 0;
    this.untilBlocked = blocked === undefined ? 0 : Math.atan2(Math.sin(blocked - yaw), Math.cos(blocked - yaw));
    this.closeView.set(...at);
    this.closeView.y -= tall * CLOSEUP_LIFT;
  }

  /** 다가간 자리에서 사용자가 돌린 만큼 상대를 끼고 돈다 */
  private circle(ease: number) {
    const flat = Math.cos(this.closePitch) * this.closeDistance;
    // 왼쪽 벽과 뒤쪽 벽에 닿는 각도. 처음 잡은 자리는 언제나 범위 안에 둔다
    const left = Math.asin(MathUtils.clamp((WALL_GAP - ROOM_W / 2 - this.closeView.x) / flat, -1, 1));
    const back = Math.acos(MathUtils.clamp((WALL_GAP - ROOM_D / 2 - this.closeView.z) / flat, -1, 1));
    let low = Math.max(left, ORBIT_YAW[0]) - this.closeYaw;
    let high = Math.min(back, ORBIT_YAW[1]) - this.closeYaw;
    if (this.untilBlocked < 0) low = Math.max(low, this.untilBlocked + CLEAR);
    if (this.untilBlocked > 0) high = Math.min(high, this.untilBlocked - CLEAR);
    orbit.yaw = MathUtils.clamp(orbit.yaw, Math.min(0, low), Math.max(0, high));
    orbit.pitch = MathUtils.clamp(orbit.pitch, ORBIT_PITCH[0] - this.closePitch, ORBIT_PITCH[1] - this.closePitch);
    this.orbitYaw = MathUtils.lerp(this.orbitYaw, orbit.yaw, ease);
    this.orbitPitch = MathUtils.lerp(this.orbitPitch, orbit.pitch, ease);
    this.place(this.closeEye, this.closeView, this.closeYaw + this.orbitYaw, this.closePitch + this.orbitPitch, this.closeDistance);
  }

  /** target에서 yaw, pitch 방향으로 distance만큼 떨어진 자리 */
  private place(out: Vector3, target: Vector3, yaw: number, pitch: number, distance: number) {
    const flat = Math.cos(pitch) * distance;
    out.set(target.x + Math.sin(yaw) * flat, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * flat);
  }

  render(gl: WebGLRenderer) {
    gl.setRenderTarget(this.roomTarget);
    gl.render(this.room, roomCamera);
    if (this.pixel) {
      this.screen.material = this.pixelMaterial;
      gl.setRenderTarget(null);
      gl.render(this.outputScene, this.outputCamera);
      return;
    }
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

  /** 물건이 서로 그림자를 드리우고 겉면에 결이 생기게 한다. 사람과 동물은 얼굴이 어두워지지 않게 그림자를 드리우기만 한다 */
  dress() {
    this.room.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof MeshLambertMaterial) || o.material.transparent) return;
      o.castShadow = true;
      if (isFigure(o)) return;
      o.receiveShadow = true;
      o.material.onBeforeCompile = addGrain;
    });
  }

  dispose() {
    this.roomTarget.dispose();
    this.glowA.dispose();
    this.glowB.dispose();
    this.blurMaterial.dispose();
    this.quad.dispose();
    this.outputMaterial.dispose();
    this.pixelMaterial.dispose();
    roomCamera.fov = this.fov;
    roomCamera.far = this.far;
  }
}

/** 도트 화풍에서 방 둘레에 까는 잔디 */
function Lawn() {
  const map = useMemo(() => makeLawn(), []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, -2.98, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[110, 110]} />
      <meshBasicMaterial map={map} />
    </mesh>
  );
}

function Stage({ pixel }: { pixel: boolean }) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const [quality, setQuality] = useState(0);
  const pace = useMemo(() => new Pace(), []);
  const waited = useRef(0);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
  const pipeline = useMemo(() => new PocketPipeline(pixel), [pixel]);
  useEffect(() => {
    if (pixel) pipeline.dress();
  }, [pixel, pipeline]);
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useEffect(() => pipeline.resize(size.width * dpr, size.height * dpr, dpr, QUALITIES[quality]), [pipeline, size, dpr, quality]);

  // 우선순위를 주면 R3F가 스스로 그리지 않는다. 버퍼를 거쳐 직접 그린다
  useFrame(({ gl }, delta) => {
    const better = pixel ? null : pace.next(delta, quality);
    if (better !== null) setQuality(better);

    const { arrived, setArrived } = usePocketStore.getState();
    if (waking.done && !arrived) setArrived(true);
    pipeline.aim(delta, still.matches);
    waited.current += delta;
    if (waited.current < SHORTEST_FRAME) return;
    waited.current = 0;
    pipeline.render(gl);
  }, 1);

  return (
    <>
      {createPortal(
        <>
          <hemisphereLight args={[pocketPalette.light.sky, pocketPalette.light.ground, pixel ? PIXEL_SUN.sky : 1.9]} />
          {pixel ? (
            <directionalLight
              position={PIXEL_SUN.at}
              color={pocketPalette.light.sun}
              intensity={PIXEL_SUN.sun}
              castShadow
              shadow-mapSize={[PIXEL_SUN.map, PIXEL_SUN.map]}
              shadow-normalBias={0.03}
            >
              <orthographicCamera attach="shadow-camera" args={[-PIXEL_SUN.reach, PIXEL_SUN.reach, PIXEL_SUN.reach, -PIXEL_SUN.reach, 1, 30]} />
            </directionalLight>
          ) : (
            <directionalLight position={[4, 7, 5]} color={pocketPalette.light.sun} intensity={2.1} />
          )}
          {pixel && <Lawn />}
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
  const [pixel] = useState(isPixelLook);
  return (
    <Canvas
      frameloop={opened ? 'never' : 'always'}
      dpr={[1, DPR_MAX]}
      shadows={pixel ? { type: BasicShadowMap } : false}
      gl={{ antialias: false, toneMapping: NoToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          useDeskStore.getState().setCrashed();
        });
      }}
    >
      <Ticker />
      <Stage pixel={pixel} />
    </Canvas>
  );
}
