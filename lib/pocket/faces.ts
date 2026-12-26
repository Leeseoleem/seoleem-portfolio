import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { softNormals, windingsOf, type Softness } from './soften';
import { Surface } from './surface';

// 캐릭터를 면 단위로 짜는 도구. 명암은 꼭짓점의 방향으로 정하므로 재질에 flatShading을 켜지 않는다.

export type V = readonly [number, number, number];
export type UV = readonly [number, number];

/** 정사각형 그림에서 왼쪽 위를 원점으로 잰 점의 위치를 텍스처 좌표로 바꾼다 */
export const uvAt = (size: number) => (px: number, py: number): UV => [px / size, 1 - py / size];
/** 그림을 입히지 않는 면은 오른쪽 아래 구석의 흰 칸을 가리킨다 */
export const PLAIN_UV: UV = [248 / 256, 8 / 256];

/** 캐릭터와 동물의 명암. 큰 꺾임만 각으로 남기고, 이웃한 면은 은은하게 잇는다 */
const SOFT: Softness = { crease: 52, amount: 0.8 };

interface Polygon {
  color: string;
  points: V[];
  uvs?: UV[];
  onto?: Joint;
}

/** 붙어 있는 몸. reach보다 가까운 꼭짓점은 몸과 같은 명암과 색을 띤다 */
interface Joint {
  host: Surface;
  reach: number;
  blend: Blend;
}

/** 이음매에서 이을 것. 턱 밑의 가슴처럼 서로 마주 보는 곳은 명암을 이으면 뒤집히므로 색만 잇는다 */
type Blend = 'both' | 'shade' | 'color';

const same = (a: V, b: V) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;

/** 다각형을 모아 하나의 도형으로 만든다 */
export class Faces {
  private readonly polygons: Polygon[] = [];
  private joint?: Joint;

  /** 볼록한 다각형 하나 */
  poly(color: string, points: V[], project?: (p: V) => UV) {
    // 한 점으로 모인 꼭짓점은 하나만 남긴다
    const corners = points.filter((p, i) => !same(p, points[(i + 1) % points.length]));
    if (corners.length > 2) this.polygons.push({ color, points: corners, uvs: project && corners.map(project), onto: this.joint });
    return this;
  }

  /** 다른 것의 면을 옮겨 와서 그대로 더한다. 이음매는 지금 join으로 정한 것을 따른다 */
  copy(other: Faces, move?: (p: V) => V) {
    for (const p of other.polygons) this.polygons.push({ ...p, points: move ? p.points.map(move) : p.points, onto: this.joint });
    return this;
  }

  /** 지금까지 만든 것의 겉면. 여기에 다른 부위를 붙인다 */
  surface() {
    return new Surface(this.polygons, SOFT);
  }

  /** draw로 그리는 면이 host에서 자라난 것처럼 이음매를 잇는다 */
  join(host: Surface, reach: number, draw: () => void, blend: Blend = 'both') {
    const before = this.joint;
    this.joint = { host, reach, blend };
    draw();
    this.joint = before;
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

  /** 관절 위치를 원점으로 옮겨 마무리한다. tone을 주면 꼭짓점이 보는 쪽에 따라 색에 농담을 곱한다 */
  build([x, y, z]: V, { soft = SOFT, tone }: { soft?: Softness; tone?: (normal: Vector3) => number } = {}) {
    const flips = windingsOf(this.polygons.map((p) => p.points));
    const polygons = this.polygons.map((p, i) => (flips[i] ? { ...p, points: [...p.points].reverse(), uvs: p.uvs && [...p.uvs].reverse() } : p));
    const normals = softNormals(polygons.map((p) => p.points), soft);
    const position: number[] = [];
    const normal: number[] = [];
    const color: number[] = [];
    const map: number[] = [];
    const tint = new Color();
    const contacts = polygons.map(({ points, onto }) => (onto ? points.map((p) => onto.host.closest(new Vector3(...p))) : []));
    // 이 부위의 면이 안쪽을 보게 짜였으면 몸의 방향도 뒤집어 맞춘다
    const sides = new Map<Joint, number>();
    polygons.forEach(({ onto }, k) => {
      if (onto) contacts[k].forEach(({ normal: n, distance }, i) => sides.set(onto, (sides.get(onto) ?? 0) + n.dot(normals[k][i]) / (Math.abs(distance) + 0.01)));
    });
    const tints = polygons.map(({ color: base, points, onto }, k) =>
      points.map((_, i) => {
        const own = new Color(base);
        if (!onto) return own;
        const contact = contacts[k][i];
        const near = 1 - MathUtils.smoothstep(Math.abs(contact.distance), onto.reach * 0.12, onto.reach);
        if (near > 0) {
          if ((sides.get(onto) ?? 0) < 0) contact.normal.negate();
          if (onto.blend !== 'color') normals[k][i].lerp(contact.normal, near).normalize();
          if (onto.blend !== 'shade' && contact.color) own.lerp(contact.color, near);
        }
        return own;
      }),
    );
    polygons.forEach(({ points, uvs }, k) => {
      for (let i = 1; i < points.length - 1; i++) {
        for (const c of [0, i, i + 1]) {
          const n = normals[k][c];
          tint.copy(tints[k][c]).multiplyScalar(tone ? tone(n) : 1);
          position.push(...points[c]);
          normal.push(n.x, n.y, n.z);
          color.push(tint.r, tint.g, tint.b);
          map.push(...(uvs ? uvs[c] : PLAIN_UV));
        }
      }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(map, 2));
    geometry.translate(-x, -y, -z);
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

/** 네모와 타원의 중간쯤 되는 고리. 앞뒤 끝의 위치를 따로 준다. 첫 점이 정면이고 +x 쪽으로 돈다 */
export const plump = (n: number, y: number, w: number, back: number, front: number, square = 0.8): V[] => {
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [bend(Math.sin(a)) * w, y, (front + back) / 2 + (bend(Math.cos(a)) * (front - back)) / 2] as const;
  });
};

/** 몸통의 세로 단면. z 자리에 세운 타원이고, 첫 점이 등이다 */
export const rib = (n: number, z: number, w: number, middle: number, h: number): V[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * w, middle + Math.cos(a) * h, z] as const;
  });

