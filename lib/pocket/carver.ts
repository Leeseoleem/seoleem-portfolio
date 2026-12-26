import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Faces, type V } from './faces';

// 가구를 캐릭터와 같은 방식(면을 직접 짜고 모서리를 깎는 방식)으로 만드는 도구.
// 고리는 위(또는 앞)에서 볼 때 반시계 방향으로 돌고, 위에서 아래(앞에서 뒤)로 잇는다.

type Tint = string | readonly string[];

/** 면이 보는 쪽에 따른 농담. 앞은 밝고 옆과 아래는 어둡다 */
const TONES = { right: 0.88, left: 0.82, up: 1.05, down: 0.7, front: 0.98, back: 0.84 } as const;

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

/** 모서리를 비스듬히 자른 네모 고리. 바닥과 나란하다 */
export function slabRing(w: number, d: number, cut: number, y: number, x = 0, z = 0): V[] {
  const points: [number, number][] = [[-w + cut, d], [w - cut, d], [w, d - cut], [w, cut - d], [w - cut, -d], [cut - w, -d], [-w, cut - d], [-w, d - cut]];
  return points.map(([px, pz]) => [x + px, y, z + pz] as const);
}

/** 모서리를 비스듬히 자른 네모 고리. 정면을 본다 */
export function frontRing(w: number, h: number, cut: number, z: number, x = 0, y = 0): V[] {
  return slabRing(w, h, cut, 0).map(([px, , pz]) => [x + px, y - pz, z] as const);
}

/** 네모와 타원의 중간쯤 되는 고리. 방석처럼 통통한 것에 쓴다 */
function plumpRing(n: number, w: number, d: number, y: number): V[] {
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [soft(Math.sin(a)) * w, y, soft(Math.cos(a)) * d] as const;
  });
}

interface Placed {
  at?: V;
  turn?: V;
}

export class Carver {
  private readonly faces = new Faces();
  private matrix = new Matrix4();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly color = new Color();

