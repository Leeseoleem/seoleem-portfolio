import { CanvasTexture, SRGBColorSpace } from 'three';
import { Faces, mirror, ring, tube, uvAt, type V } from './faces';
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
  tongue: [-0.03, 0.084, 0.382],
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
 * 주둥이의 단면 셋. 얼굴에 박힌 밑동, 볼록한 입 둘레, 코 아래의 앞면 순서다.
 * 짖을 때는 턱만 아래로 내려 입을 그릴 자리를 넓힌다.
 */
const muzzle = {
  shut: [
    around([[0.05, 0.575, 0.27], [0.112, 0.51, 0.25], [0.14, 0.44, 0.22], [0.112, 0.37, 0.18], [0, 0.345, 0.16]]),
    around([[0.038, 0.538, 0.355], [0.086, 0.494, 0.358], [0.108, 0.434, 0.346], [0.09, 0.378, 0.312], [0, 0.358, 0.302]]),
    around([[0.028, 0.522, 0.382], [0.06, 0.484, 0.394], [0.076, 0.434, 0.388], [0.062, 0.396, 0.362], [0, 0.384, 0.356]]),
  ],
  open: [
    around([[0.05, 0.575, 0.27], [0.116, 0.51, 0.25], [0.142, 0.42, 0.22], [0.112, 0.335, 0.14], [0, 0.318, 0.1]]),
    around([[0.038, 0.538, 0.355], [0.094, 0.492, 0.358], [0.114, 0.41, 0.346], [0.098, 0.32, 0.316], [0, 0.296, 0.3]]),
    around([[0.028, 0.522, 0.382], [0.074, 0.478, 0.394], [0.092, 0.404, 0.386], [0.076, 0.334, 0.364], [0, 0.318, 0.354]]),
  ],
};

/** 둥근 머리에 주둥이를 따로 세운다. 이마가 눈높이에서 한 번 꺼져야 옆에서 볼 때 얼굴과 주둥이가 나뉜다 */
export function makeChihuahuaHead(jaw: 'shut' | 'open' = 'shut') {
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

  const [root, lip, tip] = muzzle[jaw];
  // 눈이 옆면에 묻어나지 않게 그림은 입 둘레부터 입힌다. 아래턱 쪽은 한 톤 어둡다
  for (let i = 0; i < root.length; i++) {
    const n = (i + 1) % root.length;
    faces.poly(i === 2 || i === 3 || i === 4 || i === 5 ? c.furMid : c.fur, [root[i], lip[i], lip[n], root[n]]);
  }
  faces.band('#ffffff', lip, tip, true, faceUv).poly('#ffffff', tip, faceUv);

  // 위가 넓은 코. 주둥이 끝의 윗모서리에 얹힌다
  const nose = (z: number, k: number): V[] =>
    [[-0.034, 0.028], [0.034, 0.028], [0.047, 0.012], [0.042, -0.01], [0.014, -0.03], [-0.014, -0.03], [-0.042, -0.01], [-0.047, 0.012]].map(([x, y]) => [x * k, 0.522 + y * k, z] as const);
  faces.band(c.dark, nose(0.35, 1), nose(0.404, 1)).band(c.dark, nose(0.404, 1), nose(0.424, 0.7)).poly(c.dark, nose(0.424, 0.7));
  return faces.build(neck);
}

/** 크고 뾰족한 귀 한 짝. 옆에서 봐도 납작하지 않게 뒤로 두툼하다 */
export function makeChihuahuaEar(s: number) {
  const faces = new Faces();
  const loop = (points: V[]) => points.map((p) => mirror(p, s));
  const rim = loop([[0.08, 0.8, 0.05], [0.164, 0.92, 0.03], [0.385, 1, -0.08], [0.407, 0.779, -0.02], [0.34, 0.656, 0.035], [0.25, 0.6, 0.07]]);
  const inside = loop([[0.165, 0.77, 0.055], [0.23, 0.862, 0.02], [0.354, 0.93, -0.045], [0.369, 0.781, -0.015], [0.316, 0.69, 0.03], [0.25, 0.64, 0.068]]);
  const back = loop([[0.09, 0.77, -0.11], [0.17, 0.87, -0.14], [0.345, 0.94, -0.14], [0.375, 0.77, -0.18], [0.32, 0.64, -0.15], [0.23, 0.58, -0.11]]);
  faces.band(c.fur, rim, inside).poly(c.ear, inside);
  faces.band(c.fur, rim, back).poly(c.furMid, back);
  return faces.build(fromNeck(s > 0 ? chihuahuaPivots.earL : chihuahuaPivots.earR));
}

