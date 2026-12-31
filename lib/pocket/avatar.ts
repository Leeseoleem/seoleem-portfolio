import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three';
import { Faces, mirror, plump, ring, tube, uvAt, type V } from './faces';
import { graft } from './graft';
import { pocketPalette } from './palette';

// 캐릭터의 면을 꼭짓점 단위로 직접 짠다. 앞은 +z, 발바닥이 y=0, 키는 1.2다.
// 색은 면마다 꼭짓점 색으로 준다.

const c = pocketPalette.me;

/** 얼굴과 후드티 앞면을 그리는 그림 한 장의 크기 */
const ATLAS = 256;
/** 좌표는 그대로 두고 그림만 이만큼 크게 굽는다. 가까이서 봐도 눈과 안경테가 또렷하다 */
const SHARP = 3;
/** 그림에서 1단위 길이가 차지하는 점 수 */
const DOTS = 533;
const FACE_TOP = 1.01;
const HOODIE_TOP = 0.62;
const HOODIE_ROW = 198;

const uv = uvAt(ATLAS);
const faceUv = ([x, y]: V) => uv(128 + x * DOTS, (FACE_TOP - y) * DOTS);
const hoodieUv = ([x, y]: V) => uv(64 + x * 240, HOODIE_ROW + (HOODIE_TOP - y) * 224);

export const pivots = {
  head: [0, 0.64, 0],
  torso: [0, 0, 0],
  armL: [0.105, 0.585, 0.01],
  armR: [-0.105, 0.585, 0.01],
  legL: [0.0705, 0.32, 0],
  legR: [-0.0705, 0.32, 0],
} as const satisfies Record<string, V>;

/** 코끝. 머리 관절에서 잰 값이다 */
export const AVATAR_NOSE: V = [0, 0.132, 0.285];

