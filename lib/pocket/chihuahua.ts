import { CanvasTexture, SRGBColorSpace } from 'three';
import { bendable } from './bend';
import { earLoops, Faces, mirror, pad, plump, rib, ring, stack, tube, uvAt, type V } from './faces';
import { graft } from './graft';
import type { Surface } from './surface';
import { pocketPalette } from './palette';

// 치와와의 면. 앞은 +z, 바닥이 y=0, 네 발로 섰을 때 귀 끝까지의 키가 1이다. 방에 놓을 때 줄인다.

const c = pocketPalette.chihuahua;
const ATLAS = 512;
/** 좌표는 그대로 두고 그림만 이만큼 크게 굽는다. 가까이서 봐도 눈과 안경테가 또렷하다 */
const SHARP = 1.5;
const DOTS = 800;
const FACE_TOP = 0.84;
const uv = uvAt(ATLAS);
const faceUv = ([x, y]: V) => uv(ATLAS / 2 + x * DOTS, (FACE_TOP - y) * DOTS);

const neck: V = [0, 0.34, -0.03];
/** 귀와 혀의 위치는 머리 관절에서 잰다 */
export const chihuahuaPivots = {
  headStanding: neck,
  headSitting: [0, 0.49, -0.03],
  // 귀는 머리에 박힌 안쪽 밑동을 축으로 눕는다. 축이 바깥에 있으면 눕힐 때 밑동이 들려 떨어져 보인다
  earL: [0.1, 0.43, -0.03],
  earR: [-0.1, 0.43, -0.03],
  tongue: [-0.02, 0.088, 0.326],
  legFrontL: [0.085, 0.24, 0.05],
  legFrontR: [-0.085, 0.24, 0.05],
  legBackL: [0.085, 0.24, -0.27],
  legBackR: [-0.085, 0.24, -0.27],
  tailStanding: [0, 0.27, -0.31],
  tailSitting: [0, 0.09, -0.33],
} as const satisfies Record<string, V>;

const fromNeck = ([x, y, z]: V): V => [x + neck[0], y + neck[1], z + neck[2]];

/**
 * 머리의 가로 단면. 정면의 좁은 면, 눈이 놓이는 비스듬한 면, 뺨, 뒤통수 순서다.
 * 눈이 한 면 위에 온전히 놓여야 옆에서 봐도 찌그러지지 않는다.
 */
const slice = (y: number, w: number, front: number, back: number): V[] => {
  const half: V[] = [
    [w * 0.26, y, front],
    [w * 0.86, y, front * 0.52],
    [w, y, -back * 0.1],
    [w * 0.86, y, -back * 0.62],
    [w * 0.42, y, -back],
  ];
  return [...half, ...half.map((p) => mirror(p, -1)).reverse()];
};

/** 오른쪽 절반의 점을 위에서 아래 가운데까지 받아 한 바퀴를 만든다 */
const around = (half: V[]): V[] => [...half, ...half.slice(0, -1).reverse().map((p) => mirror(p, -1))];

/**
 * 주둥이의 단면 셋. 얼굴에 박힌 밑동, 입 둘레, 코 아래의 작은 앞면 순서다.
 * 코가 가장 앞에 오고 턱은 비스듬히 물러난다. 앞면이 곧게 서면 토막처럼 뭉툭해 보인다.
 * 짖을 때는 턱만 아래로 내려 입을 그릴 자리를 넓힌다.
 */
const muzzle = {
  shut: [
    around([[0.05, 0.57, 0.27], [0.125, 0.5, 0.25], [0.15, 0.42, 0.22], [0.11, 0.35, 0.17], [0, 0.325, 0.14]]),
    around([[0.034, 0.534, 0.345], [0.07, 0.496, 0.343], [0.086, 0.44, 0.322], [0.066, 0.39, 0.282], [0, 0.37, 0.265]]),
    around([[0.022, 0.522, 0.372], [0.042, 0.494, 0.372], [0.05, 0.452, 0.354], [0.036, 0.415, 0.322], [0, 0.402, 0.31]]),
  ],
  open: [
    around([[0.05, 0.57, 0.27], [0.125, 0.5, 0.25], [0.142, 0.42, 0.2], [0.085, 0.36, 0.1], [0, 0.345, 0.06]]),
    around([[0.034, 0.534, 0.345], [0.082, 0.494, 0.343], [0.102, 0.415, 0.326], [0.084, 0.342, 0.284], [0, 0.32, 0.268]]),
    around([[0.022, 0.522, 0.372], [0.062, 0.484, 0.374], [0.08, 0.41, 0.356], [0.064, 0.35, 0.322], [0, 0.336, 0.312]]),
  ],
};

