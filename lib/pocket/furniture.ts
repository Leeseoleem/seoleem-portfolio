import { Carver, frontRing, slabRing } from './carver';
import type { V } from './faces';
import { ROOM_D, ROOM_W } from './layout';
import { pocketPalette } from './palette';

// 방 안의 물건. 물건마다 도형 하나로 합쳐 만든다. 원점은 물건이 놓인 바닥이고 앞은 +z다.
// 화면이나 종이처럼 그림이 붙는 면은 여기서 만들지 않고 자리만 비워 둔다.

const f = pocketPalette.furniture;
const r = pocketPalette.room;

/** 동그란 손잡이. 앞으로 튀어나온다 */
const knob = (k: Carver, at: V, size: number) =>
  k.turned(f.brass, at, [[size * 0.5, size * 1.1], [size, size * 0.75], [size, size * 0.4], [size * 0.5, 0]], { sides: 8, turn: [Math.PI / 2, 0, 0] });

/** 앞판이 살짝 도드라진 서랍 */
const drawer = (k: Carver, color: string, [x, y, z]: V, w: number, h: number) => {
  const cut = Math.min(w, h) * 0.12;
  k.loft(color, [frontRing(w / 2 - 0.02, h / 2 - 0.02, cut, z + 0.025, x, y), frontRing(w / 2, h / 2, cut, z + 0.008, x, y), frontRing(w / 2, h / 2, cut, z - 0.03, x, y)], { bottom: false });
};

export function makeDesk() {
  const k = new Carver();
  // 상판. 아래 단을 어둡게 둘러 두 겹으로 보이게 한다
  k.block(f.wood, [0, 0.785, 0], [2.16, 0.08, 1.04], { bevel: 0.028 });
  k.block(f.woodDark, [0, 0.715, 0], [2.02, 0.07, 0.92], { bevel: 0.015 });
  // 왼쪽은 아래로 좁아지는 다리 둘, 오른쪽은 서랍장
  for (const z of [0.36, -0.36]) k.block([f.wood, f.wood, f.woodDark], [-0.92, 0.35, z], [0.15, 0.7, 0.15], { bevel: 0.03, foot: 0.68 });
  k.block(f.woodDark, [-0.92, 0.2, 0], [0.06, 0.07, 0.66], { bevel: 0.015 });
  k.block(f.woodDark, [-0.2, 0.52, -0.38], [1.4, 0.34, 0.05], { bevel: 0.012 });
  k.block(f.wood, [0.71, 0.4, 0], [0.56, 0.62, 0.86], { bevel: 0.03 });
  for (const [x, z] of [[0.5, 0.34], [0.92, 0.34], [0.5, -0.34], [0.92, -0.34]]) k.block(f.woodDark, [x, 0.05, z], [0.11, 0.1, 0.11], { foot: 0.75 });
  for (const [y, h] of [[0.6, 0.15], [0.43, 0.15], [0.23, 0.2]]) {
    drawer(k, f.woodLight, [0.71, y, 0.43], 0.46, h);
    knob(k, [0.71, y, 0.45], 0.028);
  }
  addMonitor(k);
  addDeskThings(k);
  return k.build();
}

/** 브라운관 모니터. 화면은 테두리 안쪽으로 들어가 있다 */
function addMonitor(k: Carver) {
  const x = -0.15;
  k.turned([f.crt, f.crt, f.crtDark], [x, 0.825, -0.06], [[0.16, 0.09], [0.2, 0.06], [0.3, 0.03], [0.3, 0]], { sides: 12 });
  k.loft([f.crtDark, f.crt, f.crt, f.crt, f.crt, f.crtShade, f.crtShade], [
    frontRing(0.405, 0.305, 0.045, 0.13, x, 1.39),
    frontRing(0.42, 0.32, 0.05, 0.17, x, 1.39),
    frontRing(0.5, 0.42, 0.06, 0.2, x, 1.345),
    frontRing(0.54, 0.46, 0.08, 0.15, x, 1.345),
    frontRing(0.54, 0.46, 0.08, -0.1, x, 1.345),
    frontRing(0.46, 0.38, 0.07, -0.15, x, 1.345),
    frontRing(0.44, 0.35, 0.07, -0.3, x, 1.335),
    frontRing(0.27, 0.22, 0.05, -0.54, x, 1.3),
  ], { top: false });
  // 뒤통수의 바람구멍과 아래쪽 단추
  for (let i = 0; i < 5; i++) k.block(f.crtDark, [x, 1.725, -0.17 - i * 0.03], [0.5, 0.012, 0.014], { bevel: 0.003 });
  for (const dx of [0.06, 0.14, 0.22]) k.turned(f.crtDark, [x + dx, 0.982, 0.195], [[0.016, 0.018], [0.022, 0.008], [0.022, 0]], { sides: 8, turn: [Math.PI / 2, 0, 0] });
  k.block(f.crtDark, [x - 0.3, 0.982, 0.195], [0.16, 0.03, 0.012], { bevel: 0.004 });
  // 테두리에 붙인 쪽지
  k.block(f.note, [x - 0.47, 1.66, 0.198], [0.12, 0.12, 0.008], { bevel: 0.002, turn: [0.1, 0, 0.09] });
}

