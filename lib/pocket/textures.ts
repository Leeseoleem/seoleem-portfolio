import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { pocketPalette, pocketTexture as c } from './palette';

const p = pocketPalette.room;

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** 작은 모눈에 그린 그림을 이만큼 키워 굽는다. 가까이서 봐도 칸의 가장자리가 또렷하다 */
const DETAIL = 8;

/** w×h 모눈에 그린 그림. 번지게 그릴 것(그늘, 햇빛)은 detail을 1로 준다 */
function make(w: number, h: number, draw: Draw, { repeat, detail = DETAIL }: { repeat?: [number, number]; detail?: number } = {}): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w * detail;
  canvas.height = h * detail;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(detail, detail);
    draw(ctx, w, h);
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  if (repeat) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

const rect = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const oval = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** 널마다 농담이 조금씩 다른 마루. 나뭇결과 못 자국을 옅게 얹는다 */
export const makeFloor = () =>
  make(64, 32, (ctx) => {
    for (let row = 0; row < 4; row++) {
      const start = (row * 13 + 5) % 32;
      for (let i = -1; i < 2; i++) {
        const x = start + i * 32;
        const tone = (row * 3 + ((i + 2) % 2) * 2 + (row >> 1)) % 4;
        rect(ctx, c.floor.planks[tone], x, row * 8, 32, 8);
        ctx.strokeStyle = c.floor.grain;
        ctx.lineWidth = 0.18;
        for (const [from, to, y] of [[3, 15, 2.2], [11, 27, 4.1], [5, 19, 6.1]]) {
          ctx.beginPath();
          ctx.moveTo(x + from + tone, row * 8 + y);
          ctx.quadraticCurveTo(x + (from + to) / 2, row * 8 + y + (tone % 2 ? 0.7 : -0.7), x + to, row * 8 + y);
          ctx.stroke();
        }
        rect(ctx, c.floor.seam, x, row * 8, 0.45, 8);
        ctx.fillStyle = c.floor.seam;
        for (const dx of [1.6, 31]) for (const y of [2, 6.2]) oval(ctx, x + dx, row * 8 + y, 0.22, 0.22);
      }
      rect(ctx, c.floor.seam, 0, row * 8, 64, 0.45);
    }
  }, { repeat: [2, 3], detail: 20 });

/** 가운데가 진하고 가장자리로 사라지는 그늘. 가구에는 네모, 발밑에는 둥근 것을 쓴다 */
export const makeShade = (rounded = false) =>
  make(64, 64, (ctx) => {
    ctx.filter = 'blur(6px)';
    if (rounded) {
      ctx.fillStyle = pocketPalette.shadow;
      oval(ctx, 32, 32, 19, 19);
    } else {
      rect(ctx, pocketPalette.shadow, 12, 12, 40, 40);
    }
  }, { detail: 1 });

/** 잘 때 떠오르는 물방울. 테두리 선 없이 가장자리로 갈수록 물빛이 고이고, 가운데는 거의 비친다 */
export const makeSleepBubble = () =>
  make(16, 16, (ctx) => {
    const { body, rim } = pocketPalette.bubble;
    const film = ctx.createRadialGradient(7.2, 6.8, 1.5, 8, 8, 7);
    for (const [stop, alpha] of [[0, '14'], [0.6, '30'], [0.9, '58'], [1, '3c']] as const) film.addColorStop(stop, body + alpha);
    ctx.fillStyle = film;
    oval(ctx, 8, 8, 7, 7);
    // 왼쪽 위에 맺힌 빛과 오른쪽 아래로 비쳐 나온 빛
    ctx.fillStyle = rim;
    ctx.globalAlpha = 0.9;
    ctx.save();
    ctx.translate(5.4, 5.1);
    ctx.rotate(-0.75);
    oval(ctx, 0, 0, 1.7, 0.95);
    ctx.restore();
    ctx.globalAlpha = 0.4;
    ctx.save();
    ctx.translate(10.7, 11.1);
    ctx.rotate(-0.78);
    oval(ctx, 0, 0, 2.1, 0.7);
    ctx.restore();
  });