/** 주둥이와 귀를 붙이기 전의 둥근 머리 */
function skull() {
  const faces = new Faces();
  const rings = [
    slice(0.82, 0.13, 0.1, 0.13),
    slice(0.775, 0.215, 0.215, 0.2),
    slice(0.69, 0.272, 0.292, 0.25),
    slice(0.57, 0.3, 0.312, 0.265),
    slice(0.455, 0.29, 0.294, 0.24),
    slice(0.37, 0.225, 0.236, 0.17),
    slice(0.315, 0.12, 0.13, 0.08),
  ];
  // 단면의 점은 오른쪽 앞에서 시작해 뒤로 돌아 왼쪽 앞에서 끝난다
  const front = (r: V[]) => [...r.slice(7), ...r.slice(0, 3)];
  const back = (r: V[]) => r.slice(2, 8);
  faces.poly(c.fur, rings[0]);
  for (let i = 0; i < rings.length - 1; i++) {
    faces.band('#ffffff', front(rings[i]), front(rings[i + 1]), false, faceUv);
    faces.band(i < 4 ? c.fur : c.furMid, back(rings[i]), back(rings[i + 1]), false);
  }
  faces.poly(c.furMid, rings[6]);
  return faces;
}

/** 머리는 늘 이만큼 들고 있다 */
const LOOK_UP = 0.2;

/** 몸에 얹었을 때 머리의 겉면. pivot은 목 관절의 자리다 */
const skullAt = (pivot: V) =>
  new Faces()
    .copy(skull(), ([x, y, z]) => {
      const [dy, dz] = [y - neck[1], z - neck[2]];
      return [x, pivot[1] + dy * Math.cos(LOOK_UP) + dz * Math.sin(LOOK_UP), pivot[2] - dy * Math.sin(LOOK_UP) + dz * Math.cos(LOOK_UP)];
    })
    .surface();

/** 둥근 머리에 주둥이를 따로 세운다. 이마가 눈높이에서 한 번 꺼져야 옆에서 볼 때 얼굴과 주둥이가 나뉜다 */
export function makeChihuahuaHead(jaw: 'shut' | 'open' = 'shut') {
  const faces = skull();
  const [root, lip, tip] = muzzle[jaw];
  // 눈이 옆면에 묻어나지 않게 그림은 입 둘레부터 입힌다
  faces.join(faces.surface(), 0.07, () => faces.band(c.fur, root, lip));
  faces.band('#ffffff', lip, tip, true, faceUv).poly('#ffffff', tip, faceUv);

  // 위가 넓은 코. 주둥이 끝의 윗모서리에 얹힌다
  const nose = (z: number, k: number): V[] =>
    [[-0.034, 0.028], [0.034, 0.028], [0.047, 0.012], [0.042, -0.01], [0.014, -0.03], [-0.014, -0.03], [-0.042, -0.01], [-0.047, 0.012]].map(([x, y]) => [x * k, 0.518 + y * k, z] as const);
  faces.band(c.dark, nose(0.34, 0.82), nose(0.386, 0.86)).band(c.dark, nose(0.386, 0.86), nose(0.402, 0.56)).poly(c.dark, nose(0.402, 0.56));
  return faces.build(neck);
}