function makeHead() {
  const faces = new Faces();

  // 얼굴. 고리마다 정면에서 관자놀이까지 다섯 점을 두고 좌우를 뒤집어 쓴다
  const faceRing = (y: number, w: number, z: number): V[] => {
    const half: V[] = [[0, y, z], [w * 0.5, y, z * 0.95], [w * 0.86, y, z * 0.76], [w, y, z * 0.42], [w * 0.9, y, -0.05]];
    return [...half.slice(1).reverse().map((p) => mirror(p, -1)), ...half];
  };
  const face = [
    faceRing(1.005, 0.19, 0.215),
    faceRing(0.89, 0.226, 0.246),
    faceRing(0.757, 0.24, 0.262),
    faceRing(0.695, 0.212, 0.246),
    faceRing(0.646, 0.12, 0.2),
  ];
  for (let i = 0; i < face.length - 1; i++) faces.band('#ffffff', face[i], face[i + 1], false, faceUv);
  faces.poly(c.skin, face[4]);

  // 코. 가운데가 솟은 세모
  const tip: V = [0, 0.772, 0.274];
  faces.poly(c.nose, [[-0.001, 0.833, 0.258], [-0.024, 0.772, 0.257], tip]);
  faces.poly(c.noseDark, [[-0.001, 0.833, 0.258], tip, [0.022, 0.772, 0.257]]);

  // 머리카락. 정수리부터 광대까지는 온전한 고리, 그 아래는 앞이 트인 단발이다
  const apex: V = [0, 1.2, 0.02];
  const crown = [ring(12, 1.168, 0.161, 0.15, 0.135), ring(12, 1.095, 0.236, 0.25, 0.228), ring(12, 0.997, 0.304, 0.28, 0.276)];
  for (let i = 0; i < 12; i++) faces.poly(c.hair, [apex, crown[0][i], crown[0][(i + 1) % 12]]);
  faces.band(c.hair, crown[0], crown[1]).band(c.hair, crown[1].slice(1), crown[2].slice(1), false);

  const brow = crown[2];
  const low = ring(12, 0.758, 0.357, 0.3, 0.311);
  const hem = ring(12, 0.64, 0.263, 0.2, 0.207).map(([x, y, z], i) => [x, y - (i === 6 ? 0.012 : 0), z] as const);
  faces.band(c.hair, brow.slice(3, 10), low.slice(3, 10), false);
  faces.band(c.hairDark, low.slice(3, 10), hem.slice(3, 10), false);

  for (const s of [1, -1]) {
    const m = (p: V) => mirror(p, s);
    const at = (points: V[], i: number) => points[s > 0 ? i : (12 - i) % 12];
    // 가운데 앞머리. 양옆으로 이마가 세모나게 드러난다
    const notch = m([0.093, 0.997, 0.257]);
    faces.poly(c.hair, [brow[0], [0, 0.915, 0.298], m([0.0905, 0.915, 0.277]), notch]);
    // 옆 앞머리
    // 앞머리가 갈라지는 점까지 이어 붙여 살색이 비치는 틈을 없앤다
    faces.poly(c.hair, [crown[1][0], brow[0], notch, at(brow, 1), at(crown[1], 1)]);
    const inner = m([0.12, 0.927, 0.262]);
    const middle = m([0.177, 0.918, 0.236]);
    const outer = m([0.226, 0.9, 0.182]);
    faces.poly(c.hair, [notch, inner, at(brow, 1)]);
    faces.poly(c.hair, [at(brow, 1), inner, middle]);
    faces.poly(c.hair, [at(brow, 1), middle, at(brow, 2)]);
    faces.poly(c.hair, [at(brow, 2), middle, outer]);
    // 볼을 덮고 내려오는 옆머리
    const cheek = m([0.247, 0.758, 0.165]);
    const end = m([0.155, 0.621, 0.14]);
    faces.poly(c.hair, [at(brow, 2), outer, cheek]);
    faces.poly(c.hair, [at(brow, 2), cheek, at(low, 3)]);
    faces.poly(c.hair, [at(brow, 2), at(low, 3), at(brow, 3)]);
    faces.poly(c.hairDark, [cheek, end, at(hem, 3)]);
    faces.poly(c.hairDark, [cheek, at(hem, 3), at(low, 3)]);
    // 안쪽 면
    faces.poly(c.hairDark, [outer, cheek, m([0.2, 0.758, 0.03]), m([0.2, 0.9, 0.03])]);
    faces.poly(c.hairDark, [cheek, end, m([0.13, 0.635, 0.02]), m([0.2, 0.758, 0.03])]);
  }
  // 목 위를 막는 밑면
  faces.poly(c.hairDark, [[0, 0.66, 0.05], [0.155, 0.621, 0.14], ...hem.slice(3, 10), [-0.155, 0.621, 0.14]]);

  // 안경. 알 두 개를 얼굴 곡면을 따라 살짝 벌린다
  const lens = (s: number) => {
    const turn = s * 0.28;
    const loop = (radius: number, depth: number): V[] =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const x = Math.cos(a) * radius;
        return [s * 0.142 + x * Math.cos(turn) + depth * Math.sin(turn), 0.826 + Math.sin(a) * radius, 0.262 - x * Math.sin(turn) + depth * Math.cos(turn)] as const;
      });
    faces.band(c.glasses, loop(0.093, 0), loop(0.079, 0));
    faces.band(c.glasses, loop(0.093, 0), loop(0.093, -0.014));
    faces.band(c.glasses, loop(0.079, 0), loop(0.079, -0.014));
    // 안경다리는 옆머리 속으로 들어간다
    faces.poly(c.glasses, [[s * 0.222, 0.872, 0.234], [s * 0.224, 0.86, 0.234], [s * 0.238, 0.866, 0.14], [s * 0.238, 0.878, 0.14]]);
  };
  lens(1);
  lens(-1);
  const bridge = (lift: number): V[] => [-0.056, -0.022, 0.022, 0.056].map((x, i) => [x, 0.832 + (i % 3 ? 0.014 : 0) + lift, 0.284 + (i % 3 ? 0.005 : 0)] as const);
  faces.band(c.glasses, bridge(0.006), bridge(-0.006), false);

  return faces.build(pivots.head);
}

