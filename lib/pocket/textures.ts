import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { pocketPalette, pocketTexture as c } from './palette';

const p = pocketPalette.room;

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** 저해상도 텍스처. 일부러 작게 그려 늘릴 때 흐릿하게 번지게 둔다 */
function make(w: number, h: number, draw: Draw, repeat?: [number, number]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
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

export const makeFloor = () =>
  make(32, 32, (ctx) => {
    for (let i = 0; i < 4; i++) {
      rect(ctx, i % 2 ? c.floor.alt : c.floor.base, 0, i * 8, 32, 8);
      rect(ctx, c.floor.seam, 0, i * 8, 32, 1);
      rect(ctx, c.floor.seam, (i * 13 + 5) % 32, i * 8, 1, 8);
    }
  }, [4, 3]);

const dot = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

/** 가운데가 진하고 가장자리로 사라지는 그늘 */
export const makeShade = () =>
  make(32, 32, (ctx) => {
    ctx.filter = 'blur(3px)';
    rect(ctx, pocketPalette.shadow, 6, 6, 20, 20);
  });

export const makeSunPatch = () =>
  make(32, 16, (ctx) => {
    ctx.filter = 'blur(1.5px)';
    rect(ctx, p.sunPatch, 3, 3, 26, 10);
  });

export const makeWall = (repeat: [number, number]) =>
  make(32, 32, (ctx) => {
    rect(ctx, c.wall.base, 0, 0, 32, 32);
    rect(ctx, c.wall.stripe, 0, 0, 16, 32);
    dot(ctx, c.wall.dot, 8, 8, 2.6);
    dot(ctx, c.wall.dot, 24, 24, 2.6);
  }, repeat);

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

export const makePoster = () =>
  make(24, 32, (ctx) => {
    rect(ctx, c.poster.bg, 0, 0, 24, 32);
    ctx.fillStyle = c.poster.sun;
    ctx.beginPath();
    ctx.arc(12, 14, 7, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) rect(ctx, c.poster.line, 2 + i * 2, 21 + i * 3, 20 - i * 4, 1);
  });