  /** 안에서 그리는 것을 통째로 옮기고 돌린다 */
  place({ at = [0, 0, 0], turn = [0, 0, 0] }: Placed, draw: () => void) {
    const before = this.matrix;
    this.matrix = before.clone().multiply(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), ONE));
    draw();
    this.matrix = before;
    return this;
  }

  /** 평평한 면 하나. 보는 쪽에 따라 농담을 준다 */
  face(color: string, points: readonly V[]) {
    const moved = points.map((p) => new Vector3(...p).applyMatrix4(this.matrix));
    const normal = new Vector3();
    for (let i = 1; i < moved.length - 1; i++) {
      normal.add(this.a.subVectors(moved[i], moved[0]).cross(this.b.subVectors(moved[i + 1], moved[0])));
    }
    if (normal.lengthSq() < 1e-14) return this;
    normal.normalize();
    const { x, y, z } = normal;
    const tone = x * x * (x > 0 ? TONES.right : TONES.left) + y * y * (y > 0 ? TONES.up : TONES.down) + z * z * (z > 0 ? TONES.front : TONES.back);
    this.color.set(color).multiplyScalar(tone);
    this.faces.poly(`#${this.color.getHexString()}`, moved.map((p) => [p.x, p.y, p.z] as const));
    return this;
  }

  /** 고리를 차례로 잇는다. 색을 여러 개 주면 띠마다 하나씩 쓴다. 양 끝은 막는다 */
  loft(tint: Tint, rings: readonly (readonly V[])[], { top = true, bottom = true } = {}) {
    const bands = rings.length - 1;
    const colorOf = (i: number) => (typeof tint === 'string' ? tint : tint[Math.min(i, tint.length - 1)]);
    if (top) this.face(colorOf(0), rings[0]);
    for (let i = 0; i < bands; i++) {
      const [a, b] = [rings[i], rings[i + 1]];
      a.forEach((p, k) => {
        const next = (k + 1) % a.length;
        this.face(colorOf(i), [p, b[k], b[next], a[next]]);
      });
    }
    if (bottom) this.face(colorOf(bands - 1), [...rings[bands]].reverse());
    return this;
  }

  /** 모든 모서리를 깎은 상자. at은 가운데, foot은 아래로 갈수록 좁아지는 비율이다 */
  block(tint: Tint, at: V, [w, h, d]: V, { bevel = 0.025, turn, foot = 1 }: { bevel?: number; turn?: V; foot?: number } = {}) {
    const b = Math.min(bevel, w * 0.35, h * 0.35, d * 0.35);
    const [hw, hh, hd] = [w / 2, h / 2, d / 2];
    return this.place({ at, turn }, () =>
      this.loft(tint, [
        slabRing(hw - b, hd - b, b * 0.6, hh),
        slabRing(hw, hd, b, hh - b),
        slabRing(hw * foot, hd * foot, b, b - hh),
        slabRing(hw * foot - b, hd * foot - b, b * 0.6, -hh),
      ]),
    );
  }

  /** 속을 채운 듯 가운데가 볼록한 것. 방석, 베개, 등받이 */
  puff(tint: Tint, at: V, [w, h, d]: V, { turn, sides = 16 }: { turn?: V; sides?: number } = {}) {
    const levels = [[0.5, 0.7], [0.4, 0.88], [0.14, 1], [-0.18, 1], [-0.42, 0.9], [-0.5, 0.76]];
    return this.place({ at, turn }, () => this.loft(tint, levels.map(([y, r]) => plumpRing(sides, (w / 2) * r, (d / 2) * r, y * h))));
  }

  /** 물레로 깎은 것. profile은 위에서 아래로 [반지름, 높이] */
  turned(tint: Tint, at: V, profile: readonly (readonly [number, number])[], { sides = 10, turn, open = false }: { sides?: number; turn?: V; open?: boolean } = {}) {
    const rings = profile.map(([r, y]) =>
      Array.from({ length: sides }, (_, i) => {
        const a = ((i + 0.5) / sides) * Math.PI * 2;
        return [Math.sin(a) * r, y, Math.cos(a) * r] as const;
      }),
    );
    return this.place({ at, turn }, () => this.loft(tint, rings, { top: !open, bottom: !open }));
  }

  /** 두 점을 잇는 막대. 굵기는 반지름이고 끝으로 갈수록 달라질 수 있다 */
  beam(tint: Tint, from: V, to: V, thick: number, thin = thick, sides = 6) {
    const start = new Vector3(...from);
    const along = new Vector3(...to).sub(start);
    const length = along.length();
    const turn = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, along.normalize()));
    return this.turned(tint, from, [[thin * 0.7, length], [thin, length - thin * 0.4], [thick, thick * 0.4], [thick * 0.7, 0]], { sides, turn: [turn.x, turn.y, turn.z] });
  }

  /** 앞에서 본 볼록한 윤곽(반시계)을 두께만큼 밀어낸 판. 앞뒤 모서리를 깎는다 */
  plate(tint: Tint, at: V, outline: readonly (readonly [number, number])[], depth: number, bevel = 0.025, turn?: V) {
    const n = outline.length;
    const mid = outline.reduce(([x, y], p) => [x + p[0] / n, y + p[1] / n], [0, 0]);
    const reach = Math.max(...outline.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
    const layer = (z: number, r: number) => outline.map(([x, y]) => [mid[0] + (x - mid[0]) * r, mid[1] + (y - mid[1]) * r, z] as const);
    const inner = 1 - bevel / reach;
    const half = depth / 2;
    return this.place({ at, turn }, () => this.loft(tint, [layer(half, inner), layer(half - bevel, 1), layer(bevel - half, 1), layer(-half, inner)]));
  }

  build() {
    return this.faces.build([0, 0, 0]);
  }
}
