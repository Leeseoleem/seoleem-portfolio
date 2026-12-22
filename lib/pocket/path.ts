import { canStand, ROOM_D, ROOM_W, type Point } from './layout';

/** 방을 이 간격의 격자로 나눠 길을 찾는다 */
const CELL = 0.2;
const COLS = Math.round(ROOM_W / CELL) + 1;
const ROWS = Math.round(ROOM_D / CELL) + 1;

const toPoint = (i: number): Point => [(i % COLS) * CELL - ROOM_W / 2, Math.floor(i / COLS) * CELL - ROOM_D / 2];

/** 설 수 있는 격자 가운데 (x, z)에 가장 가까운 칸 */
function nearestCell(x: number, z: number): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < COLS * ROWS; i++) {
    const [px, pz] = toPoint(i);
    const d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bestDistance && canStand(px, pz)) {
      best = i;
      bestDistance = d;
    }
  }
  return best;
}

/** 두 점 사이를 똑바로 걸어갈 수 있는지 */
function isClear(a: Point, b: Point): boolean {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!canStand(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
  }
  return true;
}

/**
 * from에서 to까지 거쳐 갈 점들. 가구를 돌아가야 하므로 똑바로 걷게 하면 모서리에 걸린다.
 * 격자에서 넓이 우선으로 찾은 뒤, 똑바로 갈 수 있는 구간은 한 번에 잇는다.
 * 갈 수 없는 곳(가구 위)을 고르면 가장 가까운 빈 자리로 간다.
 */
export function findPath(from: Point, to: Point): Point[] {
  const goal: Point = canStand(to[0], to[1]) ? to : toPoint(nearestCell(to[0], to[1]));
  if (isClear(from, goal)) return [goal];

  const start = nearestCell(from[0], from[1]);
  const end = nearestCell(goal[0], goal[1]);
  const cameFrom = new Map<number, number>([[start, start]]);
  const queue = [start];
  for (let head = 0; head < queue.length && !cameFrom.has(end); head++) {
    const here = queue[head];
    const col = here % COLS;
    for (const next of [here - COLS, here + COLS, col > 0 ? here - 1 : -1, col < COLS - 1 ? here + 1 : -1]) {
      if (next < 0 || next >= COLS * ROWS || cameFrom.has(next)) continue;
      const [x, z] = toPoint(next);
      if (!canStand(x, z)) continue;
      cameFrom.set(next, here);
      queue.push(next);
    }
  }
  if (!cameFrom.has(end)) return [];

  const cells: Point[] = [goal];
  for (let i = end; i !== start; i = cameFrom.get(i) ?? start) cells.unshift(toPoint(i));

  const path: Point[] = [];
  let here = from;
  for (let i = 0; i < cells.length; ) {
    let far = i;
    for (let j = cells.length - 1; j > i; j--) {
      if (isClear(here, cells[j])) {
        far = j;
        break;
      }
    }
    path.push(cells[far]);
    here = cells[far];
    i = far + 1;
  }
  return path;
}
