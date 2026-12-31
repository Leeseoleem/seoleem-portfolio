import { CanvasTexture, SRGBColorSpace, MathUtils, Vector3 } from 'three';
import { bothSides, Clay, egg, pair, rod, type Skin } from './clay';
import { earLoops, Faces, mirror, ring, tube, uvAt, type V } from './faces';
import { graft } from './graft';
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
  headSitting: [0, 0.36, -0.035],
  // 귀는 머리에 박힌 안쪽 밑동을 축으로 눕는다. 축이 바깥에 있으면 눕힐 때 밑동이 들려 떨어져 보인다
  earL: [0.1, 0.43, -0.03],
  earR: [-0.1, 0.43, -0.03],
  tongue: [-0.02, 0.088, 0.326],
  tailStanding: [0, 0.27, -0.31],
  tailSitting: [0, 0.09, -0.33],
} as const satisfies Record<string, V>;

/** 코끝. 머리 관절에서 잰 값이다 */
export const CHIHUAHUA_NOSE: V = [0, 0.178, 0.45];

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

/** 귓속의 분홍을 두르는 털의 폭 */
const EAR_RIM = 0.043;

/** 크고 뾰족한 귀 한 짝. 밑동은 머리에서 완만하게 솟고 끝으로 갈수록 얇아진다 */
export function makeChihuahuaEar(s: number) {
  const faces = new Faces();
  const loops = earLoops(
    [
      { inner: [0.05, 0.68, 0.01], outer: [0.19, 0.53, 0.02], dip: 0.02, back: 0.14 },
      { inner: [0.09, 0.8, 0.02], outer: [0.265, 0.61, 0.035], dip: 0.025, back: 0.13 },
      { inner: [0.17, 0.915, 0.015], outer: [0.355, 0.675, 0.02], dip: 0.035, back: 0.1 },
      { inner: [0.29, 0.97, -0.03], outer: [0.405, 0.785, -0.02], dip: 0.025, back: 0.06 },
      { inner: [0.336, 0.98, -0.05], outer: [0.406, 0.87, -0.044], dip: 0.01, back: 0.04 },
      { inner: [0.366, 0.972, -0.062], outer: [0.4, 0.92, -0.058], dip: 0.003, back: 0.024 },
    ],
    s,
    EAR_RIM,
  );
  graft(faces, skull().surface(), loops, { color: (j, i) => (i === 1 && j < 4 ? c.ear : c.fur), foot: (i) => (i === 1 ? c.ear : c.fur), gap: 0.022, spread: 0.03 });
  return faces.build(fromNeck(s > 0 ? chihuahuaPivots.earL : chihuahuaPivots.earR));
}

export function makeChihuahuaTongue() {
  const faces = new Faces();
  const slab = (z: number): V[] => [[-0.05, 0, z], [0.05, 0, z], [0.05, -0.05, z + 0.03], [0.03, -0.085, z + 0.035], [-0.03, -0.085, z + 0.035], [-0.05, -0.05, z + 0.03]];
  faces.band(c.tongueDark, slab(0.022), slab(-0.02)).poly(c.tongue, slab(0.022));
  faces.poly(c.tongueDark, [[-0.004, 0, 0.024], [0.004, 0, 0.024], [0.004, -0.045, 0.049], [-0.004, -0.045, 0.049]]);
  return faces.build([0, 0, 0]);
}

/** 선 몸. 어깨와 엉덩이에서 다리가 갈라져 나온다 */
const standing = () =>
  new Clay([
    rod(c.fur, [0, 0.262, 0.045], 0.135, [0, 0.262, -0.22], 0.128),
    egg(c.fur, [0, 0.262, -0.08], [0.158, 0.125, 0.24]),
    rod(c.furMid, [0, 0.36, -0.02], 0.12, [0, 0.3, 0.02], 0.13, { melt: 0.06 }),
    ...pair((s) => [
      egg(c.fur, [s * 0.09, 0.225, 0.035], [0.068, 0.1, 0.082], { melt: 0.06 }),
      rod(c.fur, [s * 0.1, 0.19, 0.04], 0.056, [s * 0.104, 0.06, 0.048], 0.042, { part: 'front', melt: 0.06 }),
      egg(c.fur, [s * 0.105, 0.038, 0.075], [0.05, 0.04, 0.066], { part: 'front', melt: 0.03 }),
      egg(c.fur, [s * 0.09, 0.23, -0.245], [0.074, 0.105, 0.098], { melt: 0.06 }),
      rod(c.fur, [s * 0.1, 0.17, -0.25], 0.06, [s * 0.104, 0.06, -0.29], 0.04, { part: 'back', melt: 0.06 }),
      egg(c.fur, [s * 0.105, 0.038, -0.262], [0.05, 0.04, 0.066], { part: 'back', melt: 0.03 }),
    ]),
  ]);

/** 달릴 때 다리를 앞뒤로 뻗는 각도와, 다리가 휘기 시작하는 높이, 온전히 도는 높이 */
const LEG_SWING = 0.95;
const HIP = 0.24;
const KNEE = 0.12;

/** 다리를 뻗거나(way 1) 배 밑으로 모은(way -1) 모양. 몸통에 이어진 채로 휜다 */
const stride = (way: 1 | -1) => ({ point, normal, shares }: Skin) => {
  const side = point.x > 0 ? 1 : 0.8;
  const bend = MathUtils.smoothstep(HIP - point.y, 0, HIP - KNEE) * LEG_SWING * side * way;
  const angle = bend * ((shares.back ?? 0) - (shares.front ?? 0));
  const hip = new Vector3(point.x, HIP, (shares.back ?? 0) > (shares.front ?? 0) ? -0.25 : 0.04);
  return { point: point.clone().sub(hip).applyAxisAngle(ACROSS, angle).add(hip), normal: normal.clone().applyAxisAngle(ACROSS, angle) };
};
const ACROSS = new Vector3(1, 0, 0);

