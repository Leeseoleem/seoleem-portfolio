import { CanvasTexture, SRGBColorSpace } from 'three';
import { Faces, mirror, pad, rib, ring, stack, tube, uvAt, type V } from './faces';
import { pocketPalette } from './palette';

// 너구리의 면. 앞은 +z, 바닥이 y=0, 서 있을 때 키가 1이다. 방에 놓을 때 줄인다.

const c = pocketPalette.raccoon;
const ATLAS = 256;
/** 좌표는 그대로 두고 그림만 이만큼 크게 굽는다. 가까이서 봐도 눈과 안경테가 또렷하다 */
const SHARP = 3;
const DOTS = 256 / 0.96;
const FACE_TOP = 0.9;
const uv = uvAt(ATLAS);
const faceUv = ([x, y]: V) => uv(128 + x * DOTS, (FACE_TOP - y) * DOTS);

export const raccoonPivots = {
  head: [0, 0.3, -0.05],
  tail: [0, 0.3, -0.42],
} as const satisfies Record<string, V>;

/** 티켓을 꺼내 무는 입의 위치. 머리 관절에서 잰 값이다 */
export const RACCOON_MOUTH: V = [0, 0.13, 0.46];

/** 얼굴 무늬는 앞에서 비춘 그림으로 입히고, 귀와 주둥이는 면으로 세운다 */
export function makeRaccoonHead() {
  const faces = new Faces();
  const rings = [
    ring(12, 0.835, 0.19, 0.18, 0.18),
    ring(12, 0.765, 0.325, 0.28, 0.27),
    ring(12, 0.63, 0.42, 0.345, 0.318),
    ring(12, 0.49, 0.45, 0.375, 0.31),
    ring(12, 0.38, 0.36, 0.32, 0.2),
    ring(12, 0.29, 0.21, 0.21, 0.09),
  ];
  const front = (r: V[]) => [...r.slice(9), ...r.slice(0, 4)];
  const back = (r: V[]) => r.slice(3, 10);
  const apex: V = [0, 0.864, 0];
  for (let i = 0; i < 12; i++) faces.poly(c.fur, [apex, rings[0][i], rings[0][(i + 1) % 12]]);
  for (let i = 0; i < rings.length - 1; i++) {
    faces.band('#ffffff', front(rings[i]), front(rings[i + 1]), false, faceUv);
    faces.band(i < 3 ? c.fur : c.furDark, back(rings[i]), back(rings[i + 1]), false);
  }
  faces.poly(c.furDark, rings[5]);

  for (const s of [1, -1]) {
    const m = (p: V) => mirror(p, s);
    // 귀. 앞은 테두리와 분홍 속살, 뒤는 두툼한 등
    const rim = [[0.05, 0.84, 0.06], [0.095, 0.945, 0.068], [0.185, 1, 0.07], [0.285, 0.985, 0.055], [0.365, 0.92, 0.035], [0.41, 0.8, 0.01], [0.408, 0.672, 0]].map(([x, y, z]) => m([x, y, z]));
    const inside = [[0.115, 0.84, 0.1], [0.142, 0.9, 0.074], [0.2, 0.93, 0.058], [0.265, 0.908, 0.046], [0.312, 0.85, 0.044], [0.328, 0.76, 0.05]].map(([x, y, z]) => m([x, y, z]));
    faces.poly(c.earInner, [m([0.2, 0.76, 0.12]), ...inside]);
    faces.band(c.dark, rim.slice(0, 6), inside, false);
    faces.poly(c.dark, [rim[5], rim[6], inside[5]]);
    const spine = [[0.08, 0.82, -0.07], [0.12, 0.905, -0.055], [0.195, 0.955, -0.05], [0.28, 0.94, -0.055], [0.345, 0.88, -0.062], [0.385, 0.775, -0.07], [0.385, 0.68, -0.07]].map(([x, y, z]) => m([x, y, z]));
    faces.band(c.dark, rim, spine, false);
    faces.poly(c.dark, [m([0.22, 0.7, -0.08]), ...spine]);
  }

  // 주둥이. 얼굴에 박힌 밑동에서 코끝으로 좁아진다
  const half = (points: V[]): V[] => [...points, ...points.slice(0, -1).reverse().map((p) => mirror(p, -1))];
  const root = half([[0.074, 0.536, 0.33], [0.15, 0.455, 0.3], [0.178, 0.386, 0.25], [0.15, 0.318, 0.2], [0, 0.3, 0.2]]);
  const end = half([[0.05, 0.52, 0.44], [0.115, 0.452, 0.42], [0.142, 0.4, 0.385], [0.115, 0.335, 0.33], [0, 0.322, 0.335]]);
  for (let i = 0; i < root.length; i++) {
    const j = (i + 1) % root.length;
    const upper = i === root.length - 1 || i < 1 || i === root.length - 2;
    faces.poly(upper ? c.muzzle : c.muzzleDark, [root[i], end[i], end[j], root[j]]);
  }
  // 앞면. 코 양옆은 밝고 턱은 한 톤 어둡다
  const bridge: V = [0, 0.446, 0.462];
  for (let i = 0; i < end.length; i++) {
    const j = (i + 1) % end.length;
    faces.poly(i === 0 || i >= end.length - 2 ? c.muzzle : c.muzzleDark, [bridge, end[i], end[j]]);
  }
  const nose = (z: number, k: number): V[] => half([[0.036 * k, 0.483 + 0.033 * k, z], [0.054 * k, 0.483, z], [0.036 * k, 0.483 - 0.033 * k, z], [0, 0.483 - 0.034 * k, z]]);
  faces.band(c.nose, nose(0.42, 1.12), nose(0.468, 1.08)).band(c.nose, nose(0.468, 1.08), nose(0.484, 0.7)).poly(c.nose, nose(0.484, 0.7));
  return faces.build(raccoonPivots.head);
}

