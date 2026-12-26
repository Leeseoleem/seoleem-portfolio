import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MathUtils, SRGBColorSpace } from 'three';
import { Clay, egg } from './clay';
import { earLoops, Faces, mirror, pad, pipe, rib, ring, tube, uvAt, type V } from './faces';
import { graft } from './graft';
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

/** 아래턱이 도는 관절, 볼 안의 먹을 것이 불룩해지는 자리, 티켓을 문 입술의 자리. 모두 머리 관절에서 잰 값이다 */
export const RACCOON_JAW: V = [0, 0.06, 0.25];
export const RACCOON_CHEEK: V = [0.1, 0.13, 0.345];
export const RACCOON_LIPS: V = [0, 0.092, 0.45];

/** 코끝. 머리 관절에서 잰 값이다 */
export const RACCOON_NOSE: V = [0, 0.183, 0.55];

/** 귀와 주둥이를 붙이기 전의 머리. 얼굴 무늬는 앞에서 비춘 그림으로 입힌다 */
function skull() {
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
  return faces;
}

/** 윗입술. 가운데가 살짝 들려 웃는 입 모양이 된다 */
const upperLip: V[] = [[0.078, 0.392, 0.412], [0.04, 0.383, 0.426], [0, 0.396, 0.434], [-0.04, 0.383, 0.426], [-0.078, 0.392, 0.412]];

export function makeRaccoonHead() {
  const faces = skull();
  const host = faces.surface();

  for (const s of [1, -1]) {
    // 둥근 귀. 앞은 테두리와 분홍 속살, 뒤는 두툼한 등
    const loops = earLoops(
      [
        { inner: [0.1, 0.7, 0], outer: [0.33, 0.57, -0.02], dip: 0.01, back: 0.12 },
        { inner: [0.065, 0.85, 0.045], outer: [0.4, 0.69, 0.01], dip: 0.02, back: 0.13, edge: 0.17 },
        { inner: [0.08, 0.91, 0.05], outer: [0.415, 0.785, 0.012], dip: 0.035, back: 0.125, edge: 0.18 },
        { inner: [0.115, 0.96, 0.052], outer: [0.4, 0.87, 0.018], dip: 0.035, back: 0.11, edge: 0.23 },
        { inner: [0.16, 0.99, 0.05], outer: [0.36, 0.93, 0.025], dip: 0.018, back: 0.09, edge: 0.36 },
        { inner: [0.215, 1, 0.042], outer: [0.3, 0.975, 0.03], dip: 0.004, back: 0.055 },
      ],
      s,
    );
    graft(faces, host, loops, { color: (j, i) => (i === 1 && j < 3 ? c.earInner : c.dark), gap: 0.025, spread: 0.03 });
  }

  // 주둥이의 위쪽. 얼굴에 박힌 밑동에서 코끝으로 좁아지고, 아랫변이 윗입술이다
  const across = (points: V[]): V[] => [...points, ...points.slice().reverse().map((p) => mirror(p, -1))];
  const root = across([[0.074, 0.536, 0.33], [0.15, 0.455, 0.3], [0.164, 0.392, 0.25]]);
  const end = across([[0.05, 0.52, 0.44], [0.115, 0.452, 0.42], [0.128, 0.408, 0.385]]);
  faces.join(
    host,
    0.08,
    () => {
      for (let i = 0; i < root.length; i++) if (i !== 2) faces.poly(c.muzzle, [root[i], end[i], end[(i + 1) % end.length], root[(i + 1) % root.length]]);
    },
    'shade',
  );
  const bridge: V = [0, 0.446, 0.462];
  const lip: V[] = [end[2], ...upperLip, end[3]];
  for (const [a, b] of [[end[5], end[0]], [end[0], end[1]], [end[1], end[2]], [end[4], end[5]], [end[3], end[4]]]) faces.poly(c.muzzle, [bridge, a, b]);
  for (let i = 0; i < lip.length - 1; i++) faces.poly(c.muzzle, [bridge, lip[i], lip[i + 1]]);
  // 다문 입의 선. 주둥이보다 조금 어두운 색으로 가운데에만 짧게 긋는다
  for (let i = 0; i < upperLip.length - 1; i++) {
    const line = ([x, y, z]: V, drop: number): V => [x, y - drop, z + 0.003];
    faces.poly(c.lip, [line(upperLip[i], 0), line(upperLip[i + 1], 0), line(upperLip[i + 1], 0.007), line(upperLip[i], 0.007)]);
  }
  // 입천장
  faces.poly(c.muzzleDark, [root[2], ...lip, root[3]]);
  const half = (points: V[]): V[] => [...points, ...points.slice(0, -1).reverse().map((p) => mirror(p, -1))];
  const nose = (z: number, k: number): V[] => half([[0.036 * k, 0.483 + 0.033 * k, z], [0.054 * k, 0.483, z], [0.036 * k, 0.483 - 0.033 * k, z], [0, 0.483 - 0.034 * k, z]]);
  faces.band(c.nose, nose(0.42, 1.12), nose(0.468, 1.08)).band(c.nose, nose(0.468, 1.08), nose(0.484, 0.7)).poly(c.nose, nose(0.484, 0.7));
  return faces.build(raccoonPivots.head);
}

