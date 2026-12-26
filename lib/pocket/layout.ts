import type { ZoomTarget } from '@/stores/useDeskStore';

/** 방의 치수와 배치. 그리는 쪽과 부딪힘, 길 찾기가 같은 숫자를 본다 */
export const ROOM_W = 8;
export const ROOM_D = 6;
export const WALL_H = 3;

export type Point = readonly [x: number, z: number];

export type AnimalId = 'raccoon' | 'chihuahua';

/** 눌러서 반응하는 것. 물건의 id는 기존 책상의 확대 대상과 같다 */
export type ThingId = ZoomTarget | AnimalId;

/** 앞에 서면 표시가 켜지고(물건은 테두리, 동물은 말풍선), 누르면 반응하는 것 */
interface Thing<Id extends ThingId> {
  id: Id;
  /** 메뉴와 안내에 쓰는 이름 */
  label: string;
  /** 눌렀을 때 하는 일 */
  action: string;
  /** 멀리서 눌렀을 때 걸어가 서는 자리 */
  stand: Point;
  /** 물건을 감싸는 상자. 누른 자리와 가까운 정도를 이것으로 잰다 */
  center: readonly [number, number, number];
  size: readonly [number, number, number];
}

/** 열어 볼 수 있는 물건 */
export type Spot = Thing<ZoomTarget>;

export const spots: readonly Spot[] = [
  {
    id: 'monitor',
    label: '프로젝트',
    action: '보기',
    stand: [-1.35, -0.95],
    center: [-1.35, 0.95, -2.35],
    size: [2.1, 1.9, 1.2],
  },
  {
    id: 'notebook',
    label: '디자인',
    action: '보기',
    stand: [1.15, -1.05],
    center: [1.15, 0.95, -2.3],
    size: [1.2, 1.9, 1],
  },
  {
    id: 'docs',
    label: '이력서',
    action: '보기',
    stand: [3.0, -1.35],
    center: [3.0, 0.95, -2.5],
    size: [1.1, 1.9, 0.9],
  },
  {
    id: 'phone',
    label: '연락',
    action: '보기',
    stand: [-2.45, -0.75],
    center: [-3.55, 0.6, -0.75],
    size: [0.9, 1.3, 0.9],
  },
];

export const PLAYER_RADIUS = 0.24;
/** 침대에서 내려와 서는 자리. 치와와에게 바로 손이 닿지 않을 만큼 떨어져 있다 */
export const PLAYER_START: Point = [-1.7, 1.06];
export const WALK_SPEED = 2.6;
/** 너구리가 자는 자리 */
export const RACCOON_AT: Point = [1.8, 1.7];

/** 침대 위 방석의 자리. [x, 이불 윗면의 높이, z] */
export const CUSHION_AT = [-2.95, 0.58, 1.95] as const;

export const things: readonly Thing<ThingId>[] = [
  ...spots,
  { id: 'raccoon', label: '너구리에게', action: '말 걸기', stand: [1.1, 1.45], center: [RACCOON_AT[0], 0.35, RACCOON_AT[1]], size: [0.8, 0.8, 0.7] },
  { id: 'chihuahua', label: '치와와에게', action: '말 걸기', stand: [-2.0, 1.95], center: [CUSHION_AT[0], 0.95, CUSHION_AT[2]], size: [0.75, 0.8, 0.75] },
];

export const findThing = (id: ThingId) => things.find((thing) => thing.id === id);

/** 물건의 가장자리에서 이 거리 안에 들어오면 앞에 선 것으로 본다 */
const REACH = 0.85;

/** 지금 자리에서 손이 닿는 것 가운데 가장 가까운 것 */
export function nearestThing(x: number, z: number): ThingId | null {
  let found: ThingId | null = null;
  let best = REACH;
  for (const { id, center, size } of things) {
    const dx = Math.max(0, Math.abs(x - center[0]) - size[0] / 2);
    const dz = Math.max(0, Math.abs(z - center[2]) - size[2] / 2);
    const distance = Math.hypot(dx, dz);
    if (distance < best) {
      best = distance;
      found = id;
    }
  }
  return found;
}

/** 못 지나가는 자리. 가운데와 반폭이다 */
interface Block {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

const blocks: readonly Block[] = [
  { x: -1.35, z: -2.4, halfW: 1.05, halfD: 0.55 }, // 책상
  { x: -0.4, z: -1.35, halfW: 0.28, halfD: 0.28 }, // 의자
  { x: 1.15, z: -2.3, halfW: 0.55, halfD: 0.45 }, // 이젤
  { x: 3.0, z: -2.55, halfW: 0.55, halfD: 0.4 }, // 서류함
  { x: -3.55, z: -0.75, halfW: 0.4, halfD: 0.4 }, // 협탁
  { x: -3.15, z: 1.35, halfW: 0.8, halfD: 1.4 }, // 침대
  { x: -3.5, z: -2.5, halfW: 0.25, halfD: 0.25 }, // 스탠드
  { x: 3.5, z: 2.3, halfW: 0.35, halfD: 0.35 }, // 화분
  { x: RACCOON_AT[0], z: RACCOON_AT[1], halfW: 0.35, halfD: 0.3 }, // 너구리
];

export function canStand(x: number, z: number): boolean {
  if (Math.abs(x) > ROOM_W / 2 - PLAYER_RADIUS || Math.abs(z) > ROOM_D / 2 - PLAYER_RADIUS) return false;
  return !blocks.some((b) => Math.abs(x - b.x) < b.halfW + PLAYER_RADIUS && Math.abs(z - b.z) < b.halfD + PLAYER_RADIUS);
}