/** 크고 뾰족한 귀 한 짝. 밑동은 머리에서 완만하게 솟고 끝으로 갈수록 얇아진다 */
export function makeChihuahuaEar(s: number) {
  const faces = new Faces();
  const loops = earLoops(
    [
      { inner: [0.05, 0.68, 0.01], outer: [0.19, 0.53, 0.02], dip: 0.02, back: 0.14 },
      { inner: [0.09, 0.8, 0.02], outer: [0.265, 0.61, 0.035], dip: 0.025, back: 0.13 },
      { inner: [0.17, 0.915, 0.015], outer: [0.355, 0.675, 0.02], dip: 0.035, back: 0.1 },
      { inner: [0.29, 0.97, -0.03], outer: [0.405, 0.785, -0.02], dip: 0.025, back: 0.06 },
      { inner: [0.37, 0.996, -0.07], outer: [0.392, 0.96, -0.065], dip: 0.004, back: 0.02 },
    ],
    s,
  );
  graft(faces, skull().surface(), loops, { color: (j, i) => (i === 1 && j > 0 && j < 4 ? c.ear : c.fur), gap: 0.028, spread: 0.04 });
  return faces.build(fromNeck(s > 0 ? chihuahuaPivots.earL : chihuahuaPivots.earR));
}

export function makeChihuahuaTongue() {
  const faces = new Faces();
  const slab = (z: number): V[] => [[-0.05, 0, z], [0.05, 0, z], [0.05, -0.05, z + 0.03], [0.03, -0.085, z + 0.035], [-0.03, -0.085, z + 0.035], [-0.05, -0.05, z + 0.03]];
  faces.band(c.tongueDark, slab(0.022), slab(-0.02)).poly(c.tongue, slab(0.022));
  faces.poly(c.tongueDark, [[-0.004, 0, 0.024], [0.004, 0, 0.024], [0.004, -0.045, 0.049], [-0.004, -0.045, 0.049]]);
  return faces.build([0, 0, 0]);
}

/** 위에서 받은 단면들에 발목, 앞으로 부푼 발, 오므린 발바닥을 이어 몸에서 자라난 다리 하나를 만든다 */
function leg(faces: Faces, host: Surface, s: number, upper: V[][], x0: number, x1: number, z0: number, z1: number) {
  const loops = [
    ...upper,
    pad(s, 0.085, x0 + 0.008, x1 - 0.008, z0 + 0.006, z1 - 0.012),
    pad(s, 0.048, x0 - 0.002, x1 + 0.006, z0, z1 + 0.022),
    pad(s, 0.018, x0, x1 + 0.004, z0 + 0.002, z1 + 0.02),
    pad(s, 0, x0 + 0.018, x1 - 0.016, z0 + 0.02, z1 - 0.004),
  ];
  graft(faces, host, loops, { color: c.fur, gap: 0.022, spread: 0.035 });
}

/** 네 발로 선 몸통. 화나거나 날뛸 때 다리 넷을 붙여 쓴다 */
function trunk() {
  const faces = new Faces();
  // 앞가슴과 엉덩이를 둥글게 오므린다
  stack(faces, c.fur, [
    rib(10, 0.172, 0.062, 0.262, 0.05),
    rib(10, 0.142, 0.122, 0.262, 0.1),
    rib(10, 0.05, 0.166, 0.26, 0.138),
    rib(10, -0.1, 0.156, 0.258, 0.128),
    rib(10, -0.23, 0.165, 0.258, 0.13),
    rib(10, -0.32, 0.128, 0.26, 0.1),
    rib(10, -0.352, 0.066, 0.262, 0.05),
  ]);
  return faces;
}

export function makeChihuahuaStanding() {
  const faces = new Faces();
  faces.join(skullAt(neck), 0.12, () => faces.copy(trunk()), 'color');
  return faces.build([0, 0, 0]);
}

const legs = {
  legFrontL: { s: 1, z0: -0.035, z1: 0.122, f0: 0, f1: 0.128 },
  legFrontR: { s: -1, z0: -0.035, z1: 0.122, f0: 0, f1: 0.128 },
  legBackL: { s: 1, z0: -0.352, z1: -0.2, f0: -0.345, f1: -0.225 },
  legBackR: { s: -1, z0: -0.352, z1: -0.2, f0: -0.345, f1: -0.225 },
} as const;
export type LegId = keyof typeof legs;
export const LEG_IDS = ['legFrontL', 'legFrontR', 'legBackL', 'legBackR'] as const satisfies readonly LegId[];