function addDeskThings(k: Carver) {
  // 자판. 뒤가 조금 높고 글쇠가 하나씩 솟아 있다
  k.place({ at: [-0.2, 0.845, 0.34], turn: [0.09, 0, 0] }, () => {
    k.block([f.crt, f.crt, f.crtDark], [0, 0, 0], [0.76, 0.045, 0.27], { bevel: 0.014 });
    for (let row = 0; row < 4; row++) {
      const z = -0.085 + row * 0.055;
      if (row === 3) {
        k.block(f.key, [-0.09, 0.028, z], [0.26, 0.022, 0.042], { bevel: 0.007 });
        for (const x of [-0.31, -0.26, 0.08, 0.13]) k.block(f.crtDark, [x, 0.028, z], [0.042, 0.022, 0.042], { bevel: 0.007 });
      } else {
        for (let i = 0; i < 10; i++) k.block(i === 9 ? f.crtDark : f.key, [-0.315 + i * 0.05, 0.028, z], [0.042, 0.022, 0.042], { bevel: 0.007 });
      }
      for (let i = 0; i < 3; i++) k.block(row === 0 && i === 2 ? f.bookA : f.key, [0.23 + i * 0.05, 0.028, z], [0.042, 0.022, 0.042], { bevel: 0.007 });
    }
  });
  // 깔개 위의 마우스
  k.block(f.chair, [0.36, 0.832, 0.33], [0.28, 0.014, 0.3], { bevel: 0.005 });
  k.puff([f.crt, f.crt, f.crt, f.crtShade], [0.36, 0.862, 0.33], [0.105, 0.055, 0.16], { sides: 12 });
  k.block(f.crtDark, [0.36, 0.888, 0.285], [0.014, 0.012, 0.035], { bevel: 0.004 });
  // 김이 식은 머그. 안쪽에 커피가 보인다
  k.turned([f.coffee, f.mug, f.mug, f.mug, f.mugDark], [-0.82, 0.825, 0.26], [[0.062, 0.15], [0.066, 0.175], [0.08, 0.175], [0.083, 0.16], [0.08, 0.05], [0.066, 0]], { sides: 12 });
  for (const [a, b] of [[[0.075, 0.14], [0.13, 0.13]], [[0.13, 0.135], [0.13, 0.065]], [[0.13, 0.07], [0.072, 0.05]]] as const) {
    k.beam(f.mug, [-0.82 - a[0], 0.825 + a[1], 0.26], [-0.82 - b[0], 0.825 + b[1], 0.26], 0.015);
  }
  // 본체. 드라이브 두 칸과 전원 단추, 바람구멍
  const x = 0.72;
  k.block([f.crt, f.crt, f.crtShade], [x, 1.13, -0.08], [0.34, 0.61, 0.62], { bevel: 0.03 });
  drawer(k, f.crtShade, [x, 1.34, 0.235], 0.26, 0.075);
  drawer(k, f.crtShade, [x, 1.245, 0.235], 0.26, 0.075);
  k.block(f.crtDark, [x, 1.34, 0.262], [0.19, 0.01, 0.006], { bevel: 0.002 });
  k.block(f.crtDark, [x + 0.08, 1.228, 0.262], [0.05, 0.018, 0.008], { bevel: 0.003 });
  k.turned([f.crtDark, f.crtShade], [x, 1.09, 0.228], [[0.026, 0.02], [0.034, 0.012], [0.04, 0]], { sides: 10, turn: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) k.block(f.crtDark, [x, 0.99 - i * 0.034, 0.23], [0.2, 0.012, 0.01], { bevel: 0.003 });
}

/** 바퀴 달린 의자. 등받이가 +z 쪽이다 */
export function makeChair() {
  const k = new Carver();
  k.puff([f.chair, f.chair, f.chair, f.chairDark], [0, 0.45, 0], [0.56, 0.15, 0.54]);
  k.block(f.metalDark, [0, 0.365, 0], [0.32, 0.04, 0.32], { bevel: 0.012 });
  k.puff([f.chair, f.chair, f.chair, f.chairDark], [0, 0.88, 0.26], [0.5, 0.13, 0.46], { turn: [-1.42, 0, 0] });
  k.beam(f.metalDark, [0, 0.36, 0.14], [0, 0.42, 0.33], 0.026);
  k.beam(f.metalDark, [0, 0.41, 0.33], [0, 0.82, 0.32], 0.026);
  k.turned(f.metalDark, [0, 0.1, 0], [[0.026, 0.26], [0.026, 0.13], [0.045, 0.12], [0.045, 0]], { sides: 8 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const [x, z] = [Math.sin(a) * 0.27, Math.cos(a) * 0.27];
    k.beam(f.metal, [0, 0.12, 0], [x, 0.085, z], 0.032, 0.022);
    k.turned(f.ink, [x - 0.02 * Math.cos(a), 0.04, z + 0.02 * Math.sin(a)], [[0.026, 0.045], [0.04, 0.035], [0.04, 0.01], [0.026, 0]], { sides: 8, turn: [0, a, -Math.PI / 2] });
  }
  return k.build();
}

export function makeEaselStand() {
  const k = new Carver();
  for (const s of [1, -1]) k.beam([f.woodLight, f.woodLight, f.wood], [s * 0.44, 0, 0.2], [s * 0.2, 1.72, -0.04], 0.05, 0.04);
  k.beam([f.wood, f.wood, f.woodDark], [0, 0, -0.44], [0, 1.66, -0.06], 0.045, 0.038);
  k.block(f.wood, [0, 0.36, 0.13], [0.72, 0.06, 0.045], { bevel: 0.014 });
  k.block(f.woodLight, [0, 1.76, -0.03], [0.22, 0.12, 0.09], { bevel: 0.025 });
  // 받침과 그 위의 색연필
  k.block([f.woodLight, f.woodLight, f.wood], [0, 0.62, 0.19], [0.98, 0.06, 0.18], { bevel: 0.018 });
  k.block(f.woodLight, [0, 0.665, 0.27], [0.98, 0.04, 0.025], { bevel: 0.008 });
  [[f.bookA, -0.34], [f.bookB, -0.1], [f.bookC, 0.16]].forEach(([color, x]) => {
    const at = Number(x);
    k.turned([f.ink, f.paper, String(color)], [at, 0.668, 0.225], [[0.004, 0.2], [0.008, 0.188], [0.018, 0.16], [0.018, 0]], { sides: 6, turn: [0, 0, -Math.PI / 2] });
  });
  // 그림판. 종이가 붙을 앞면은 테두리보다 조금 들어가 있다
  k.place({ at: [0, 1.2, 0.1], turn: [-0.12, 0, 0] }, () => {
    k.loft([f.wood, f.woodLight, f.woodLight, f.wood], [frontRing(0.42, 0.51, 0.02, 0.018), frontRing(0.425, 0.515, 0.02, 0.05), frontRing(0.47, 0.56, 0.035, 0.05), frontRing(0.485, 0.575, 0.04, 0.03), frontRing(0.485, 0.575, 0.04, -0.03)]);
  });
  return k.build();
}

export function makeCabinet() {
  const k = new Carver();
  k.block(f.metalDark, [0, 0.05, 0], [0.86, 0.1, 0.6], { bevel: 0.02 });
  k.block(f.metal, [0, 0.58, 0], [0.98, 1, 0.72], { bevel: 0.035 });
  k.block(f.metalLight, [0, 1.09, 0], [1.02, 0.06, 0.76], { bevel: 0.02 });
  for (const y of [0.25, 0.56, 0.87]) {
    k.block(f.metalDark, [0, y, 0.352], [0.88, 0.292, 0.02], { bevel: 0.006 });
    drawer(k, f.metalLight, [0, y, 0.375], 0.84, 0.26);
    // 이름표와 손잡이
    k.block(f.brass, [0, y + 0.055, 0.405], [0.26, 0.085, 0.014], { bevel: 0.006 });
    k.block(f.paper, [0, y + 0.055, 0.413], [0.21, 0.052, 0.008], { bevel: 0.002 });
    for (const s of [1, -1]) k.block(f.metalDark, [s * 0.12, y - 0.045, 0.42], [0.03, 0.03, 0.05], { bevel: 0.006 });
    k.block(f.metalDark, [0, y - 0.045, 0.447], [0.3, 0.038, 0.03], { bevel: 0.012 });
  }
  // 옆에 포개 둔 서류철
  k.block(f.bookC, [-0.33, 1.14, 0.02], [0.26, 0.045, 0.4], { bevel: 0.01, turn: [0, 0.12, 0] });
  k.block(f.paper, [-0.33, 1.175, 0.02], [0.23, 0.03, 0.36], { bevel: 0.006, turn: [0, 0.12, 0] });
  k.block(f.bookB, [-0.33, 1.205, 0.02], [0.26, 0.035, 0.4], { bevel: 0.01, turn: [0, -0.06, 0] });
  // 이력서를 끼운 판과 받침. 종이가 붙을 자리는 비워 둔다
  k.block(f.woodDark, [0.1, 1.145, 0.12], [0.56, 0.055, 0.16], { bevel: 0.018 });
  k.place({ at: [0.1, 1.5, 0.06], turn: [-0.2, 0, 0] }, () => {
    k.block([f.wood, f.wood, f.woodDark], [0, 0, -0.02], [0.6, 0.76, 0.045], { bevel: 0.02 });
    k.block(f.metalLight, [0, 0.35, 0.02], [0.24, 0.07, 0.04], { bevel: 0.014 });
    k.block(f.brass, [0, 0.39, 0.02], [0.1, 0.045, 0.03], { bevel: 0.01 });
  });
  return k.build();
}

export function makeNightstand() {
  const k = new Carver();
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.block(f.woodDark, [x * 0.29, 0.09, z * 0.26], [0.1, 0.18, 0.1], { bevel: 0.02, foot: 0.65 });
  k.block([f.wood, f.wood, f.woodDark], [0, 0.34, 0], [0.74, 0.4, 0.66], { bevel: 0.03 });
  k.block(f.woodLight, [0, 0.57, 0], [0.82, 0.07, 0.74], { bevel: 0.026 });
  drawer(k, f.woodLight, [0, 0.35, 0.335], 0.58, 0.25);
  knob(k, [0, 0.35, 0.36], 0.036);
  // 핸드폰 거치대
  k.block([f.metal, f.metal, f.metalDark], [0, 0.64, 0.06], [0.42, 0.075, 0.32], { bevel: 0.025 });
  k.block(f.metalDark, [0, 0.8, -0.05], [0.16, 0.34, 0.05], { bevel: 0.018, turn: [-0.2, 0, 0] });
  // 핸드폰. 화면은 테두리 안쪽에 붙는다
  k.place({ at: [0, 1.0, 0.03], turn: [-0.2, 0, 0] }, () => {
    k.loft([f.phone, f.phoneEdge, f.phoneEdge, f.phone], [frontRing(0.155, 0.31, 0.04, 0.034), frontRing(0.175, 0.33, 0.05, 0.036), frontRing(0.195, 0.35, 0.06, 0.02), frontRing(0.195, 0.35, 0.06, -0.02), frontRing(0.18, 0.335, 0.055, -0.035)]);
    k.block(f.phoneEdge, [0.198, 0.1, 0], [0.014, 0.1, 0.022], { bevel: 0.004 });
  });
  return k.build();
}

/** 가운데가 솟은 널판의 윤곽 */
const arch = (w: number, low: number, high: number): [number, number][] => {
  const top = Array.from({ length: 9 }, (_, i): [number, number] => {
    const t = 1 - i / 4;
    return [t * w, low + (high - low) * (1 - Math.abs(t) ** 2.4)];
  });
  return [[-w, 0], [w, 0], ...top];
};

export function makeBed() {
  const k = new Carver();
  // 머리판과 발판. 기둥 끝에 둥근 장식이 달렸다
  k.plate(f.wood, [0, 0.12, -1.34], arch(0.72, 0.78, 0.98), 0.09, 0.028);
  k.plate(f.woodLight, [0, 0.56, -1.29], arch(0.56, 0.24, 0.4), 0.04, 0.016);
  k.plate(f.wood, [0, 0.1, 1.33], arch(0.72, 0.36, 0.44), 0.08, 0.026);
  for (const s of [1, -1]) {
    for (const [z, top] of [[-1.34, 0.98], [1.33, 0.54]]) {
      k.block([f.woodDark, f.woodDark, f.woodDark], [s * 0.74, top / 2, z], [0.13, top, 0.13], { bevel: 0.026, foot: 0.85 });
      k.turned(f.wood, [s * 0.74, top - 0.01, z], [[0.03, 0.12], [0.062, 0.09], [0.07, 0.055], [0.045, 0.015], [0.05, 0]], { sides: 10 });
    }
    k.block([f.wood, f.wood, f.woodDark], [s * 0.72, 0.23, 0], [0.08, 0.2, 2.6], { bevel: 0.022 });
  }
  k.block([f.pillow, f.pillow, f.pillowDark], [0, 0.39, -0.01], [1.42, 0.27, 2.52], { bevel: 0.05 });
  // 누빈 이불. 칸마다 볼록하고 옆으로 흘러내린다
  const start = -0.36;
  const step = 0.272;
  for (let i = 0; i < 6; i++) {
    const z = start + step * (i + 0.5);
    const d = step / 2;
    k.loft([f.sheet, f.sheet, f.sheet, f.sheetDark, f.sheetDark], [
      slabRing(0.66, d - 0.035, 0.012, 0.585, 0, z),
      slabRing(0.72, d - 0.012, 0.012, 0.565, 0, z),
      slabRing(0.775, d, 0.012, 0.5, 0, z),
      slabRing(0.785, d, 0.012, 0.33, 0, z),
      slabRing(0.775, d - 0.012, 0.012, 0.27, 0, z),
    ]);
  }
  // 접어 내린 깃
  k.loft([f.pillow, f.pillow, f.pillow, f.pillowDark], [
    slabRing(0.67, 0.09, 0.02, 0.605, 0, -0.42),
    slabRing(0.735, 0.13, 0.025, 0.58, 0, -0.42),
    slabRing(0.79, 0.14, 0.025, 0.5, 0, -0.42),
    slabRing(0.79, 0.13, 0.025, 0.32, 0, -0.42),
  ]);
  k.puff([f.pillow, f.pillow, f.pillow, f.pillowDark], [0, 0.6, -0.95], [1.06, 0.2, 0.52], { turn: [0.1, 0.05, 0] });
  return k.build();
}

export function makePlant() {
  const k = new Carver();
  k.turned([f.soil, f.pot, f.pot, f.pot, f.potDark, f.pot, f.potDark], [0, 0, 0], [[0.23, 0.4], [0.235, 0.44], [0.285, 0.44], [0.295, 0.41], [0.285, 0.34], [0.25, 0.33], [0.19, 0.04], [0.17, 0]], { sides: 12 });
  // 잎. 가운데 줄기를 따라 접힌 두 쪽이고, 마디를 따라 바깥으로 휜다
  const leaf = (turn: number, lean: number, length: number, width: number, color: string, shade: string) => {
    const spine = [0, 0.3, 0.62, 0.86, 1].map((t): V => [0, 0.4 + Math.cos(lean * t) * length * t, 0.04 + Math.sin(lean * (0.35 + t * 0.75)) * length * t]);
    const widths = [0.014, 0.75 * width, width, 0.55 * width, 0];
    k.place({ turn: [0, turn, 0] }, () => {
      for (const s of [1, -1]) {
        for (let i = 0; i < 4; i++) {
          const edge = (n: number): V => [s * widths[n], spine[n][1] + widths[n] * 0.35, spine[n][2]];
          const front = s > 0 ? [spine[i], edge(i), edge(i + 1), spine[i + 1]] : [edge(i), spine[i], spine[i + 1], edge(i + 1)];
          // 앞뒤 어느 쪽에서도 보이게 두 번 그린다
          k.face(s > 0 ? color : shade, front);
          k.face(shade, [...front].reverse());
        }
      }
    });
  };
  for (let i = 0; i < 6; i++) leaf(i * 1.047, 0.95, 0.62, 0.13, f.leaf, f.leafDark);
  for (let i = 0; i < 4; i++) leaf(0.5 + i * 1.571, 0.45, 0.82, 0.12, f.leafLight, f.leaf);
  leaf(0.2, 0.1, 0.92, 0.1, f.leafLight, f.leaf);
  return k.build();
}

/** 스탠드의 몸통. 갓은 스스로 빛나므로 따로 만든다 */
export function makeLampStand() {
  const k = new Carver();
  k.turned([f.woodDark, f.wood, f.woodDark], [0, 0, 0], [[0.05, 0.1], [0.12, 0.075], [0.2, 0.05], [0.21, 0]], { sides: 12 });
  k.turned([f.woodDark, f.brass, f.woodDark, f.woodDark, f.brass, f.woodDark], [0, 0.08, 0], [[0.026, 1.5], [0.026, 1.36], [0.045, 1.33], [0.026, 1.3], [0.032, 0.16], [0.055, 0.12], [0.034, 0]], { sides: 8 });
  k.beam(f.brass, [0.13, 1.28, 0.1], [0.13, 1.5, 0.1], 0.006);
  k.turned(f.brass, [0.13, 1.23, 0.1], [[0.01, 0.06], [0.024, 0.04], [0.024, 0.02], [0.01, 0]], { sides: 8 });
  return k.build();
}

export function makeLampShade() {
  const k = new Carver();
  k.turned([f.lampTrim, f.lamp, f.lamp, f.lampTrim], [0, 1.44, 0], [[0.165, 0.42], [0.175, 0.39], [0.25, 0.18], [0.32, 0.03], [0.325, 0]], { sides: 12 });
  return k.build();
}

/** 벽에 두른 판과 걸레받이, 창틀, 커튼, 선반. 원점은 방 가운데의 바닥이다 */
export function makeFittings() {
  const k = new Carver();
  const halfW = ROOM_W / 2;
  const halfD = ROOM_D / 2;
  // 벽 아래쪽에 세워 붙인 널. 사이마다 홈이 생긴다
  const boards = (length: number, count: number) => {
    const w = length / count;
    for (let i = 0; i < count; i++) {
      const x = -length / 2 + w * (i + 0.5);
      k.loft(i % 2 ? r.wallPanel : r.wallPanelLight, [frontRing(w / 2 - 0.02, 0.36, 0.004, 0.035, x, 0.52), frontRing(w / 2, 0.38, 0.004, 0.012, x, 0.52), frontRing(w / 2, 0.38, 0.004, 0, x, 0.52)], { bottom: false });
    }
    k.block(r.wallTrim, [0, 0.93, 0.035], [length, 0.07, 0.09], { bevel: 0.022 });
    k.block(r.wallTrimDark, [0, 0.88, 0.02], [length, 0.04, 0.05], { bevel: 0.012 });
    k.block([r.wallTrim, r.wallTrim, r.wallTrimDark], [0, 0.085, 0.03], [length, 0.17, 0.07], { bevel: 0.022 });
  };
  k.place({ at: [0, 0, -halfD] }, () => boards(ROOM_W, 20));
  k.place({ at: [-halfW, 0, 0], turn: [0, Math.PI / 2, 0] }, () => boards(ROOM_D, 15));
  // 벽의 두께와 방의 받침
  k.block(r.wallTrim, [-0.02, 3.05, -halfD - 0.065], [ROOM_W + 0.28, 0.12, 0.21], { bevel: 0.03 });
  k.block(r.wallTrim, [-halfW - 0.065, 3.05, 0.06], [0.21, 0.12, ROOM_D + 0.12], { bevel: 0.03 });
  // 잘라 낸 벽 끝을 막는 기둥. 벽이 종잇장처럼 보이지 않게 한다
  for (const [x, z, w, d] of [[halfW + 0.045, -halfD - 0.055, 0.11, 0.23], [-halfW - 0.055, halfD + 0.045, 0.23, 0.11]]) {
    k.block(r.wallTrim, [x, 1.5, z], [w, 3, d], { bevel: 0.022 });
    k.block([r.wallTrim, r.wallTrim, r.wallTrimDark], [x, 0.1, z], [w + 0.03, 0.2, d + 0.03], { bevel: 0.022 });
  }
  k.block([r.baseLight, r.base, r.base], [0, -0.18, 0], [ROOM_W + 0.34, 0.34, ROOM_D + 0.34], { bevel: 0.05 });

  k.place({ at: [-halfW, 1.75, 1.2], turn: [0, Math.PI / 2, 0] }, () => addWindow(k));
  addShelf(k, -halfD);
  // 포스터 액자
  k.place({ at: [2.05, 2.05, -halfD + 0.03], turn: [0, 0, 0.02] }, () => {
    k.loft([f.woodDark, f.wood, f.wood, f.woodDark], [frontRing(0.34, 0.45, 0.01, 0), frontRing(0.345, 0.455, 0.01, 0.03), frontRing(0.385, 0.495, 0.025, 0.035), frontRing(0.4, 0.51, 0.03, 0.015), frontRing(0.4, 0.51, 0.03, -0.03)], { top: false, bottom: false });
  });
  return k.build();
}

/** 창틀과 커튼. 유리 자리는 비워 둔다 */
function addWindow(k: Carver) {
  k.loft([r.wallTrimDark, r.wallTrim, r.wallTrim, r.wallTrim], [frontRing(0.63, 0.5, 0.01, 0.02), frontRing(0.64, 0.51, 0.015, 0.07), frontRing(0.74, 0.61, 0.03, 0.08), frontRing(0.76, 0.63, 0.035, 0.05), frontRing(0.76, 0.63, 0.035, 0)], { top: false, bottom: false });
  k.block(r.wallTrim, [0, 0, 0.05], [0.06, 1.02, 0.05], { bevel: 0.015 });
  k.block(r.wallTrim, [0, 0.08, 0.045], [1.28, 0.05, 0.04], { bevel: 0.012 });
  k.block([r.wallTrim, r.wallTrim, r.wallTrimDark], [0, -0.66, 0.1], [1.66, 0.08, 0.2], { bevel: 0.026 });
  // 봉과 주름 잡힌 커튼. 가운데를 끈으로 묶어 허리가 잘록하다
  k.beam(f.woodDark, [-1.1, 0.8, 0.16], [1.1, 0.8, 0.16], 0.026, 0.026, 8);
  for (const s of [1, -1]) {
    k.turned(f.brass, [s * 1.1, 0.8, 0.16], [[0.02, 0.05], [0.05, 0.02], [0.05, -0.02], [0.02, -0.05]], { sides: 8, turn: [0, 0, Math.PI / 2] });
    const levels = [[0.82, 0.24, 0.84], [0.45, 0.23, 0.86], [-0.02, 0.15, 0.95], [-0.16, 0.1, 0.99], [-0.32, 0.15, 0.96], [-0.78, 0.2, 0.93]] as const;
    // 주름 네 개를 물결로 굽힌다. 묶은 허리에서는 주름이 얕아진다
    const folds = 24;
    for (let i = 0; i < folds; i++) {
      const point = ([y, w, x]: (typeof levels)[number], n: number): V => [s * x - w + (n / folds) * w * 2, y, 0.158 - Math.cos((n / folds) * Math.PI * 8) * (0.012 + w * 0.09)];
      for (let l = 0; l < levels.length - 1; l++) {
        k.face(Math.cos(((i + 0.5) / folds) * Math.PI * 8) > 0.5 ? r.curtainDark : r.curtain, [point(levels[l], i), point(levels[l + 1], i), point(levels[l + 1], i + 1), point(levels[l], i + 1)]);
      }
    }
    k.block(f.brass, [s * 0.99, -0.16, 0.16], [0.23, 0.055, 0.1], { bevel: 0.016 });
  }
}

/** 벽 선반과 그 위의 책, 작은 화분, 탁상시계 */
function addShelf(k: Carver, wall: number) {
  const z = wall + 0.17;
  k.block([f.wood, f.wood, f.woodDark], [-2.75, 1.95, z], [1.7, 0.075, 0.34], { bevel: 0.022 });
  for (const x of [-3.35, -2.15]) {
    k.plate(f.woodDark, [x, 1.92, wall + 0.02], [[0, -0.24], [0.06, -0.2], [0.2, -0.06], [0.24, 0], [0, 0]], 0.05, 0.012, [0, -Math.PI / 2, 0]);
  }
  const books: [string, number, number, number][] = [[f.bookA, 0.12, 0.4, 0], [f.bookB, 0.09, 0.34, 0], [f.bookC, 0.13, 0.43, 0], [f.bookD, 0.1, 0.37, 0], [f.bookA, 0.08, 0.31, 0], [f.bookC, 0.11, 0.38, 0.2]];
  let x = -3.5;
  for (const [color, w, h, lean] of books) {
    const middle = x + w / 2 + (lean ? 0.05 : 0);
    k.place({ at: [middle, 1.988, z], turn: [0, 0, lean] }, () => {
      k.block(color, [0, h / 2, 0], [w, h, 0.25], { bevel: 0.018 });
      k.block(f.paper, [0, h - 0.004, -0.01], [w - 0.035, 0.016, 0.22], { bevel: 0.003 });
      // 책등의 띠
      for (const y of [h * 0.2, h * 0.78]) k.block(f.paper, [0, y, 0.12], [w - 0.03, 0.022, 0.016], { bevel: 0.004 });
    });
    x += w + 0.006;
  }
  // 탁상시계
  k.turned([f.paper, f.bookA, f.bookA, f.mugDark], [-2.55, 2.11, z - 0.03], [[0.09, 0.1], [0.095, 0.11], [0.12, 0.1], [0.12, 0.02], [0.09, 0]], { sides: 12, turn: [Math.PI / 2, 0, 0] });
  k.block(f.ink, [-2.55, 2.135, z + 0.073], [0.013, 0.06, 0.006], { bevel: 0.002 });
  k.block(f.ink, [-2.532, 2.11, z + 0.073], [0.045, 0.013, 0.006], { bevel: 0.002 });
  for (const s of [1, -1]) {
    k.puff(f.brass, [-2.55 + s * 0.065, 2.235, z + 0.02], [0.07, 0.05, 0.06], { sides: 8, turn: [0, 0, -s * 0.5] });
    k.beam(f.brass, [-2.55 + s * 0.08, 1.988, z + 0.02], [-2.55 + s * 0.055, 2.04, z + 0.02], 0.014);
  }
  // 다육이
  k.turned([f.soil, f.paper, f.paper, f.pillowDark], [-2.2, 1.988, z], [[0.065, 0.11], [0.07, 0.125], [0.085, 0.125], [0.085, 0.1], [0.06, 0]], { sides: 10 });
  for (let i = 0; i < 7; i++) {
    const a = i * 1.047;
    const out = i === 6 ? 0 : 0.085;
    k.beam([f.leafLight, f.leaf, f.leafDark], [-2.2, 2.1, z], [-2.2 + Math.sin(a) * out, 2.22 + (i === 6 ? 0.05 : 0), z + Math.cos(a) * out], 0.034, 0.014);
  }
}

/** 모서리를 접은 러그. 양 끝에 술이 달렸다. 발이 잠기지 않게 아주 얇다 */
export function makeRug() {
  const k = new Carver();
  const layer = (color: string, w: number, d: number, y: number, low: number) => k.loft(color, [slabRing(w - 0.02, d - 0.02, 0.2, y), slabRing(w, d, 0.21, low)], { bottom: false });
  layer(r.rug, 1.42, 1.02, 0.008, 0);
  layer(r.rugTrim, 1.24, 0.84, 0.011, 0.008);
  layer(r.rug, 1.18, 0.78, 0.014, 0.011);
  layer(r.rugInner, 1.08, 0.68, 0.017, 0.014);
  layer(r.rugInnerDark, 0.6, 0.34, 0.02, 0.017);
  layer(r.rugInner, 0.54, 0.28, 0.022, 0.02);
  for (const s of [1, -1]) {
    for (let i = 0; i < 13; i++) k.block(r.rugTrim, [s * 1.46, 0.006, -0.78 + i * 0.13], [0.13, 0.012, 0.05], { bevel: 0.007 });
  }
  return k.build();
}
