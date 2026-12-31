import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { PLAIN_UV, type V } from './faces';

// 몸통과 다리를 찰흙처럼 녹여 한 겹의 면으로 만드는 도구. 부위 사이에 이음매가 생기지 않는다.

/** 덩어리 하나. 굵기가 변하는 막대이거나 타원체다 */
interface Lump {
  color: string;
  /** 이웃한 덩어리와 이만큼의 폭에 걸쳐 녹아 붙는다 */
  melt: number;
  /** 관절을 움직일 때 함께 움직일 부위의 이름 */
  part?: string;
  distance: (p: Vector3) => number;
}

interface Look {
  melt?: number;
  part?: string;
}

/** 두 점을 잇는 막대. 굵기는 양 끝의 반지름이다 */
export function rod(color: string, from: V, r0: number, to: V, r1: number, { melt = 0.05, part }: Look = {}): Lump {
  const a = new Vector3(...from);
  const along = new Vector3(...to).sub(a);
  const length = along.lengthSq();
  const v = new Vector3();
  return {
    color,
    melt,
    part,
    distance: (p) => {
      v.subVectors(p, a);
      const t = MathUtils.clamp(v.dot(along) / length, 0, 1);
      return v.addScaledVector(along, -t).length() - MathUtils.lerp(r0, r1, t);
    },
  };
}

/** 타원체 */
export function egg(color: string, at: V, [rx, ry, rz]: V, { melt = 0.05, part }: Look = {}): Lump {
  const v = new Vector3();
  return {
    color,
    melt,
    part,
    distance: (p) => {
      v.set((p.x - at[0]) / rx, (p.y - at[1]) / ry, (p.z - at[2]) / rz);
      const near = v.length();
      v.set(v.x / rx, v.y / ry, v.z / rz);
      const steep = v.length();
      return steep < 1e-6 ? -Math.min(rx, ry, rz) : (near * (near - 1)) / steep;
    },
  };
}

/** 표면의 꼭짓점 하나 */
export interface Skin {
  point: Vector3;
  normal: Vector3;
  color: Color;
  /** 부위마다 얼마나 속하는지. 모두 더하면 1을 넘지 않는다 */
  shares: Record<string, number>;
}

/** 겉면을 나누는 자리. 축마다 작은 값부터 적는다 */
interface Grid {
  x: readonly number[];
  y: readonly number[];
  z: readonly number[];
}

/** 두 자리의 차이로 기울기를 잴 때의 간격 */
const EPS = 0.004;
/** 네모난 면마다 평평하게 남기는 몫. 클수록 깎은 면이 또렷하다 */
const FACET = 0.55;

export class Clay {
  private readonly q = new Vector3();

  /** floor를 켜면 바닥(y=0) 아래를 평평하게 자른다 */
  constructor(
    private readonly lumps: readonly Lump[],
    private readonly floor = true,
  ) {}

  distance(p: Vector3) {
    let d = Infinity;
    for (const lump of this.lumps) {
      const other = lump.distance(p);
      if (d === Infinity) {
        d = other;
        continue;
      }
      const h = Math.max(0, lump.melt - Math.abs(d - other)) / lump.melt;
      d = Math.min(d, other) - (h * h * lump.melt) / 4;
    }
    return this.floor ? Math.max(d, -p.y) : d;
  }

  private slope(p: Vector3) {
    const at = (x: number, y: number, z: number) => this.distance(this.q.set(p.x + x, p.y + y, p.z + z));
    return new Vector3(at(EPS, 0, 0) - at(-EPS, 0, 0), at(0, EPS, 0) - at(0, -EPS, 0), at(0, 0, EPS) - at(0, 0, -EPS)).normalize();
  }

  private weights(p: Vector3) {
    const near = this.lumps.map((lump) => lump.distance(p));
    const least = Math.min(...near);
    const raw = near.map((d) => Math.exp(-(d - least) / 0.012));
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map((w) => w / sum);
  }

  private tint(p: Vector3) {
    const color = new Color(0, 0, 0);
    this.weights(p).forEach((w, i) => {
      const own = new Color(this.lumps[i].color);
      color.r += own.r * w;
      color.g += own.g * w;
      color.b += own.b * w;
    });
    return color;
  }