/** 물방울이 톡 터지며 튀는 자국 */
export const makeBubblePop = () =>
  make(16, 16, (ctx) => {
    ctx.strokeStyle = pocketPalette.bubble.rim;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5);
      ctx.lineTo(8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7);
      ctx.stroke();
    }
  });

export const makeSunPatch = () =>
  make(32, 16, (ctx) => {
    ctx.filter = 'blur(1.5px)';
    rect(ctx, p.sunPatch, 3, 3, 26, 10);
  }, { detail: 1 });

/** 무늬 없이 폭이 넓은 면이 이어진 벽. 면마다 농담만 다르다 */
export const makeWall = (repeat: [number, number]) =>
  make(64, 4, (ctx) => {
    c.wall.forEach((color, i) => rect(ctx, color, i * 16, 0, 16, 4));
  }, { repeat });

const round = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, r: number) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
};

const cloud = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, size: number) => {
  ctx.fillStyle = color;
  for (const [dx, dy, r] of [[-1.1, 0.25, 0.6], [-0.35, -0.1, 0.85], [0.55, 0, 0.75], [1.25, 0.3, 0.5]]) oval(ctx, x + dx * size, y + dy * size, r * size, r * size * 0.62);
};

/** 완만한 언덕 하나 */
const hill = (ctx: CanvasRenderingContext2D, color: string, w: number, h: number, left: number, peak: number, right: number) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, left);
  ctx.quadraticCurveTo(w / 2, peak, w, right);
  ctx.lineTo(w, h);
  ctx.fill();
};

/** 언덕이 보이는 바탕화면. 아이콘과 열린 창 하나가 있다 */
export const makeScreen = () =>
  make(240, 180, (ctx) => {
    rect(ctx, c.screen.sky, 0, 0, 240, 180);
    rect(ctx, c.screen.skyLow, 0, 70, 240, 60);
    cloud(ctx, c.screen.cloud, 196, 30, 15);
    cloud(ctx, c.screen.cloud, 92, 20, 9);
    hill(ctx, c.screen.hillDark, 240, 180, 134, 82, 104);
    hill(ctx, c.screen.hill, 240, 180, 104, 118, 146);
    [c.screen.icon, c.screen.cloud, c.easel.a].forEach((color, i) => {
      round(ctx, color, 14, 14 + i * 34, 20, 16, 3);
      round(ctx, c.screen.cloud, 12, 34 + i * 34, 24, 4, 2);
    });
    round(ctx, c.screen.bar, 72, 42, 124, 88, 5);
    rect(ctx, c.screen.cloud, 75, 56, 118, 71);
    [c.easel.c, c.screen.start, c.easel.a].forEach((color, i) => round(ctx, color, 160 + i * 11, 45.5, 8, 8, 2));
    round(ctx, c.easel.b, 82, 64, 48, 34, 3);
    round(ctx, c.easel.c, 136, 64, 50, 34, 3);
    for (const [y, w] of [[105, 96], [113, 78], [120, 88]]) round(ctx, c.phone.line, 82, y, w, 3.5, 1.5);
    rect(ctx, c.screen.bar, 0, 164, 240, 16);
    round(ctx, c.screen.start, -4, 164, 50, 16, 6);
    round(ctx, c.screen.cloud, 10, 169, 24, 5, 2);
    round(ctx, c.screen.sky, 196, 164, 50, 16, 2);
  }, { detail: 4 });

/** 화면 설계와 색 견본이 있는 시안 */
export const makeEasel = () =>
  make(160, 200, (ctx) => {
    rect(ctx, c.easel.paper, 0, 0, 160, 200);
    round(ctx, c.easel.line, 14, 14, 52, 6, 3);
    round(ctx, c.phone.line, 14, 25, 34, 4, 2);
    for (const x of [14, 86]) {
      round(ctx, c.easel.line, x, 40, 60, 102, 9);
      round(ctx, c.phone.bg, x + 4, 45, 52, 92, 5);
    }
    round(ctx, c.easel.b, 23, 51, 42, 34, 4);
    ctx.fillStyle = c.easel.c;
    oval(ctx, 53, 62, 6, 6);
    ctx.fillStyle = c.easel.paper;
    ctx.beginPath();
    ctx.moveTo(23, 84);
    ctx.lineTo(38, 65);
    ctx.lineTo(50, 78);
    ctx.lineTo(56, 72);
    ctx.lineTo(65, 84);
    ctx.fill();
    for (const [y, w] of [[92, 42], [100, 30]]) round(ctx, c.phone.line, 23, y, w, 4, 2);
    round(ctx, c.easel.a, 23, 118, 42, 11, 5);
    [c.easel.a, c.easel.c, c.easel.b].forEach((color, i) => {
      round(ctx, color, 95, 52 + i * 26, 17, 17, 4);
      round(ctx, c.easel.line, 117, 55 + i * 26, 19, 4, 2);
      round(ctx, c.phone.line, 117, 63 + i * 26, 14, 3.5, 1.5);
    });
    [c.easel.a, c.easel.c, c.easel.b, c.screen.hill, c.easel.line].forEach((color, i) => {
      ctx.fillStyle = color;
      oval(ctx, 27 + i * 26.5, 170, 10, 10);
    });
  }, { detail: 4 });