/** 달릴 때 다리를 앞뒤로 뻗는 각도 */
const LEG_SWING = 0.9;

/** 선 몸의 다리 하나. 몸통에 묻힌 엉덩이 관절에서 앞뒤로 휜다 */
export function makeChihuahuaLeg(id: LegId) {
  const faces = new Faces();
  const { s, z0, z1, f0, f1 } = legs[id];
  const host = trunk().surface();
  leg(faces, host, s, [pad(s, 0.31, 0.05, 0.118, z0 + 0.03, z1 - 0.03), pad(s, 0.2, 0.046, 0.17, z0 + 0.004, z1 - 0.004)], 0.052, 0.164, f0, f1);
  return bendable(faces.build(chihuahuaPivots[id]), host, chihuahuaPivots[id], LEG_SWING, 0.075);
}

/** 엉덩이를 대고 앉은 몸. 앞다리는 곧게 세우고 뒷다리는 옆으로 접었다 */
export function makeChihuahuaSitting() {
  const faces = new Faces();
  const loops = [
    plump(10, 0.53, 0.105, -0.11, 0.09),
    plump(10, 0.42, 0.138, -0.175, 0.125),
    plump(10, 0.27, 0.16, -0.285, 0.12),
    plump(10, 0.13, 0.172, -0.365, 0.08),
    plump(10, 0.04, 0.162, -0.372, 0.04),
    plump(10, 0, 0.135, -0.34, 0.01),
  ];
  graft(faces, skullAt(chihuahuaPivots.headSitting), loops, { color: c.fur, gap: 0.03, spread: 0.025 });
  const torso = new Faces();
  stack(torso, c.fur, loops);
  const host = torso.surface();
  for (const s of [1, -1]) {
    leg(faces, host, s, [pad(s, 0.38, 0.04, 0.125, -0.02, 0.118), pad(s, 0.24, 0.034, 0.152, -0.01, 0.136)], 0.036, 0.146, 0.004, 0.132);
    // 접은 뒷다리와 앞으로 나온 발
    // 허벅지는 바깥으로 갈수록 줄어드는 윤곽을 겹쳐 볼록하게 만든다
    const thigh = (x: number, k: number): V[] =>
      [[0.12, 0.03], [0.115, 0.11], [0.065, 0.2], [-0.02, 0.24], [-0.11, 0.205], [-0.155, 0.11], [-0.14, 0.03], [-0.02, 0]].map(([z, y]) => mirror([x, 0.105 + (y - 0.105) * k, -0.2 + (z + 0.02) * k], s));
    graft(faces, host, [thigh(0.08, 0.96), thigh(0.15, 1), thigh(0.192, 0.86), thigh(0.214, 0.56)], { color: c.fur, gap: 0.02, spread: 0.055 });
    faces.join(host, 0.05, () => stack(faces, c.fur, [pad(s, 0.082, 0.13, 0.196, -0.2, 0.012), pad(s, 0.05, 0.114, 0.218, -0.22, 0.045), pad(s, 0.018, 0.114, 0.216, -0.22, 0.043), pad(s, 0, 0.13, 0.2, -0.2, 0.02)]));
  }
  return faces.build([0, 0, 0]);
}