const torsoRings = () => ({
  collar: ring(10, 0.603, 0.135, 0.118, 0.085),
  chest: ring(10, 0.5, 0.176, 0.152, 0.132),
  waist: ring(10, 0.375, 0.208, 0.177, 0.163),
});

/** 소매와 모자를 붙일 후드티의 겉면 */
function shirt() {
  const { collar, chest, waist } = torsoRings();
  return new Faces().band(c.hoodie, ring(10, 0.65, 0.1, 0.095, 0.07), collar).band(c.hoodie, collar, chest).band(c.hoodie, chest, waist).poly(c.hoodie, waist).surface();
}

function makeTorso() {
  const faces = new Faces();
  const front = (points: V[]) => [points[8], points[9], points[0], points[1], points[2]];
  const rest = (points: V[]) => points.slice(2, 9);
  const neck = ring(10, 0.65, 0.1, 0.095, 0.07);
  neck[0] = [0, 0.622, 0.108];
  const { collar, chest, waist } = torsoRings();
  const band = ring(10, 0.345, 0.186, 0.16, 0.148);
  const hem = ring(10, 0.302, 0.18, 0.155, 0.144);

  faces.poly(c.skin, ring(8, 0.645, 0.07, 0.088, 0.06));
  faces.poly(c.skin, [[-0.055, 0.66, 0.075], [0, 0.615, 0.104], [0.055, 0.66, 0.075]]);
  faces.band(c.hoodie, neck, collar);
  for (const [upper, lower] of [[collar, chest], [chest, waist]]) {
    faces.band('#ffffff', front(upper), front(lower), false, hoodieUv);
    faces.band(c.hoodie, rest(upper), rest(lower), false);
  }
  // 옷감이 불룩하게 접힌 뒤 시보리로 모인다
  faces.band(c.hoodieDark, waist, band).band(c.hoodieDark, band, hem);
  faces.poly(c.hoodieDark, hem);

  // 등에 늘어진 모자. 어깨에서 시작해 등 가운데가 가장 깊다
  const fold = (w: number, y: number, drop: number, z: number, out: number): V[] =>
    Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI;
      const deep = Math.sin(a);
      return [Math.cos(a) * w, y - drop * deep, z - out * deep] as const;
    });
  const folds = [fold(0.09, 0.655, 0, 0.02, 0.085), fold(0.128, 0.648, 0.006, 0.022, 0.15), fold(0.15, 0.618, 0.04, 0.014, 0.182), fold(0.146, 0.585, 0.082, 0.004, 0.182), fold(0.122, 0.56, 0.115, 0, 0.15), fold(0.09, 0.555, 0.11, 0, 0.09)];
  faces.join(shirt(), 0.05, () => {
    for (let i = 0; i < folds.length - 1; i++) faces.band(i < 3 ? c.hoodie : c.hoodieDark, folds[i], folds[i + 1], false);
  });

  return faces.build(pivots.torso);
}

/** 어깨와 손목. 왼팔 기준이다 */
export const ARM_FROM: V = [0.098, 0.6, 0.008];
export const ARM_TO: V = [0.232, 0.374, 0.008];
/** 왼팔에서 잰 자리를 오른팔로 옮긴다 */
export const mirrorArm = (v: V) => mirror(v, -1);

/** 팔꿈치 자리와 굽는 구간의 반너비. 어깨에서 손목 쪽으로 잰 길이다 */
export const ELBOW = 0.122;
export const ELBOW_SOFT = 0.06;