/** 연락처 앱의 첫 화면 */
export const makePhone = () =>
  make(90, 180, (ctx) => {
    rect(ctx, c.phone.bg, 0, 0, 90, 180);
    round(ctx, c.phone.card, 32, 5, 26, 6, 3);
    round(ctx, c.phone.card, 9, 22, 38, 7, 3);
    round(ctx, c.phone.paper, 7, 38, 76, 50, 9);
    ctx.fillStyle = c.phone.a;
    oval(ctx, 23, 55, 9, 9);
    round(ctx, c.phone.card, 38, 49, 34, 5, 2.5);
    round(ctx, c.phone.line, 38, 58, 24, 4, 2);
    round(ctx, c.phone.a, 14, 70, 62, 11, 5);
    [c.phone.a, c.phone.b, c.phone.c].forEach((color, i) => {
      round(ctx, c.phone.paper, 7, 95 + i * 24, 76, 20, 7);
      round(ctx, color, 13, 99 + i * 24, 12, 12, 4);
      round(ctx, c.phone.card, 31, 101 + i * 24, 30 - i * 5, 4, 2);
      round(ctx, c.phone.line, 31, 107 + i * 24, 40 - i * 4, 3, 1.5);
    });
    round(ctx, c.phone.card, 30, 172, 30, 3, 1.5);
  }, { detail: 5 });

/** 이력서 한 장 */
export const makeResume = () =>
  make(120, 156, (ctx) => {
    rect(ctx, c.easel.paper, 0, 0, 120, 156);
    round(ctx, c.easel.b, 12, 13, 28, 34, 4);
    ctx.fillStyle = c.easel.paper;
    oval(ctx, 26, 26, 6.5, 7);
    ctx.beginPath();
    ctx.ellipse(26, 47, 11, 11, 0, Math.PI, 0);
    ctx.fill();
    round(ctx, c.easel.line, 49, 15, 46, 8, 3);
    round(ctx, c.phone.line, 49, 28, 56, 4, 2);
    round(ctx, c.phone.line, 49, 36, 44, 4, 2);
    [58, 91, 124].forEach((y, i) => {
      round(ctx, c.easel.a, 12, y, 26, 5.5, 2.5);
      rect(ctx, c.easel.line, 12, y + 8, 96, 0.9);
      for (const [dy, w] of [[13, 92 - i * 7], [20, 78 + i * 5]]) round(ctx, c.phone.line, 12, y + dy, w, 3.6, 1.8);
    });
  }, { detail: 5 });

/** 창밖의 하늘과 언덕 */
export const makeSky = () =>
  make(130, 104, (ctx) => {
    rect(ctx, c.sky.high, 0, 0, 130, 104);
    rect(ctx, c.sky.low, 0, 52, 130, 52);
    cloud(ctx, c.sky.cloud, 34, 30, 11);
    cloud(ctx, c.sky.cloud, 98, 46, 8);
    hill(ctx, c.sky.hillFar, 130, 104, 88, 70, 80);
    hill(ctx, c.sky.hill, 130, 104, 86, 98, 92);
  }, { detail: 4 });

