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
  texture.anisotropy = 4;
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

/** 널마다 농담이 조금씩 다른 마루 */
export const makeFloor = () =>
  make(64, 32, (ctx) => {
    for (let row = 0; row < 4; row++) {
      const start = (row * 13 + 5) % 32;
      for (let i = -1; i < 2; i++) {
        const x = start + i * 32;
        rect(ctx, c.floor.planks[(row * 3 + (i + 2) % 2 * 2 + (row >> 1)) % 4], x, row * 8, 32, 8);
        rect(ctx, c.floor.seam, x, row * 8, 1, 8);
      }
      rect(ctx, c.floor.seam, 0, row * 8, 64, 1);
    }
  }, { repeat: [2, 3] });

/** 가운데가 진하고 가장자리로 사라지는 그늘 */
export const makeShade = () =>
  make(32, 32, (ctx) => {
    ctx.filter = 'blur(3px)';
    rect(ctx, pocketPalette.shadow, 6, 6, 20, 20);
  }, { detail: 1 });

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

export const makeScreen = () =>
  make(48, 36, (ctx) => {
    rect(ctx, c.screen.sky, 0, 0, 48, 36);
    rect(ctx, c.screen.cloud, 24, 6, 14, 3);
    rect(ctx, c.screen.cloud, 28, 4, 7, 2);
    for (let x = 0; x < 48; x++) {
      const top = Math.round(24 - Math.sin((x / 48) * Math.PI) * 5);
      rect(ctx, x > 26 ? c.screen.hillDark : c.screen.hill, x, top, 1, 36 - top);
    }
    for (let i = 0; i < 4; i++) rect(ctx, c.screen.icon, 3, 3 + i * 6, 3, 3);
    rect(ctx, c.screen.bar, 0, 33, 48, 3);
    rect(ctx, c.screen.start, 0, 33, 9, 3);
  });

export const makeEasel = () =>
  make(32, 40, (ctx) => {
    rect(ctx, c.easel.paper, 0, 0, 32, 40);
    rect(ctx, c.easel.line, 4, 4, 11, 20);
    rect(ctx, c.easel.b, 5, 5, 9, 8);
    rect(ctx, c.easel.paper, 5, 14, 9, 9);
    rect(ctx, c.easel.line, 17, 4, 11, 20);
    rect(ctx, c.easel.paper, 18, 5, 9, 18);
    rect(ctx, c.easel.a, 19, 7, 7, 4);
    rect(ctx, c.easel.c, 19, 13, 7, 4);
    [c.easel.a, c.easel.c, c.easel.b].forEach((color, i) => rect(ctx, color, 4 + i * 8, 29, 6, 6));
  });

export const makePhone = () =>
  make(12, 24, (ctx) => {
    rect(ctx, c.phone.bg, 0, 0, 12, 24);
    rect(ctx, c.phone.card, 1, 3, 10, 7);
    [c.phone.a, c.phone.b, c.phone.c].forEach((color, i) => rect(ctx, color, 1 + i * 4, 13, 2, 2));
  });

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

export const makePoster = () =>
  make(24, 32, (ctx) => {
    rect(ctx, c.poster.bg, 0, 0, 24, 32);
    ctx.fillStyle = c.poster.sun;
    ctx.beginPath();
    ctx.arc(12, 14, 7, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) rect(ctx, c.poster.line, 2 + i * 2, 21 + i * 3, 20 - i * 4, 1);
  });