/** 따로 움직이는 아래턱. 다물면 윗입술에 꼭 맞는다 */
export function makeRaccoonJaw() {
  const faces = new Faces();
  const [back, corner, front, middle]: V[] = [[0.1, 0.39, 0.24], [0.08, 0.392, 0.402], [0.04, 0.38, 0.417], [0, 0.392, 0.424]];
  const [heel, chin, tip, throat]: V[] = [[0.084, 0.345, 0.2], [0.05, 0.357, 0.388], [0, 0.35, 0.398], [0, 0.325, 0.2]];
  for (const s of [1, -1]) {
    const poly = (points: V[]) => faces.poly(c.muzzle, points.map((p) => mirror(p, s)));
    poly([back, corner, chin, heel]);
    poly([corner, front, chin]);
    poly([front, middle, tip, chin]);
    poly([heel, chin, tip, throat]);
  }
  faces.poly(c.mouth, [back, corner, front, middle, ...[front, corner, back].map((p) => mirror(p, -1))]);
  return faces.build([RACCOON_JAW[0], RACCOON_JAW[1] + raccoonPivots.head[1], RACCOON_JAW[2] + raccoonPivots.head[2]]);
}

/** 우물거릴 때 볼을 불룩하게 만드는 덩이 */
export const makeRaccoonCheek = () =>
  new Clay([egg(c.muzzle, [0, 0, 0], [0.082, 0.062, 0.1], { melt: 0.02 })], false).build({ x: [-0.13, -0.035, 0.035, 0.13], y: [-0.1, -0.028, 0.028, 0.1], z: [-0.16, -0.045, 0.045, 0.16] });

/** 티켓 너비의 절반과, 늘어진 종이가 옆으로 기우는 각도 */
const TICKET_HALF = 0.09;
const TICKET_LEAN = 0.38;

/** 입에 문 티켓. 한쪽 끝은 입술 사이로 들어가 있고, 밖으로 나온 종이는 무게에 휘어 비스듬히 늘어진다. 원점은 입술이다 */
export function makeRaccoonTicket() {
  const path = [[0.004, -0.1], [0.002, 0], [-0.008, 0.045], [-0.045, 0.075], [-0.11, 0.09], [-0.18, 0.092], [-0.25, 0.08], [-0.315, 0.058]] as const;
  const position: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const lengths = path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  const total = lengths.reduce((a, b) => a + b, 0);
  let gone = 0;
  let [cx, cy] = [0, path[0][0]];
  path.forEach(([y, z], i) => {
    gone += lengths[i];
    // 입술을 벗어나면서 옆으로 조금씩 기울어진다
    const lean = TICKET_LEAN * MathUtils.smoothstep(gone, 0.1, 0.24);
    if (i) {
      const down = y - path[i - 1][0];
      cx += down * Math.sin(lean);
      cy += down * Math.cos(lean);
    }
    for (const side of [1, -1]) {
      position.push(cx + side * TICKET_HALF * Math.cos(lean), cy - side * TICKET_HALF * Math.sin(lean), z);
      uvs.push(1 - gone / total, side > 0 ? 0 : 1);
    }
    if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}
/** 다리와 꼬리를 붙이기 전의 몸통 */
function trunk() {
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
  const flank = `#${new Color(c.fur).lerp(new Color(c.furDark), 0.5).getHexString()}`;
  faces.poly(c.furDark, ribs[0]).poly(c.fur, ribs[ribs.length - 1]);
  for (let i = 0; i < ribs.length - 1; i++) {
    for (let k = 0; k < n; k++) {
      const next = (k + 1) % n;
      // 등과 배의 색이 옆구리에서 한 단계를 거쳐 바뀐다
      faces.poly(k < 3 || k > 8 ? c.fur : k === 3 || k === 8 ? flank : c.furDark, [ribs[i][k], ribs[i + 1][k], ribs[i + 1][next], ribs[i][next]]);
    }
  }
  return faces;
}

export function makeRaccoonBody() {
  const faces = new Faces();
  faces.join(skull().surface(), 0.14, () => faces.copy(trunk()), 'color');
  const host = trunk().surface();
  // 짧은 다리와 앞으로 조금 나온 둥근 발
  for (const s of [1, -1]) {
    for (const z of [-0.02, -0.36]) {
      const foot = (y: number, r: number, toe: number) => pad(s, y, 0.138 - r, 0.138 + r, z - r, z + r + toe);
      graft(faces, host, [foot(0.24, 0.085, 0), foot(0.15, 0.093, 0), foot(0.075, 0.084, 0.006), foot(0.045, 0.092, 0.026), foot(0.016, 0.09, 0.026), foot(0, 0.07, 0.014)], { color: c.dark, gap: 0.02, spread: 0.035 });
    }
  }
  return faces.build([0, 0, 0]);
}

export function makeRaccoonTail() {
  const faces = new Faces();
  const colors = [c.fur, c.dark, c.dark, c.fur, c.dark, c.dark];
  const loops = pipe([
    { at: [0, 0.3, -0.36], r: 0.075 },
    { at: [0, 0.31, -0.47], r: 0.095 },
    { at: [0, 0.31, -0.53], r: 0.14 },
    { at: [0, 0.3, -0.6], r: 0.158 },
    { at: [0, 0.28, -0.69], r: 0.16 },
    { at: [0, 0.26, -0.77], r: 0.135 },
    { at: [0, 0.24, -0.82], r: 0.065 },
  ]);
  graft(faces, trunk().surface(), loops, { color: (j) => colors[j], gap: 0.02, spread: 0.035 });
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

export type RaccoonMood = 'awake' | 'startled' | 'glad' | 'sleepy' | 'annoyed' | 'asleep';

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
        ctx.ellipse(s * 170, 408, 70, 82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.pupil;
        ctx.beginPath();
        ctx.ellipse(s * 168, 408, 25, 30, 0, 0, Math.PI * 2);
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
      } else if (mood === 'annoyed') {
        // 눈을 일자로 감고 못 본 체한다
        ctx.strokeStyle = c.lid;
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(s * 112, 412);
        ctx.lineTo(s * 226, 412);
        ctx.stroke();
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
  annoyed: makeFace('annoyed'),
  asleep: makeFace('asleep'),
});