/** 양옆이 동그랗게 파인 입장권. 가운데 별을 찍고 오른쪽에 절취선을 둔다 */
export const makeTicket = () =>
  make(64, 32, (ctx) => {
    rect(ctx, c.ticket.edge, 0, 0, 64, 32);
    rect(ctx, c.ticket.paper, 4, 4, 56, 24);
    for (let y = 5; y < 28; y += 5) rect(ctx, c.ticket.edge, 46, y, 2, 3);
    ctx.fillStyle = c.ticket.ink;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4 : 9;
      ctx.lineTo(25 + Math.sin((i * Math.PI) / 5) * r, 16 - Math.cos((i * Math.PI) / 5) * r);
    }
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (const x of [0, 64]) {
      ctx.beginPath();
      ctx.arc(x, 16, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

/** 말풍선의 모눈. 가로로 넉넉하게 잡아 그림 옆에 여백을 남긴다 */
export const BUBBLE_SIZE = [56, 42] as const;

/** 동물 머리 위의 말풍선 하나. 몸통과 꼬리를 한 붓으로 이어 사이에 선이 생기지 않는다. 그림은 (28, 17)을 가운데로 그린다 */
const makeBubble = (icon: (ctx: CanvasRenderingContext2D) => void) =>
  make(...BUBBLE_SIZE, (ctx) => {
    const [left, right, top, bottom, r] = [3, 53, 3, 31, 13];
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(left + r, top);
    ctx.arcTo(right, top, right, bottom, r);
    ctx.arcTo(right, bottom, left, bottom, r);
    // 작은 꼬리. 옆은 곧게 내려오고 끝만 살짝 깎는다
    ctx.lineTo(31.6, bottom);
    ctx.lineTo(28.7, 35.4);
    ctx.quadraticCurveTo(28, 36.4, 27.3, 35.4);
    ctx.lineTo(24.4, bottom);
    ctx.arcTo(left, bottom, left, top, r);
    ctx.arcTo(left, top, right, top, r);
    ctx.closePath();
    // 테두리 선 대신 옅은 그늘로 뒤와 나눈다. 그늘의 크기는 모눈이 아니라 실제 점으로 잰다
    ctx.shadowColor = c.bubble.shade;
    ctx.shadowBlur = 2.2 * DETAIL;
    ctx.shadowOffsetY = 0.9 * DETAIL;
    ctx.fillStyle = c.bubble.paper;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    icon(ctx);
  });

/** 발바닥은 치와와, 티켓은 너구리 */
export const makeBubbles = () => ({
  paw: makeBubble((ctx) => {
    ctx.fillStyle = c.bubble.paw;
    oval(ctx, 28, 20.2, 4.8, 3.9);
    for (const [x, y] of [[21.4, 16.2], [25.5, 12.4], [30.5, 12.4], [34.6, 16.2]]) oval(ctx, x, y, 1.9, 2.5);
  }),
  ticket: makeBubble((ctx) => {
    round(ctx, c.ticket.edge, 18, 11.2, 20, 11.6, 2);
    round(ctx, c.ticket.paper, 19.8, 13, 16.4, 8, 0.8);
    for (const y of [13.8, 16.3, 18.8]) round(ctx, c.ticket.edge, 31.2, y, 1.2, 1.4, 0.4);
    ctx.fillStyle = c.bubble.paper;
    oval(ctx, 18, 17, 2, 2);
    oval(ctx, 38, 17, 2, 2);
  }),
});

/** 산 뒤로 해가 지는 포스터 */
export const makePoster = () =>
  make(96, 128, (ctx) => {
    rect(ctx, c.poster.bg, 0, 0, 96, 128);
    ctx.fillStyle = c.poster.line;
    oval(ctx, 48, 52, 29, 29);
    ctx.fillStyle = c.poster.sun;
    oval(ctx, 48, 52, 24, 24);
    const peak = (color: string, points: [number, number][]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.fill();
    };
    peak(c.poster.far, [[0, 86], [22, 60], [40, 80], [62, 54], [96, 86], [96, 128], [0, 128]]);
    peak(c.poster.near, [[0, 98], [30, 78], [58, 98], [80, 84], [96, 94], [96, 128], [0, 128]]);
    round(ctx, c.poster.line, 20, 109, 56, 5, 2.5);
    round(ctx, c.poster.line, 32, 118, 32, 3.5, 1.7);
  }, { detail: 6 });
