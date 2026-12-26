import { Color, Triangle, Vector3 } from 'three';
import { softNormals, windingsOf, type Softness } from './soften';

type V = readonly [number, number, number];

interface Facet {
  corners: Triangle;
  normals: readonly [Vector3, Vector3, Vector3];
  color: Color | null;
}

/** 겉면의 한 점. 그 자리에서 바깥을 보는 방향과 색을 함께 알려 준다 */
export interface Contact {
  point: Vector3;
  normal: Vector3;
  /** 그림을 입힌 면이면 색을 알 수 없다 */
  color: Color | null;
  /** 겉면까지의 거리. 안쪽에 있으면 음수다 */
  distance: number;
}

/** 다른 부위를 붙일 몸의 겉면. 가장 가까운 점을 찾아 이음매를 맞추는 데 쓴다 */
export class Surface {
  private readonly facets: Facet[] = [];

  constructor(polygons: readonly { color: string; points: readonly V[] }[], soft: Softness) {
    const flips = windingsOf(polygons.map((p) => p.points));
    const outlines = polygons.map((p, i) => (flips[i] ? [...p.points].reverse() : [...p.points]));
    const normals = softNormals(outlines, soft);
    let volume = 0;
    outlines.forEach((points, k) => {
      const color = polygons[k].color === '#ffffff' ? null : new Color(polygons[k].color);
      for (let i = 1; i < points.length - 1; i++) {
        const corners = new Triangle(new Vector3(...points[0]), new Vector3(...points[i]), new Vector3(...points[i + 1]));
        if (corners.getArea() < 1e-9) continue;
        volume += corners.a.dot(new Vector3().crossVectors(corners.b, corners.c));
        this.facets.push({ corners, normals: [normals[k][0], normals[k][i], normals[k][i + 1]], color });
      }
    });
    // 면을 도는 방향이 통째로 뒤집혀 있어도 바깥을 보게 한다
    if (volume < 0) for (const n of new Set(normals.flat())) n.negate();
  }

  closest(p: Vector3): Contact {
    let best = this.facets[0];
    let least = Infinity;
    const near = new Vector3();
    const point = new Vector3();
    for (const facet of this.facets) {
      facet.corners.closestPointToPoint(p, near);
      const d = near.distanceToSquared(p);
      if (d < least) {
        least = d;
        best = facet;
        point.copy(near);
      }
    }
    const weights = best.corners.getBarycoord(point, new Vector3()) ?? new Vector3(1, 0, 0);
    const [a, b, c] = best.normals;
    const normal = new Vector3().addScaledVector(a, weights.x).addScaledVector(b, weights.y).addScaledVector(c, weights.z).normalize();
    const distance = Math.sqrt(least) * (near.subVectors(p, point).dot(normal) < 0 ? -1 : 1);
    return { point, normal, color: best.color, distance };
  }
}