export function makeChihuahuaTongue() {
  const faces = new Faces();
  const slab = (z: number): V[] => [[-0.05, 0, z], [0.05, 0, z], [0.05, -0.05, z + 0.03], [0.03, -0.085, z + 0.035], [-0.03, -0.085, z + 0.035], [-0.05, -0.05, z + 0.03]];
  faces.band(c.tongueDark, slab(0.022), slab(-0.02)).poly(c.tongue, slab(0.022));
  faces.poly(c.tongueDark, [[-0.004, 0, 0.024], [0.004, 0, 0.024], [0.004, -0.045, 0.049], [-0.004, -0.045, 0.049]]);
  return faces.build([0, 0, 0]);
}

/** 모서리를 깎은 네모 단면. 다리와 발이 각목처럼 보이지 않게 한다 */
const pad = (s: number, y: number, x0: number, x1: number, z0: number, z1: number): V[] => {
  const cx = (x1 - x0) * 0.3;
  const cz = (z1 - z0) * 0.3;
  return [[x0 + cx, z1], [x1 - cx, z1], [x1, z1 - cz], [x1, z0 + cz], [x1 - cx, z0], [x0 + cx, z0], [x0, z0 + cz], [x0, z1 - cz]].map(([x, z]) => mirror([x, y, z], s));
};

/** 위에서 받은 단면들에 발목, 앞으로 부푼 발, 오므린 발바닥을 이어 다리 하나를 만든다 */
function leg(faces: Faces, s: number, upper: V[][], x0: number, x1: number, z0: number, z1: number) {
  const loops = [
    ...upper,
    pad(s, 0.085, x0 + 0.008, x1 - 0.008, z0 + 0.006, z1 - 0.012),
    pad(s, 0.048, x0 - 0.002, x1 + 0.006, z0, z1 + 0.022),
    pad(s, 0.018, x0, x1 + 0.004, z0 + 0.002, z1 + 0.02),
    pad(s, 0, x0 + 0.018, x1 - 0.016, z0 + 0.02, z1 - 0.004),
  ];
  faces.poly(c.fur, loops[0]);
  for (let i = 0; i < loops.length - 1; i++) faces.band(c.fur, loops[i], loops[i + 1]);
}

/** 네 발로 선 몸. 화났을 때 쓴다 */
export function makeChihuahuaStanding() {
  const faces = new Faces();
  /** 몸통의 세로 단면. 등, 옆구리, 배 순서로 한 바퀴 돈다 */
  const rib = (z: number, back: number, backW: number, side: number, belly: number): V[] => [
    [backW, back, z],
    [side, 0.235, z],
    [side * 0.92, belly, z],
    [-side * 0.92, belly, z],
    [-side, 0.235, z],
    [-backW, back, z],
  ];
  const ribs = [rib(0.13, 0.35, 0.085, 0.125, 0.15), rib(0.06, 0.385, 0.1, 0.168, 0.12), rib(-0.1, 0.385, 0.1, 0.166, 0.12), rib(-0.24, 0.355, 0.092, 0.17, 0.12), rib(-0.34, 0.27, 0.06, 0.125, 0.15)];
  faces.poly(c.furMid, ribs[0]);
  for (let i = 0; i < ribs.length - 1; i++) faces.band(c.fur, ribs[i], ribs[i + 1]);
  faces.poly(c.fur, ribs[4]);
  for (const s of [1, -1]) {
    for (const [z0, z1, f0, f1] of [[-0.035, 0.122, 0, 0.128], [-0.352, -0.2, -0.345, -0.225]] as const) {
      leg(faces, s, [pad(s, 0.32, 0.05, 0.118, z0 + 0.02, z1 - 0.02), pad(s, 0.2, 0.046, 0.18, z0, z1)], 0.052, 0.164, f0, f1);
    }
  }
  return faces.build([0, 0, 0]);
}

