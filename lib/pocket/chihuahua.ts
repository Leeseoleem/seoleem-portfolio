import { CanvasTexture, SRGBColorSpace } from 'three';
import { Faces, mirror, ring, tube, uvAt, type V } from './faces';
import { pocketPalette } from './palette';

// 치와와의 면. 앞은 +z, 바닥이 y=0, 앉았을 때 귀 끝까지의 키가 1이다. 방에 놓을 때 줄인다.

const c = pocketPalette.chihuahua;
const ATLAS = 256;
const DOTS = 400;
const FACE_TOP = 0.84;
const uv = uvAt(ATLAS);
const faceUv = ([x, y]: V) => uv(128 + x * DOTS, (FACE_TOP - y) * DOTS);

const neck: V = [0, 0.36, -0.02];
/** 귀와 혀의 위치는 머리 관절에서 잰다 */
export const chihuahuaPivots = {
  head: neck,
  earL: [0.18, 0.4, -0.06],
  earR: [-0.18, 0.4, -0.06],
  tongue: [-0.035, 0.095, 0.35],
  tail: [0, 0.09, -0.32],
} as const satisfies Record<string, V>;

const fromNeck = ([x, y, z]: V): V => [x + neck[0], y + neck[1], z + neck[2]];

export function makeChihuahuaHead() {
  const faces = new Faces();
  const rings = [
    ring(12, 0.825, 0.11, 0.1, 0.1),
    ring(12, 0.77, 0.19, 0.22, 0.17),
    ring(12, 0.68, 0.262, 0.305, 0.21),
    ring(12, 0.6, 0.293, 0.338, 0.223),
    ring(12, 0.515, 0.3, 0.372, 0.223),
    ring(12, 0.43, 0.238, 0.33, 0.17),
    ring(12, 0.36, 0.14, 0.2, 0.1),
  ];
  const front = (r: V[]) => [...r.slice(9), ...r.slice(0, 4)];
  const back = (r: V[]) => r.slice(3, 10);
  faces.poly(c.fur, rings[0]);
  for (let i = 0; i < rings.length - 1; i++) {
    faces.band('#ffffff', front(rings[i]), front(rings[i + 1]), false, faceUv);
    faces.band(i < 4 ? c.fur : i === 4 ? c.furMid : c.furDark, back(rings[i]), back(rings[i + 1]), false);
  }
  faces.poly(c.furDark, rings[6]);

  // 위가 넓은 코
  const nose = (z: number, k: number): V[] =>
    [[-0.04, 0.034], [0.04, 0.034], [0.052, 0.016], [0.045, -0.012], [0.014, -0.036], [-0.014, -0.036], [-0.045, -0.012], [-0.052, 0.016]].map(([x, y]) => [x * k, 0.549 + y * k, z] as const);
  faces.band(c.dark, nose(0.34, 1), nose(0.405, 0.88)).poly(c.dark, nose(0.405, 0.88));
  return faces.build(neck);
}

/** 크고 뾰족한 귀 한 짝. 화날 때 뒤로 젖히려고 머리와 따로 둔다 */
export function makeChihuahuaEar(s: number) {
  const faces = new Faces();
  const m = (p: V) => mirror(p, s);
  const rim = [m([0.075, 0.81, 0.02]), m([0.149, 0.945, -0.01]), m([0.355, 1, -0.05]), m([0.386, 0.777, -0.06]), m([0.28, 0.635, 0])];
  const inside = [m([0.15, 0.79, 0.06]), m([0.204, 0.892, 0.005]), m([0.326, 0.938, -0.035]), m([0.347, 0.782, -0.035]), m([0.262, 0.68, 0.03])];
  faces.band(c.fur, rim, inside);
  faces.poly(c.ear, inside);
  const spine = [m([0.09, 0.78, -0.12]), m([0.19, 0.88, -0.13]), m([0.31, 0.87, -0.13]), m([0.32, 0.75, -0.14]), m([0.26, 0.64, -0.12])];
  faces.band(c.fur, rim, spine);
  faces.poly(c.furMid, spine);
  return faces.build(fromNeck(s > 0 ? chihuahuaPivots.earL : chihuahuaPivots.earR));
}

export function makeChihuahuaTongue() {
  const faces = new Faces();
  const slab = (z: number): V[] => [[-0.058, 0, z], [0.058, 0, z], [0.058, -0.055, z + 0.03], [0.034, -0.09, z + 0.035], [-0.034, -0.09, z + 0.035], [-0.058, -0.055, z + 0.03]];
  faces.band(c.tongueDark, slab(0.022), slab(-0.01)).poly(c.tongue, slab(0.022));
  faces.poly(c.tongueDark, [[-0.004, 0, 0.024], [0.004, 0, 0.024], [0.004, -0.045, 0.049], [-0.004, -0.045, 0.049]]);
  return faces.build([0, 0, 0]);
}