/** loose면 몸통에 붙이지 않은 온전한 원통으로 만든다. 내려 둔 팔은 겨드랑이 쪽이 잘려 있어 들어 올리면 비어 보인다 */
function makeArm(s: number, loose = false) {
  const faces = new Faces();
  // 어깨에서 손목까지 비스듬히 내려오는 축에 수직인 고리를 세운다
  const from = ARM_FROM;
  const to = ARM_TO;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const at = (t: number, side: number, z: number): V =>
    mirror([from[0] + along[0] * t - along[1] * side, from[1] + along[1] * t + along[0] * side, from[2] + z], s);
  const loop = (t: number, r: number, depth: number, n = 8): V[] =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return at(t, Math.cos(a) * r, Math.sin(a) * depth);
    });
  // 소매는 손목 앞에서 부풀었다가 시보리에서 모인다
  const sleeve = [loop(0, 0.036, 0.05), loop(length * 0.45, 0.046, 0.058), loop(length - 0.05, 0.052, 0.063), loop(length - 0.028, 0.044, 0.054)];
  const wrist = loop(length, 0.044, 0.053);
  if (loose) {
    // 어깨에서 팔꿈치까지 조금씩 굵어지고, 굽는 구간에는 고리를 촘촘히 둔다
    const bends = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => ELBOW + k * ELBOW_SOFT);
    const tube = [loop(-0.03, 0.022, 0.026), loop(-0.012, 0.04, 0.046), ...bends.map((t) => loop(t, 0.043 + t * 0.035, 0.052 + t * 0.045)), ...sleeve.slice(2), wrist];
    faces.poly(c.hoodie, tube[0]).poly(c.hoodieLight, wrist);
    for (let i = 0; i < tube.length - 1; i++) faces.band(i < tube.length - 2 ? c.hoodie : c.hoodieLight, tube[i], tube[i + 1]);
  } else graft(faces, shirt(), [...sleeve, wrist], { color: (j) => (j < 3 ? c.hoodie : c.hoodieLight), gap: 0.012, spread: 0.018 });

  const palm = [loop(length - 0.006, 0.04, 0.044), loop(length + 0.022, 0.058, 0.06), loop(length + 0.052, 0.06, 0.062), loop(length + 0.08, 0.046, 0.048), loop(length + 0.094, 0.022, 0.024)];
  for (let i = 0; i < palm.length - 1; i++) faces.band(c.skin, palm[i], palm[i + 1]);
  faces.poly(c.skin, palm[palm.length - 1]);
  // 앞쪽으로 살짝 솟은 엄지
  tube(faces, [{ at: at(length + 0.012, -0.018, 0.038), r: 0.016 }, { at: at(length + 0.036, -0.026, 0.06), r: 0.02 }, { at: at(length + 0.062, -0.026, 0.067), r: 0.018 }, { at: at(length + 0.076, -0.024, 0.066), r: 0.007 }], [c.skin, c.skin, c.skin]);
  return faces.build(s > 0 ? pivots.armL : pivots.armR);
}

/** 흔들 때만 바꿔 끼우는 오른팔 */
export const makeWavingArm = () => makeArm(-1, true);