export function makeRaccoonBody() {
  const faces = new Faces();
  // 앞가슴에서 엉덩이까지 z를 따라 세운 고리. 양 끝을 둥글게 오므리고 배 쪽은 어둡다
  const n = 12;
  const ribs = [
    rib(n, 0.135, 0.1, 0.24, 0.055),
    rib(n, 0.1, 0.19, 0.245, 0.115),
    rib(n, 0.01, 0.256, 0.268, 0.16),
    rib(n, -0.2, 0.268, 0.278, 0.176),
    rib(n, -0.37, 0.246, 0.284, 0.168),
    rib(n, -0.46, 0.17, 0.29, 0.115),
    rib(n, -0.495, 0.08, 0.292, 0.055),
  ];
  faces.poly(c.furDark, ribs[0]).poly(c.fur, ribs[ribs.length - 1]);
  for (let i = 0; i < ribs.length - 1; i++) {
    for (let k = 0; k < n; k++) {
      const next = (k + 1) % n;
      faces.poly(k < 3 || k > 8 ? c.fur : c.furDark, [ribs[i][k], ribs[i + 1][k], ribs[i + 1][next], ribs[i][next]]);
    }
  }
  // 짧은 다리와 앞으로 조금 나온 둥근 발
  for (const s of [1, -1]) {
    for (const z of [-0.02, -0.36]) {
      const foot = (y: number, r: number, toe: number) => pad(s, y, 0.138 - r, 0.138 + r, z - r, z + r + toe);
      stack(faces, c.dark, [foot(0.22, 0.07, 0), foot(0.15, 0.093, 0), foot(0.075, 0.084, 0.006), foot(0.045, 0.092, 0.026), foot(0.016, 0.09, 0.026), foot(0, 0.07, 0.014)]);
    }
  }
  return faces.build([0, 0, 0]);
}

export function makeRaccoonTail() {
  const faces = new Faces();
  tube(
    faces,
    [
      { at: [0, 0.31, -0.42], r: 0.1 },
      { at: [0, 0.31, -0.46], r: 0.145 },
      { at: [0, 0.3, -0.55], r: 0.165 },
      { at: [0, 0.28, -0.65], r: 0.165 },
      { at: [0, 0.26, -0.74], r: 0.14 },
      { at: [0, 0.24, -0.79], r: 0.07 },
    ],
    [c.dark, c.dark, c.fur, c.dark, c.dark],
  );
  return faces.build(raccoonPivots.tail);
}