/** 엉덩이를 대고 앉은 몸. 앞다리는 곧게 세우고 뒷다리는 옆으로 접었다 */
export function makeChihuahuaBody() {
  const faces = new Faces();
  const rings = [ring(10, 0.4, 0.115, 0.08, 0.1), ring(10, 0.27, 0.155, 0.1, 0.2), ring(10, 0.13, 0.175, 0.085, 0.31), ring(10, 0, 0.155, 0.06, 0.32)];
  faces.band(c.furDark, rings[0], rings[1]).band(c.fur, rings[1], rings[2]).band(c.furMid, rings[2], rings[3]);
  for (const s of [1, -1]) {
    const box = (y: number, x0: number, x1: number, z0: number, z1: number): V[] => [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]].map(([x, py, z]) => mirror([x, py, z], s));
    const shoulder = box(0.27, 0.05, 0.158, -0.02, 0.095);
    const paw = box(0, 0.05, 0.152, 0.01, 0.125);
    faces.band(c.fur, shoulder, paw).poly(c.fur, shoulder);
    // 접은 뒷다리와 앞으로 나온 발
    const thigh = (x: number, k: number): V[] =>
      [[0, 0.02], [0, 0.12], [-0.08, 0.2], [-0.19, 0.19], [-0.26, 0.1], [-0.25, 0]].map(([z, y]) => mirror([x, y * k, -0.04 + z * k], s));
    faces.band(c.furMid, thigh(0.12, 1), thigh(0.205, 0.88)).poly(c.fur, thigh(0.205, 0.88));
    const toe = (y: number, k: number) => box(y, 0.13, 0.13 + 0.09 * k, -0.2, 0.03 * k);
    faces.band(c.fur, toe(0.05, 0.8), toe(0, 1)).poly(c.fur, toe(0.05, 0.8));
  }
  return faces.build([0, 0, 0]);
}

export function makeChihuahuaTail() {
  const faces = new Faces();
  tube(
    faces,
    [
      { at: [0, 0, 0], r: 0.04 },
      { at: [0, 0.03, -0.09], r: 0.055 },
      { at: [0, 0.12, -0.16], r: 0.05 },
      { at: [0, 0.24, -0.17], r: 0.012 },
    ],
    [c.furMid, c.fur, c.fur, c.fur],
  );
  return faces.build([0, 0, 0]);
}

/** 가운데가 눌린 여덟모 방석 */
export function makeCushion() {
  const faces = new Faces();
  const loops = [ring(8, 0, 0.44, 0.42, 0.42), ring(8, 0.07, 0.5, 0.48, 0.48), ring(8, 0.15, 0.45, 0.43, 0.43), ring(8, 0.11, 0.33, 0.31, 0.31)];
  faces.band(c.cushion, loops[0], loops[1]).band(c.cushion, loops[1], loops[2]).band(c.cushionTop, loops[2], loops[3]);
  faces.poly(c.cushionTop, loops[3]);
  return faces.build([0, 0, 0]);
}

export type ChihuahuaMood = 'calm' | 'angry';

function makeFace(mood: ChihuahuaMood) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS;
  canvas.height = ATLAS;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // 가로는 얼굴 가운데가 0, 세로는 바닥이 0이고 위가 +인 좌표로 그린다. 눈금은 1/1000이다
    const scale = DOTS / 1000;
    ctx.fillStyle = c.fur;
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    ctx.setTransform(scale, 0, 0, -scale, 128, FACE_TOP * DOTS);
    ctx.fillStyle = c.furMid;
    ctx.fillRect(-400, 0, 800, 515);
    ctx.fillStyle = c.furDark;
    ctx.fillRect(-400, 0, 800, 425);
    const shape = (color: string, points: [number, number][], s = 1) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x * s, y);
      ctx.fill();
    };
    const oval = (color: string, x: number, y: number, rx: number, ry: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const s of [1, -1]) {
      oval(c.white, s * 177, 590, 82, 82);
      if (mood === 'calm') {
        oval(c.dark, s * 177, 607, 51, 57);
      } else {
        // 안쪽으로 처진 눈꺼풀이 눈을 반쯤 덮는다
        oval(c.dark, s * 160, 575, 38, 42);
        shape(c.fur, [[70, 590], [270, 662], [270, 720], [70, 720]], s);
        shape(c.dark, [[72, 604], [262, 676], [268, 648], [78, 574]], s);
      }
    }
    if (mood === 'calm') {
      ctx.fillStyle = c.dark;
      ctx.fillRect(-11, 445, 22, 80);
    } else {
      // 이를 드러낸 입
      shape(c.mouth, [[-100, 415], [-78, 472], [0, 490], [78, 472], [100, 415], [0, 432]]);
      shape(c.white, [[-86, 455], [-74, 473], [-40, 482], [-58, 440]]);
      shape(c.white, [[86, 455], [74, 473], [40, 482], [58, 440]]);
      shape(c.white, [[-34, 483], [0, 490], [34, 483], [16, 462], [0, 474], [-16, 462]]);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(240, 240, 16, 16);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export const makeChihuahuaFaces = (): Record<ChihuahuaMood, CanvasTexture> => ({ calm: makeFace('calm'), angry: makeFace('angry') });
