import { Vector3 } from 'three';

type V = readonly [number, number, number];

/** 명암을 잇는 방법. crease보다 더 꺾인 모서리는 각을 남기고, amount만큼만 둥글게 보이게 한다 */
export interface Softness {
  /** 이보다 적게 꺾인 이웃 면끼리만 명암을 잇는다(도) */
  crease: number;
  /** 0이면 면마다 평평하고, 1이면 이음매가 완전히 사라진다 */
  amount: number;
}

/** 같은 자리로 볼 꼭짓점의 간격 */
const WELD = 2000;
const keyOf = ([x, y, z]: V) => `${Math.round(x * WELD)},${Math.round(y * WELD)},${Math.round(z * WELD)}`;

const u = new Vector3();
const v = new Vector3();

/** 다각형 하나의 방향. 길이는 넓이에 비례한다. 살짝 뒤틀린 사각형도 한 방향으로 보아 대각선이 드러나지 않는다 */
function facing(points: readonly V[]) {
  const normal = new Vector3();
  const [ox, oy, oz] = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    u.set(points[i][0] - ox, points[i][1] - oy, points[i][2] - oz);
    v.set(points[i + 1][0] - ox, points[i + 1][1] - oy, points[i + 1][2] - oz);
    normal.add(u.cross(v));
  }
  return normal;
}

/**
 * 좌우를 뒤집어 만든 면은 도는 방향이 반대다. 변을 맞댄 면끼리 도는 방향이 같아지도록 뒤집을 면을 고른다.
 * 결과는 면마다 뒤집을지 여부다.
 */
export function windingsOf(polygons: readonly (readonly V[])[]): boolean[] {
  const edges = new Map<string, { polygon: number; forward: boolean }[]>();
  const sides = polygons.map((points, polygon) => {
    const keys = points.map(keyOf);
    return keys.flatMap((a, i) => {
      const b = keys[(i + 1) % keys.length];
      if (a === b) return [];
      const forward = a < b;
      const edge = forward ? `${a}|${b}` : `${b}|${a}`;
      const users = edges.get(edge) ?? [];
      users.push({ polygon, forward });
      edges.set(edge, users);
      return [{ edge, forward }];
    });
  });
  const flipped: (boolean | undefined)[] = polygons.map(() => undefined);
  for (let start = 0; start < polygons.length; start++) {
    if (flipped[start] !== undefined) continue;
    flipped[start] = false;
    const queue = [start];
    for (let here = queue.pop(); here !== undefined; here = queue.pop()) {
      for (const { edge, forward } of sides[here]) {
        const users = edges.get(edge) ?? [];
        // 셋 이상이 만나는 변은 어느 쪽이 이웃인지 알 수 없어 건너뛴다
        if (users.length !== 2) continue;
        for (const other of users) {
          if (flipped[other.polygon] !== undefined) continue;
          flipped[other.polygon] = (forward === other.forward) !== flipped[here];
          queue.push(other.polygon);
        }
      }
    }
  }
  return flipped.map(Boolean);
}

/** 다각형마다 꼭짓점의 방향을 정한다 */
export function softNormals(polygons: readonly (readonly V[])[], { crease, amount }: Softness): Vector3[][] {
  const limit = Math.cos((crease * Math.PI) / 180);
  const areas = polygons.map(facing);
  const flats = areas.map((n) => n.clone().normalize());
  const corners = new Map<string, number[]>();
  polygons.forEach((points, i) => {
    for (const key of new Set(points.map(keyOf))) {
      const users = corners.get(key) ?? [];
      users.push(i);
      corners.set(key, users);
    }
  });
  return polygons.map((points, i) =>
    points.map((p) => {
      const round = new Vector3();
      for (const other of corners.get(keyOf(p)) ?? []) if (flats[i].dot(flats[other]) >= limit) round.add(areas[other]);
      if (round.lengthSq() < 1e-16) return flats[i].clone();
      return round.normalize().multiplyScalar(amount).addScaledVector(flats[i], 1 - amount).normalize();
    }),
  );
}