/** 걸을 때 발을 드는 높이와 앞으로 내미는 거리 */
const STEP_UP = 0.075;
const STEP_OUT = 0.035;

/** 대각선의 두 발을 들어 내디딘 모양. side가 1이면 왼쪽 앞발과 오른쪽 뒷발이다 */
const tread = (side: 1 | -1) => ({ point, normal, shares }: Skin) => {
  const share = (point.x * side > 0 ? shares.front : shares.back) ?? 0;
  const k = MathUtils.smoothstep(HIP - point.y, 0, HIP - KNEE) * share;
  return { point: new Vector3(point.x, point.y + STEP_UP * k, point.z + STEP_OUT * k), normal: normal.clone() };
};

/** 네 발로 선 몸. 화나거나 날뛸 때 쓴다. 변형은 차례로 다리를 뻗은 것, 모은 것, 대각선의 두 발을 번갈아 든 것 둘이다 */
export const makeChihuahuaStanding = () => standing().build(
    {
      x: bothSides([0.034, 0.084, 0.126, 0.2]),
      y: [-0.04, 0.03, 0.075, 0.14, 0.21, 0.285, 0.35, 0.44, 0.52],
      z: [-0.42, -0.318, -0.28, -0.238, -0.16, -0.07, 0.022, 0.066, 0.112, 0.22],
    },
    [stride(1), stride(-1), tread(1), tread(-1)],
  );

/** 엉덩이를 대고 앉은 몸. 앞다리는 곧게 세우고 뒷다리는 옆으로 접었다 */
export const makeChihuahuaSitting = () =>
  new Clay([
    rod(c.fur, [0, 0.33, -0.035], 0.145, [0, 0.2, -0.09], 0.155),
    rod(c.furMid, [0, 0.42, -0.04], 0.13, [0, 0.38, -0.03], 0.14),
    egg(c.fur, [0, 0.13, -0.17], [0.165, 0.14, 0.195], { melt: 0.08 }),
    ...pair((s) => [
      rod(c.fur, [s * 0.088, 0.27, 0.03], 0.07, [s * 0.09, 0.06, 0.07], 0.043, { melt: 0.05 }),
      egg(c.fur, [s * 0.092, 0.038, 0.095], [0.05, 0.04, 0.066], { melt: 0.03 }),
      egg(c.fur, [s * 0.14, 0.115, -0.165], [0.074, 0.115, 0.135], { melt: 0.045 }),
      egg(c.fur, [s * 0.165, 0.032, -0.04], [0.048, 0.036, 0.09], { melt: 0.035 }),
    ]),
  ]).build({
    x: bothSides([0.024, 0.072, 0.112, 0.155, 0.186, 0.26]),
    y: [-0.04, 0.03, 0.075, 0.14, 0.21, 0.29, 0.37, 0.45, 0.54, 0.62],
    z: [-0.44, -0.33, -0.25, -0.17, -0.09, -0.01, 0.045, 0.085, 0.13, 0.22],
  });

/** 방석 위에 둥글게 만 몸. 꼬리는 앞으로 감는다 */
export const makeChihuahuaCurl = () =>
  new Clay([
    egg(c.fur, [0.1, 0.1, -0.03], [0.245, 0.16, 0.215], { melt: 0.06 }),
    egg(c.fur, [0.23, 0.1, 0.02], [0.115, 0.115, 0.13], { melt: 0.05 }),
    egg(c.fur, [-0.05, 0.05, 0.15], [0.06, 0.05, 0.1], { melt: 0.04 }),
    rod(c.fur, [0.31, 0.06, -0.12], 0.05, [0.345, 0.05, 0.06], 0.045, { melt: 0.04 }),
    rod(c.fur, [0.345, 0.05, 0.06], 0.045, [0.24, 0.045, 0.19], 0.042, { melt: 0.03 }),
    rod(c.fur, [0.24, 0.045, 0.19], 0.042, [0.09, 0.04, 0.235], 0.024, { melt: 0.03 }),
  ]).build({
    x: [-0.24, -0.12, -0.07, -0.02, 0.05, 0.12, 0.19, 0.25, 0.31, 0.36, 0.44],
    y: [-0.04, 0.035, 0.075, 0.13, 0.19, 0.24, 0.32],
    z: [-0.33, -0.22, -0.15, -0.08, -0.01, 0.06, 0.12, 0.18, 0.225, 0.31],
  });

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

export type ChihuahuaMood = 'calm' | 'startled' | 'bark' | 'growl' | 'sulk' | 'happy' | 'sleepy' | 'heavy' | 'asleep';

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
  sleepy: { white: [80, 90], pupil: [152, 556], pupilSize: [50, 54], lid: [[250, 574], [70, 602]] },
  heavy: { white: [80, 90], pupil: [152, 548], pupilSize: [50, 50], lid: [[250, 526], [70, 552]] },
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
        // 선이 흰자보다 길어 보이지 않게 흰자의 둘레에서 끊는다
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(s * 160, 575, ...white, 0, 0, Math.PI * 2);
        ctx.clip();
        trace(lid, s);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (mood === 'calm' || mood === 'happy' || mood === 'sleepy' || mood === 'heavy' || mood === 'asleep') {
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
  heavy: makeFace('heavy'),
  asleep: makeFace('asleep'),
});
