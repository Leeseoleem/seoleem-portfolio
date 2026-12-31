import { Vector3 } from 'three';
import type { Faces, V } from './faces';
import type { Surface } from './surface';

interface Graft {
  /** 고리 사이의 띠(j)와 둘레의 칸(i)마다 칠할 색 */
  color: string | ((j: number, i: number) => string);
  /** 몸에 닿으며 벌어지는 면의 색. 정하지 않으면 이어진 칸의 색을 쓴다 */
  foot?: string | ((i: number) => string);
  /** 몸에서 이만큼 떨어진 곳부터 몸 쪽으로 벌어진다 */
  gap?: number;
  /** 몸에 닿으며 퍼지는 너비 */
  spread?: number;
}

/** 이음매의 끝을 이만큼 몸속에 묻어 틈이 보이지 않게 한다 */
const SINK = 0.003;

const toV = ({ x, y, z }: Vector3): V => [x, y, z];

/**
 * 다리나 꼬리를 몸에서 자라난 것처럼 붙인다. loops는 몸속에서 시작해 바깥으로 나가는 고리들이다.
 * 몸속에 묻힌 부분은 잘라내고, 잘린 자리에서 몸의 겉면을 따라 완만하게 벌어지는 면을 덧댄다.
 */
export function graft(faces: Faces, host: Surface, loops: V[][], { color, foot: footColor, gap = 0.03, spread = 0.035 }: Graft) {
  const paint = typeof color === 'string' ? () => color : color;
  const footPaint = typeof footColor === 'string' ? () => footColor : footColor;
  const last = loops.length - 1;
  const n = loops[0].length;
  // 세로줄마다 바깥 끝에서 안으로 더듬어 몸에 닿기 직전의 자리를 찾는다
  const cuts = Array.from({ length: n }, (_, i) => {
    const at = new Vector3(...loops[last][i]);
    let outer = at.clone();
    if (host.closest(outer).distance < gap) return { from: last, point: outer };
    for (let j = last - 1; j >= 0; j--) {
      const inner = new Vector3(...loops[j][i]);
      const steps = Math.max(2, Math.ceil(inner.distanceTo(outer) / 0.012));
      let lo = outer.clone();
      for (let k = 1; k <= steps; k++) {
        const probe = new Vector3().lerpVectors(outer, inner, k / steps);
        if (host.closest(probe).distance < gap) return { from: j, point: lo };
        lo = probe;
      }
      outer = inner;
    }
    return { from: -1, point: outer };
  });
  const trimmed = loops.map((loop, j) => loop.map((p, i) => (j <= cuts[i].from ? toV(cuts[i].point) : p)));
  for (let j = 0; j < last; j++) {
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      faces.poly(paint(j, i), [trimmed[j][i], trimmed[j + 1][i], trimmed[j + 1][next], trimmed[j][next]]);
    }
  }
  faces.poly(paint(last - 1, 0), trimmed[last]);

  const middle = cuts.reduce((sum, { point }) => sum.addScaledVector(point, 1 / n), new Vector3());
  const rings = cuts.map(({ point }) => {
    const foot = host.closest(point);
    const away = point.clone().sub(middle);
    away.addScaledVector(foot.normal, -away.dot(foot.normal));
    if (away.lengthSq() < 1e-8) away.copy(foot.normal);
    const rim = host.closest(foot.point.clone().addScaledVector(away.normalize(), spread));
    const end = rim.point.clone().addScaledVector(rim.normal, -SINK);
    // 잘린 자리와 끝 사이를 몸 쪽으로 오목하게 휜다
    const bend = (k: number) => toV(point.clone().multiplyScalar((1 - k) ** 2).addScaledVector(foot.point, 2 * k * (1 - k)).addScaledVector(end, k ** 2));
    return [toV(point), bend(0.4), bend(0.72), toV(end)];
  });
  faces.join(host, gap * 1.25, () => {
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        faces.poly(footPaint?.(i) ?? paint(Math.max(0, Math.min(last - 1, cuts[i].from)), i), [rings[i][k], rings[i][k + 1], rings[next][k + 1], rings[next][k]]);
      }
    }
  });
}
