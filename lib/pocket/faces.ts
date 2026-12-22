import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

// 캐릭터를 면 단위로 짜는 도구. 재질은 면마다 각이 보이게(flatShading) 쓰는 것을 전제로 한다.

export type V = readonly [number, number, number];
export type UV = readonly [number, number];

/** 정사각형 그림에서 왼쪽 위를 원점으로 잰 점의 위치를 텍스처 좌표로 바꾼다 */
export const uvAt = (size: number) => (px: number, py: number): UV => [px / size, 1 - py / size];
/** 그림을 입히지 않는 면은 오른쪽 아래 구석의 흰 칸을 가리킨다 */
const PLAIN: UV = [248 / 256, 8 / 256];

/** 삼각형을 모아 하나의 도형으로 만든다 */
export class Faces {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly map: number[] = [];

  /** 볼록한 다각형 하나 */
  poly(color: string, points: V[], project?: (p: V) => UV) {
    const { r, g, b } = new Color(color);
    for (let i = 1; i < points.length - 1; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) {
        this.position.push(...p);
        this.color.push(r, g, b);
        this.map.push(...(project ? project(p) : PLAIN));
      }
    }
    return this;
  }

  /** 점 개수가 같은 두 고리를 잇는다 */
  band(color: string, a: V[], b: V[], closed = true, project?: (p: V) => UV) {
    const n = a.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      this.poly(color, [a[i], b[i], b[j], a[j]], project);
    }
    return this;
  }

  /** 관절 위치를 원점으로 옮겨 마무리한다 */
  build([x, y, z]: V) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.map, 2));
    geometry.translate(-x, -y, -z);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** 앞뒤 깊이가 다른 타원 고리. 첫 점이 정면이고 +x 쪽으로 돈다 */
export const ring = (n: number, y: number, w: number, front: number, back: number): V[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const z = Math.cos(a);
    return [Math.sin(a) * w, y, z * (z > 0 ? front : back)] as const;
  });

export const mirror = ([x, y, z]: V, s: number): V => [x * s, y, z];

/** 길을 따라 굵기가 변하는 관. 꼬리에 쓰고, 마디마다 색을 따로 준다 */
export function tube(faces: Faces, path: { at: V; r: number }[], colors: string[]) {
  const loops = path.map(({ at, r }, i) => {
    const a = path[Math.max(0, i - 1)].at;
    const b = path[Math.min(path.length - 1, i + 1)].at;
    const flat = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const side = [(b[2] - a[2]) / flat, -(b[0] - a[0]) / flat];
    return Array.from({ length: 8 }, (_, k) => {
      const t = (k / 8) * Math.PI * 2;
      return [at[0] + side[0] * Math.sin(t) * r, at[1] + Math.cos(t) * r, at[2] + side[1] * Math.sin(t) * r] as const;
    });
  });
  for (let i = 0; i < loops.length - 1; i++) faces.band(colors[i], loops[i], loops[i + 1]);
  faces.poly(colors[colors.length - 1], loops[loops.length - 1]);
}