/** 모서리를 깎은 네모 단면. 다리와 발이 각목처럼 보이지 않게 한다 */
export const pad = (s: number, y: number, x0: number, x1: number, z0: number, z1: number): V[] => {
  const cx = (x1 - x0) * 0.3;
  const cz = (z1 - z0) * 0.3;
  return [[x0 + cx, z1], [x1 - cx, z1], [x1, z1 - cz], [x1, z0 + cz], [x1 - cx, z0], [x0 + cx, z0], [x0, z0 + cz], [x0, z1 - cz]].map(([x, z]) => mirror([x, y, z], s));
};

/** 고리를 차례로 잇고 양 끝을 막는다 */
export function stack(faces: Faces, color: string, loops: V[][]) {
  faces.poly(color, loops[0]);
  for (let i = 0; i < loops.length - 1; i++) faces.band(color, loops[i], loops[i + 1]);
  faces.poly(color, loops[loops.length - 1]);
}

/** 길을 따라 굵기가 변하는 고리들. 단면은 늘 길에 수직이라 위로 휘어도 납작해지지 않는다 */
export function pipe(path: { at: V; r: number }[]): V[][] {
  let side = [path[1].at[2] - path[0].at[2], path[0].at[0] - path[1].at[0]];
  return path.map(({ at, r }, i) => {
    const a = path[Math.max(0, i - 1)].at;
    const b = path[Math.min(path.length - 1, i + 1)].at;
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(dx, dz);
    const length = Math.hypot(flat, dy) || 1;
    // 위로 휘다 뒤로 젖혀져도 앞 마디의 옆 방향을 이어 써서 관이 꼬이지 않게 한다
    let ahead = flat;
    if (flat > 1e-4) {
      const next = [dz / flat, -dx / flat];
      if (next[0] * side[0] + next[1] * side[1] < 0) {
        ahead = -flat;
        next[0] *= -1;
        next[1] *= -1;
      }
      side = next;
    }
    const [sx, sz] = side;
    const up = [(sz * dy) / length, ahead / length, (-sx * dy) / length];
    return Array.from({ length: 8 }, (_, k) => {
      const t = (k / 8) * Math.PI * 2;
      const [across, over] = [Math.sin(t) * r, Math.cos(t) * r];
      return [at[0] + sx * across + up[0] * over, at[1] + up[1] * over, at[2] + sz * across + up[2] * over] as const;
    });
  });
}

/** 고리를 이어 만든 관. 마디마다 색을 따로 준다 */
export function tube(faces: Faces, path: { at: V; r: number }[], colors: string[]) {
  const loops = pipe(path);
  for (let i = 0; i < loops.length - 1; i++) faces.band(colors[i], loops[i], loops[i + 1]);
  faces.poly(colors[0], loops[0]).poly(colors[colors.length - 1], loops[loops.length - 1]);
}

/** 귀의 한 단면. 안쪽 끝과 바깥쪽 끝, 앞으로 오목하게 들어간 깊이와 뒤로 볼록한 두께, 테두리의 폭(0.5면 속살이 사라진다) */
export interface EarSlice {
  inner: V;
  outer: V;
  dip: number;
  back: number;
  edge?: number;
}

/** 테두리가 어디서나 rim만큼의 폭이 되게 속살의 양 끝을 정한다. 폭이 모자란 끝에서는 한 점으로 모인다 */
const earRims = (slices: readonly EarSlice[], rim: number): (readonly [number, number])[] =>
  slices.map(({ inner, outer }, j) => {
    const across = [outer[0] - inner[0], outer[1] - inner[1]];
    const width = Math.hypot(across[0], across[1]);
    // 귀의 옆선과 단면이 비스듬히 만나는 만큼 단면을 따라 더 들어가야 같은 폭이 된다
    const inset = (side: 'inner' | 'outer') => {
      const a = slices[Math.max(0, j - 1)][side];
      const b = slices[Math.min(slices.length - 1, j + 1)][side];
      const along = [b[0] - a[0], b[1] - a[1]];
      const sine = Math.abs(across[0] * along[1] - across[1] * along[0]) / (width * Math.hypot(along[0], along[1]));
      return rim / Math.max(0.35, sine) / width;
    };
    const [left, right] = [inset('inner'), inset('outer')];
    if (left + right < 1) return [left, 1 - right];
    const meet = left / (left + right);
    return [meet, meet];
  });

/** 밑동에서 끝으로 가는 귀의 고리들. rim을 주면 테두리의 폭을 고르게 맞춘다. 둘레의 칸 가운데 1번이 앞의 속살이다 */
export const earLoops = (slices: readonly EarSlice[], s: number, rim?: number): V[][] => {
  const rims = rim === undefined ? undefined : earRims(slices, rim);
  return slices.map(({ inner, outer, dip, back, edge = 0.2 }, j) => {
    const [from, to] = rims?.[j] ?? [edge, 1 - edge];
    const at = (k: number, z: number): V => mirror([inner[0] + (outer[0] - inner[0]) * k, inner[1] + (outer[1] - inner[1]) * k, inner[2] + (outer[2] - inner[2]) * k + z], s);
    return [at(0, 0), at(from, -dip), at(to, -dip), at(1, 0), at(0.88, -back * 0.75), at(0.5, -back), at(0.12, -back * 0.75)];
  });
};