/** 잘 때의 몸. 둥글게 만 등과 앞으로 감은 꼬리다 */
export function makeRaccoonCurl() {
  const faces = new Faces();
  const [x0, z0] = [0.2, -0.12];
  const loop = (y: number, w: number, d: number) => ring(12, y, w, d, d).map(([x, py, z]) => [x + x0, py, z + z0] as const);
  const loops = [loop(0.515, 0.12, 0.1), loop(0.475, 0.27, 0.23), loop(0.38, 0.4, 0.34), loop(0.22, 0.47, 0.4), loop(0.07, 0.445, 0.375), loop(0, 0.37, 0.31)];
  faces.poly(c.fur, loops[0]);
  for (let i = 0; i < loops.length - 1; i++) faces.band(i < 3 ? c.fur : c.furDark, loops[i], loops[i + 1]);
  tube(
    faces,
    [
      { at: [0.66, 0.13, -0.06], r: 0.1 },
      { at: [0.64, 0.14, 0.12], r: 0.135 },
      { at: [0.52, 0.14, 0.27], r: 0.14 },
      { at: [0.36, 0.14, 0.36], r: 0.14 },
      { at: [0.2, 0.13, 0.4], r: 0.125 },
      { at: [0.09, 0.12, 0.4], r: 0.06 },
    ],
    [c.furDark, c.dark, c.fur, c.dark, c.dark],
  );
  return faces.build([0, 0, 0]);
}

/** 잠잘 때 떠오르는 z 한 글자. 한 변이 1이다 */
export function makeSleepLetter() {
  const faces = new Faces();
  faces.poly(c.sleep, [[-0.5, 0.5, 0], [0.5, 0.5, 0], [0.5, 0.26, 0], [-0.5, 0.26, 0]]);
  faces.poly(c.sleep, [[0.14, 0.28, 0], [0.5, 0.28, 0], [-0.14, -0.28, 0], [-0.5, -0.28, 0]]);
  faces.poly(c.sleep, [[-0.5, -0.26, 0], [0.5, -0.26, 0], [0.5, -0.5, 0], [-0.5, -0.5, 0]]);
  return faces.build([0, 0, 0]);
}

export type RaccoonMood = 'awake' | 'startled' | 'glad' | 'sleepy' | 'asleep';

/** 그림 원본을 네 배로 키워 잰 좌표의 눈금. 가운데가 432, 발바닥이 915다 */
const RULER = 1 / 880;

function makeFace(mood: RaccoonMood) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS * SHARP;
  canvas.height = ATLAS * SHARP;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(SHARP, SHARP);
    const scale = RULER * DOTS;
    ctx.fillStyle = c.fur;
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    ctx.save();
    ctx.transform(scale, 0, 0, scale, 128, (FACE_TOP / RULER - 915) * scale);
    const shape = (color: string, points: [number, number][], s = 1) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x * s, y);
      ctx.fill();
    };
    // 광대 아래는 그늘진 털
    shape(c.furDark, [[-500, 470], [0, 540], [500, 470], [500, 800], [-500, 800]]);
    shape(c.brow, [[-75, 268], [75, 268], [72, 470], [-72, 470]]);
    for (const s of [1, -1]) {
      shape(c.mask, [[86, 252], [250, 342], [338, 482], [272, 560], [150, 588], [66, 520], [64, 285]], s);
      ctx.lineCap = 'round';
      if (mood === 'startled') {
        // 동그랗게 뜬 눈
        ctx.fillStyle = c.eye;
        ctx.beginPath();
        ctx.ellipse(s * 170, 412, 56, 66, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.pupil;
        ctx.beginPath();
        ctx.ellipse(s * 170, 412, 25, 31, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (mood === 'awake' || mood === 'sleepy') {
        ctx.fillStyle = c.pupil;
        ctx.beginPath();
        ctx.ellipse(s * 160, 410, 38, 60, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.eye;
        ctx.beginPath();
        ctx.roundRect(s * 181 - 21, 356, 42, 108, 10);
        ctx.fill();
        if (mood === 'sleepy') {
          // 눈꺼풀이 절반 넘게 내려온다
          shape(c.mask, [[108, 340], [216, 340], [216, 424], [108, 418]], s);
          ctx.strokeStyle = c.lid;
          ctx.lineWidth = 15;
          ctx.beginPath();
          ctx.moveTo(s * 116, 418);
          ctx.lineTo(s * 208, 426);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = c.lid;
        ctx.lineWidth = 17;
        ctx.beginPath();
        if (mood === 'glad') ctx.arc(s * 175, 440, 48, Math.PI * 1.15, Math.PI * 1.85);
        else ctx.arc(s * 175, 385, 48, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(240, 240, 16, 16);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export const makeRaccoonFaces = (): Record<RaccoonMood, CanvasTexture> => ({
  awake: makeFace('awake'),
  startled: makeFace('startled'),
  glad: makeFace('glad'),
  sleepy: makeFace('sleepy'),
  asleep: makeFace('asleep'),
});