/** 몸을 동그랗게 만 모습. 꼬리가 앞으로 돌아와 앞발에 닿는다 */
export function makeChihuahuaCurl() {
  const faces = new Faces();
  const [x0, z0] = [0.05, -0.05];
  const loop = (y: number, w: number, d: number) => ring(12, y, w, d, d).map(([x, py, z]) => [x + x0, py, z + z0] as const);
  const loops = [loop(0.27, 0.1, 0.08), loop(0.235, 0.21, 0.17), loop(0.14, 0.29, 0.24), loop(0.05, 0.285, 0.235), loop(0, 0.23, 0.19)];
  faces.poly(c.fur, loops[0]);
  for (let i = 0; i < loops.length - 1; i++) faces.band(i < 2 ? c.fur : c.furMid, loops[i], loops[i + 1]);
  tube(
    faces,
    [
      { at: [0.33, 0.07, -0.1], r: 0.045 },
      { at: [0.35, 0.07, 0.03], r: 0.055 },
      { at: [0.28, 0.065, 0.15], r: 0.055 },
      { at: [0.17, 0.06, 0.215], r: 0.045 },
      { at: [0.08, 0.055, 0.23], r: 0.015 },
    ],
    [c.fur, c.fur, c.fur, c.fur],
  );
  return faces.build([0, 0, 0]);
}

/** 두툼하게 말려 올라간 꼬리 */
export function makeChihuahuaTail() {
  const faces = new Faces();
  tube(
    faces,
    [
      { at: [0, -0.01, 0.05], r: 0.085 },
      { at: [0, 0, -0.005], r: 0.073 },
      { at: [0, 0.01, -0.05], r: 0.056 },
      { at: [0, 0.045, -0.105], r: 0.053 },
      { at: [0, 0.115, -0.14], r: 0.047 },
      { at: [0, 0.18, -0.135], r: 0.033 },
      { at: [0, 0.225, -0.105], r: 0.01 },
    ],
    [c.fur, c.fur, c.fur, c.fur, c.fur, c.fur],
  );
  return faces.build([0, 0, 0]);
}

/** 가운데가 눌린 둥근 방석. 옆구리에 테두리 끈을 두른다 */
export function makeCushion() {
  const faces = new Faces();
  const loop = (y: number, r: number) => ring(14, y, r, r * 0.96, r * 0.96);
  const loops = [loop(0.15, 0.42), loop(0.155, 0.45), loop(0.115, 0.485), loop(0.095, 0.51), loop(0.065, 0.51), loop(0.045, 0.485), loop(0, 0.43)];
  const colors = [c.cushionTop, c.cushionTop, c.cushionTrim, c.cushionTrim, c.cushion, c.cushion];
  colors.forEach((color, i) => faces.band(color, loops[i], loops[i + 1]));
  faces.band(c.cushionTop, loop(0.115, 0.3), loops[0]).poly(c.cushionTop, loop(0.115, 0.3));
  return faces.build([0, 0, 0]);
}

export type ChihuahuaMood = 'calm' | 'startled' | 'bark' | 'growl' | 'sulk' | 'happy' | 'sleepy' | 'asleep';

type P = readonly [number, number];
interface Look {
  /** 흰자의 반지름과 눈동자의 자리, 반지름 */
  white: P;
  pupil: P;
  pupilSize: P;
  /** 눈꺼풀 선의 바깥 끝과 안쪽 끝. 선 위쪽은 털로 덮인다 */
  lid?: readonly [P, P];
}

const looks: Record<ChihuahuaMood, Look> = {
  calm: { white: [80, 90], pupil: [152, 592], pupilSize: [50, 58] },
  startled: { white: [98, 114], pupil: [154, 578], pupilSize: [34, 40] },
  bark: { white: [80, 90], pupil: [142, 578], pupilSize: [50, 60], lid: [[238, 672], [78, 598]] },
  growl: { white: [80, 90], pupil: [142, 576], pupilSize: [50, 60], lid: [[232, 690], [76, 582]] },
  sulk: { white: [80, 90], pupil: [148, 556], pupilSize: [50, 56], lid: [[250, 622], [72, 572]] },
  happy: { white: [0, 0], pupil: [0, 0], pupilSize: [0, 0] },
  sleepy: { white: [80, 90], pupil: [152, 556], pupilSize: [50, 54], lid: [[250, 584], [70, 592]] },
  asleep: { white: [0, 0], pupil: [0, 0], pupilSize: [0, 0] },
};