function makeLeg(s: number) {
  const faces = new Faces();
  const x0 = s * 0.0705;
  const at = (points: V[]) => points.map(([x, y, z]) => [x + x0, y, z] as const);
  const trouser = (y: number, r: number) => at(plump(10, y, 0.068 * r, -0.08 * r, 0.09 * r, 0.75));
  faces.band(c.jeans, trouser(0.35, 1), trouser(0.21, 0.98)).band(c.jeansLight, trouser(0.21, 0.98), trouser(0.108, 0.97));
  // 한 단 접은 밑단
  faces.band(c.jeansLight, trouser(0.108, 0.97), trouser(0.106, 1.07)).band(c.jeans, trouser(0.106, 1.07), trouser(0.066, 1.08)).poly(c.jeans, trouser(0.066, 1.08));

  // 앞코가 둥근 운동화. 흰 밑창 위로 검은 띠를 두르고 앞코만 희게 남긴다
  const foot = (y: number, r = 1): V[] =>
    at([[0, 0.142], [0.034, 0.134], [0.06, 0.104], [0.0695, 0.055], [0.068, -0.055], [0.048, -0.09], [-0.048, -0.09], [-0.068, -0.055], [-0.0695, 0.055], [-0.06, 0.104], [-0.034, 0.134]].map(([x, z]) => [x * r, y, 0.045 + (z - 0.045) * r] as const));
  const toe = (points: V[]) => [...points.slice(9), ...points.slice(0, 3)];
  const heel = (points: V[]) => points.slice(2, 10);
  faces.poly(c.shoe, foot(0, 0.97)).band(c.shoe, foot(0, 0.97), foot(0.022));
  faces.band(c.shoe, toe(foot(0.022)), toe(foot(0.058, 0.98)), false).band(c.shoeStripe, heel(foot(0.022)), heel(foot(0.058, 0.98)), false);
  faces.band(c.shoe, foot(0.058, 0.98), foot(0.082, 0.84)).band(c.shoe, foot(0.082, 0.84), foot(0.096, 0.6)).poly(c.shoe, foot(0.096, 0.6));
  return faces.build(s > 0 ? pivots.legL : pivots.legR);
}

export type AvatarPart = keyof typeof pivots;

export const makeAvatar = (): Record<AvatarPart, BufferGeometry> => ({
  head: makeHead(),
  torso: makeTorso(),
  armL: makeArm(1),
  armR: makeArm(-1),
  legL: makeLeg(1),
  legR: makeLeg(-1),
});

/** 기본, 활짝 웃음, 놀람, 시큰둥, 눈웃음, 잠 */
export type Mood = 'plain' | 'happy' | 'surprised' | 'bored' | 'smile' | 'asleep';

/** 표정마다 한 장씩 그린다 */
export const makeAvatarTextures = (): Record<Mood, CanvasTexture> => ({
  plain: makeAvatarTexture('plain'),
  happy: makeAvatarTexture('happy'),
  surprised: makeAvatarTexture('surprised'),
  bored: makeAvatarTexture('bored'),
  smile: makeAvatarTexture('smile'),
  asleep: makeAvatarTexture('asleep'),
});

/** 얼굴 좌표의 눈금. 그림 원본을 네 배로 키워 잰 값이라 숫자가 크다 */
const RULER = 1.2 / 1895;

/** 표정 하나와 후드티 앞면을 그린 그림 */
export function makeAvatarTexture(mood: Mood) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS * SHARP;
  canvas.height = ATLAS * SHARP;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(SHARP, SHARP);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    ctx.fillStyle = c.skin;
    ctx.fillRect(0, 0, ATLAS, HOODIE_ROW - 1);
    // 앞머리에 덮이는 이마. 면 이음매로 살색이 비치지 않게 머리색으로 칠한다
    ctx.fillStyle = c.hair;
    const hidden = (FACE_TOP - 0.935) * DOTS;
    ctx.fillRect(0, 0, 128 - 0.13 * DOTS, hidden);
    ctx.fillRect(128 + 0.13 * DOTS, 0, 128, hidden);
    ctx.fillRect(128 - 0.075 * DOTS, 0, 0.15 * DOTS, hidden);
    const scale = RULER * DOTS;
    ctx.save();
    ctx.transform(scale, 0, 0, scale, 128 - 580 * scale, (FACE_TOP / RULER - 1945) * scale);
    ctx.lineCap = 'round';
    drawEye(ctx, mood, 0);
    drawEye(ctx, mood, 434);
    drawMouth(ctx, mood);
    ctx.restore();
    drawHoodie(ctx);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 두 눈 모두 화면 오른쪽을 흘긋 본다. dx는 왼쪽 눈에서 떨어진 거리다 */