  /**
   * 겉면을 칸으로 훑어 네모난 면들로 만든다. 칸을 나누는 자리를 축마다 직접 정하므로, 가는 다리는 촘촘하게 넓은 등은 큼직하게 깎을 수 있다.
   * 맨 바깥 자리는 덩어리 밖이어야 구멍이 나지 않는다. poses를 주면 자세마다 꼭짓점을 옮긴 모양을 함께 만든다.
   */
  build(grid: Grid, poses: ((skin: Skin) => Pick<Skin, 'point' | 'normal'>)[] = []) {
    const { x: xs, y: ys, z: zs } = grid;
    const size = [xs.length - 1, ys.length - 1, zs.length - 1];
    const stride = [1, size[0] + 1, (size[0] + 1) * (size[1] + 1)];
    const field = new Float32Array(stride[2] * (size[2] + 1));
    const p = new Vector3();
    for (let k = 0, n = 0; k <= size[2]; k++) for (let j = 0; j <= size[1]; j++) for (let i = 0; i <= size[0]; i++, n++) field[n] = this.distance(p.set(xs[i], ys[j], zs[k]));

    const skins = new Map<number, Skin>();
    const corner = (c: number) => (c & 1 ? stride[0] : 0) + (c & 2 ? stride[1] : 0) + (c & 4 ? stride[2] : 0);
    for (let k = 0; k < size[2]; k++) {
      for (let j = 0; j < size[1]; j++) {
        for (let i = 0; i < size[0]; i++) {
          const n = i + j * stride[1] + k * stride[2];
          const point = new Vector3();
          let hits = 0;
          for (let a = 0; a < 8; a++) {
            for (const bit of [1, 2, 4]) {
              if (a & bit) continue;
              const b = a | bit;
              const [da, db] = [field[n + corner(a)], field[n + corner(b)]];
              if (da < 0 === db < 0) continue;
              const t = da / (da - db);
              const [ai, aj, ak] = [i + (a & 1), j + ((a >> 1) & 1), k + ((a >> 2) & 1)];
              point.x += bit === 1 ? MathUtils.lerp(xs[ai], xs[ai + 1], t) : xs[ai];
              point.y += bit === 2 ? MathUtils.lerp(ys[aj], ys[aj + 1], t) : ys[aj];
              point.z += bit === 4 ? MathUtils.lerp(zs[ak], zs[ak + 1], t) : zs[ak];
              hits++;
            }
          }
          if (!hits) continue;
          point.divideScalar(hits);
          for (let s = 0; s < 3; s++) point.addScaledVector(this.slope(point), -this.distance(point));
          const shares: Record<string, number> = {};
          this.weights(point).forEach((w, l) => {
            const { part } = this.lumps[l];
            if (part) shares[part] = (shares[part] ?? 0) + w;
          });
          skins.set(n, { point, normal: this.slope(point), color: this.tint(point), shares });
        }
      }
    }

    const position: number[] = [];
    const normal: number[] = [];
    const color: number[] = [];
    const map: number[] = [];
    const moved = poses.map(() => ({ position: [] as number[], normal: [] as number[] }));
    const flat = new Vector3();
    const e = new Vector3();
    const emit = (tri: Skin[]) => {
      for (const skin of tri) {
        const n = skin.normal.clone().lerp(flat, FACET).normalize();
        position.push(skin.point.x, skin.point.y, skin.point.z);
        normal.push(n.x, n.y, n.z);
        color.push(skin.color.r, skin.color.g, skin.color.b);
        map.push(...PLAIN_UV);
        poses.forEach((pose, i) => {
          const next = pose({ ...skin, normal: n });
          moved[i].position.push(next.point.x, next.point.y, next.point.z);
          moved[i].normal.push(next.normal.x, next.normal.y, next.normal.z);
        });
      }
    };
    for (const n of skins.keys()) {
      for (let axis = 0; axis < 3; axis++) {
        const [u, v] = [stride[(axis + 1) % 3], stride[(axis + 2) % 3]];
        const inside = field[n] < 0;
        if (inside === field[n + stride[axis]] < 0) continue;
        const [a, b, c, d] = [skins.get(n), skins.get(n - u), skins.get(n - u - v), skins.get(n - v)];
        if (!a || !b || !c || !d) continue;
        const quad = inside ? [a, b, c, d] : [a, d, c, b];
        // 두 삼각형이 같은 방향을 쓰게 해, 세모 무늬 없이 네모난 면 하나로 보이게 한다
        flat.subVectors(quad[2].point, quad[0].point).cross(e.subVectors(quad[3].point, quad[1].point)).normalize();
        // 짧은 대각선으로 나눠야 오목한 곳이 접히지 않는다
        if (quad[0].point.distanceTo(quad[2].point) <= quad[1].point.distanceTo(quad[3].point)) {
          emit([quad[0], quad[1], quad[2]]);
          emit([quad[0], quad[2], quad[3]]);
        } else {
          emit([quad[1], quad[2], quad[3]]);
          emit([quad[1], quad[3], quad[0]]);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(map, 2));
    if (moved.length) {
      geometry.morphAttributes.position = moved.map((m) => new Float32BufferAttribute(m.position, 3));
      geometry.morphAttributes.normal = moved.map((m) => new Float32BufferAttribute(m.normal, 3));
    }
    return geometry;
  }
}

/** 좌우에 하나씩 둔다 */
export const pair = (make: (s: 1 | -1) => Lump[]): Lump[] => [...make(1), ...make(-1)];

/** 오른쪽 자리만 적으면 왼쪽을 채운다 */
export const bothSides = (right: readonly number[]) => [...[...right].reverse().map((v) => -v), ...right];