function makeFace(mood: ChihuahuaMood) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS * SHARP;
  canvas.height = ATLAS * SHARP;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(SHARP, SHARP);
    // 가로는 얼굴 가운데가 0, 세로는 바닥이 0이고 위가 +인 좌표로 그린다. 눈금은 1/1000이다
    const scale = DOTS / 1000;
    ctx.fillStyle = c.fur;
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    ctx.save();
    ctx.transform(scale, 0, 0, -scale, ATLAS / 2, FACE_TOP * DOTS);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const trace = (points: readonly P[], s = 1) => {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x * s, y);
    };
    const shape = (color: string, points: readonly P[], s = 1) => {
      ctx.fillStyle = color;
      trace(points, s);
      ctx.fill();
    };
    const oval = (color: string, x: number, y: number, rx: number, ry: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const { white, pupil, pupilSize, lid } = looks[mood];
    for (const s of [1, -1]) {
      if (mood === 'happy' || mood === 'asleep') {
        // 기분 좋으면 위로, 자면 아래로 휜 감은 눈
        ctx.strokeStyle = c.dark;
        ctx.lineWidth = 20;
        ctx.beginPath();
        if (mood === 'happy') ctx.arc(s * 158, 540, 60, Math.PI * 0.12, Math.PI * 0.88);
        else ctx.arc(s * 158, 610, 60, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        continue;
      }
      oval(c.white, s * 160, 575, ...white);
      oval(c.dark, s * pupil[0], pupil[1], ...pupilSize);
      if (lid) {
        const [outer, inner] = lid;
        shape(c.fur, [outer, inner, [40, inner[1]], [40, 760], [290, 760], [290, outer[1]]], s);
        ctx.strokeStyle = c.dark;
        ctx.lineWidth = 17;
        ctx.lineCap = 'butt';
        trace(lid, s);
        ctx.stroke();
      }
    }

    if (mood === 'calm' || mood === 'happy' || mood === 'sleepy' || mood === 'asleep') {
      ctx.fillStyle = c.dark;
      ctx.fillRect(-8, 420, 16, 85);
    } else if (mood === 'startled') {
      oval(c.mouth, 0, 425, 25, 34);
      oval(c.tongue, 0, 409, 17, 14);
    } else if (mood === 'growl') {
      // 앙다문 톱니
      ctx.fillStyle = c.white;
      ctx.beginPath();
      ctx.roundRect(-72, 386, 144, 68, 18);
      ctx.fill();
      const teeth = 5;
      const zig = Array.from({ length: teeth * 2 + 1 }, (_, i): P => [-70 + (i * 140) / (teeth * 2), i % 2 ? 406 : 434]);
      ctx.strokeStyle = c.gum;
      ctx.lineWidth = 12;
      ctx.lineJoin = 'miter';
      trace(zig);
      ctx.stroke();
    } else if (mood === 'bark') {
      // 활짝 벌린 입. 위에는 톱니, 아래에는 송곳니 두 개
      const mouth: P[] = [[-76, 456], [76, 456], [88, 400], [78, 354], [56, 340], [-56, 340], [-78, 354], [-88, 400]];
      shape(c.mouth, mouth);
      ctx.save();
      trace(mouth);
      ctx.clip();
      oval(c.tongue, 0, 346, 60, 36);
      ctx.restore();
      const teeth = 5;
      shape(c.white, [[-78, 454], ...Array.from({ length: teeth * 2 + 1 }, (_, i): P => [-78 + (i * 156) / (teeth * 2), i % 2 ? (i === 1 || i === teeth * 2 - 1 ? 402 : 418) : 446]), [78, 454]]);
      for (const s of [1, -1]) shape(c.white, [[74, 344], [44, 338], [59, 380]], s);
    }
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ATLAS - 32, ATLAS - 32, 32, 32);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export const makeChihuahuaFaces = (): Record<ChihuahuaMood, CanvasTexture> => ({
  calm: makeFace('calm'),
  startled: makeFace('startled'),
  bark: makeFace('bark'),
  growl: makeFace('growl'),
  sulk: makeFace('sulk'),
  happy: makeFace('happy'),
  sleepy: makeFace('sleepy'),
  asleep: makeFace('asleep'),
});