function drawEye(ctx: CanvasRenderingContext2D, mood: Mood, dx: number) {
  const right = dx > 0;
  const middle = 357 + dx;
  ctx.fillStyle = c.blush;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(middle + (right ? 20 : -20), 722, 78, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c.eye;

  if (mood === 'happy' || mood === 'smile') {
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(middle - 92, 662);
    ctx.quadraticCurveTo(middle, 566, middle + 92, 662);
    ctx.stroke();
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(middle + (right ? 90 : -90), 658);
    ctx.lineTo(middle + (right ? 104 : -104), 622);
    ctx.stroke();
    return;
  }

  if (mood === 'asleep') {
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(middle - 92, 628);
    ctx.quadraticCurveTo(middle, 712, middle + 92, 628);
    ctx.stroke();
    return;
  }

  const top = mood === 'bored' ? 628 : 552;
  ctx.fillStyle = c.eyeEdge;
  ctx.fillRect(254 + dx, top, 30, 690 - top);
  ctx.fillStyle = c.eyeWhite;
  ctx.fillRect(278 + dx, top, 100, 716 - top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(240 + dx, top, 260, 200);
  ctx.clip();
  ctx.fillStyle = c.eye;
  ctx.beginPath();
  ctx.roundRect(352 + dx, 520, 108, 194, 46);
  ctx.fill();
  ctx.fillStyle = c.pupil;
  ctx.beginPath();
  ctx.ellipse(410 + dx, 620, 24, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 26;
  ctx.lineCap = mood === 'bored' ? 'butt' : 'round';
  ctx.beginPath();
  if (mood === 'bored') {
    ctx.moveTo(middle - 112, top);
    ctx.lineTo(middle + 112, top);
  } else {
    const outer = right ? 1 : -1;
    ctx.moveTo(middle - outer * 92, 556);
    ctx.quadraticCurveTo(middle, 526, middle + outer * 118, 552);
  }
  ctx.stroke();
  ctx.lineCap = 'round';
}

function drawMouth(ctx: CanvasRenderingContext2D, mood: Mood) {
  ctx.strokeStyle = c.mouth;
  ctx.fillStyle = c.lip;
  ctx.lineWidth = 17;
  ctx.beginPath();
  if (mood === 'surprised') {
    ctx.ellipse(580, 812, 30, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 9;
  } else if (mood === 'happy') {
    ctx.moveTo(506, 784);
    ctx.quadraticCurveTo(580, 800, 654, 784);
    ctx.quadraticCurveTo(580, 862, 506, 784);
    ctx.fill();
    ctx.lineWidth = 8;
  } else if (mood === 'smile') {
    ctx.moveTo(512, 778);
    ctx.quadraticCurveTo(584, 822, 652, 772);
  } else {
    const half = mood === 'bored' ? 52 : 68;
    ctx.moveTo(578 - half, 791);
    ctx.lineTo(578 + half, 789);
  }
  ctx.stroke();
}

/** 끈 두 줄과 앞주머니 */
function drawHoodie(ctx: CanvasRenderingContext2D) {
  const quad = (color: string, points: [number, number][]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(...([64 + x * 240, HOODIE_ROW + (HOODIE_TOP - y) * 224] as const));
    ctx.fill();
  };
  ctx.fillStyle = c.hoodie;
  ctx.fillRect(0, HOODIE_ROW - 1, 232, ATLAS - HOODIE_ROW + 1);
  quad(c.hoodieLight, [[-0.076, 0.458], [0.076, 0.458], [0.115, 0.37], [-0.115, 0.37]]);
  quad(c.cord, [[-0.048, 0.605], [-0.029, 0.605], [-0.034, 0.485], [-0.053, 0.485]]);
  quad(c.cord, [[0.029, 0.605], [0.048, 0.605], [0.056, 0.485], [0.037, 0.485]]);
}