/** 엉덩이를 대고 앉은 몸. 앞다리는 곧게 세우고 뒷다리는 옆으로 접었다 */
export function makeChihuahuaSitting() {
  const faces = new Faces();
  const loop = (y: number, w: number, front: number, back: number): V[] => {
    const half: V[] = [[w * 0.55, y, front], [w, y, front - 0.06], [w, y, back + 0.09], [w * 0.5, y, back]];
    return [...half, ...half.map((p) => mirror(p, -1)).reverse()];
  };
  const loops = [loop(0.53, 0.105, 0.09, -0.11), loop(0.4, 0.14, 0.125, -0.19), loop(0.25, 0.16, 0.115, -0.3), loop(0.12, 0.165, 0.07, -0.365), loop(0, 0.145, 0.02, -0.34)];
  faces.poly(c.fur, loops[0]).band(c.furMid, loops[0], loops[1]);
  for (let i = 1; i < loops.length - 1; i++) faces.band(c.fur, loops[i], loops[i + 1]);
  for (const s of [1, -1]) {
    leg(faces, s, [pad(s, 0.38, 0.04, 0.125, -0.02, 0.118), pad(s, 0.24, 0.034, 0.152, -0.01, 0.136)], 0.036, 0.146, 0.004, 0.132);
    // 접은 뒷다리와 앞으로 나온 발
    const thigh = (x: number, k: number): V[] =>
      [[0.1, 0], [0.1, 0.1], [0.05, 0.21], [-0.04, 0.26], [-0.13, 0.22], [-0.17, 0.1], [-0.15, 0]].map(([z, y]) => mirror([x, y * k, -0.2 + z * k], s));
    faces.band(c.furMid, thigh(0.12, 1), thigh(0.205, 0.86)).poly(c.fur, thigh(0.205, 0.86));
    const toe = [pad(s, 0.085, 0.135, 0.2, -0.22, 0.01), pad(s, 0.05, 0.122, 0.226, -0.24, 0.045), pad(s, 0.018, 0.122, 0.224, -0.24, 0.043), pad(s, 0, 0.138, 0.206, -0.22, 0.02)];
    faces.poly(c.fur, toe[0]);
    for (let i = 0; i < toe.length - 1; i++) faces.band(c.fur, toe[i], toe[i + 1]);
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
      { at: [0, 0, 0.03], r: 0.045 },
      { at: [0, 0.02, -0.08], r: 0.062 },
      { at: [0, 0.1, -0.13], r: 0.055 },
      { at: [0, 0.2, -0.12], r: 0.012 },
    ],
    [c.fur, c.fur, c.fur, c.fur],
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
  startled: { white: [84, 94], pupil: [152, 580], pupilSize: [44, 52] },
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
      ctx.roundRect(-98, 372, 196, 86, 20);
      ctx.fill();
      const teeth = 6;
      const zig = Array.from({ length: teeth * 2 + 1 }, (_, i): P => [-96 + (i * 192) / (teeth * 2), i % 2 ? 398 : 432]);
      ctx.strokeStyle = c.gum;
      ctx.lineWidth = 15;
      ctx.lineJoin = 'miter';
      trace(zig);
      ctx.stroke();
    } else if (mood === 'bark') {
      // 활짝 벌린 입. 위에는 톱니, 아래에는 송곳니 두 개
      const mouth: P[] = [[-76, 456], [76, 456], [88, 400], [80, 336], [58, 322], [-58, 322], [-80, 336], [-88, 400]];
      shape(c.mouth, mouth);
      ctx.save();
      trace(mouth);
      ctx.clip();
      oval(c.tongue, 0, 330, 64, 40);
      ctx.restore();
      const teeth = 5;
      shape(c.white, [[-78, 454], ...Array.from({ length: teeth * 2 + 1 }, (_, i): P => [-78 + (i * 156) / (teeth * 2), i % 2 ? (i === 1 || i === teeth * 2 - 1 ? 402 : 418) : 446]), [78, 454]]);
      for (const s of [1, -1]) shape(c.white, [[76, 326], [44, 320], [60, 366]], s);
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
