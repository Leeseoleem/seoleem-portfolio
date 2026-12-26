import { MathUtils } from 'three';
import { CUSHION_AT, RACCOON_AT, type AnimalId, type ThingId } from './layout';

/** 말을 걸었을 때 카메라가 비출 자리와 방향. w, h는 화면에 꼭 들어와야 하는 크기다 */
interface Closeup {
  at: readonly [number, number, number];
  w: number;
  h: number;
  yaw: number;
  pitch: number;
  /** 캐릭터가 서 있는 방향. 이쪽으로 돌면 캐릭터의 등이 상대를 가린다 */
  blocked?: number;
}

const closeups: Record<ThingId, Closeup> = {
  monitor: { at: [-1.42, 1.28, -2.25], w: 1.5, h: 1.25, yaw: 0.16, pitch: 0.2 },
  notebook: { at: [1.15, 1.18, -2.2], w: 1.15, h: 1.35, yaw: 0.14, pitch: 0.14 },
  docs: { at: [3.06, 1.44, -2.48], w: 1.05, h: 1.0, yaw: 0.08, pitch: 0.2 },
  phone: { at: [-3.52, 0.98, -0.75], w: 0.75, h: 0.95, yaw: 1.32, pitch: 0.2 },
  raccoon: { at: [RACCOON_AT[0], 0.62, RACCOON_AT[1]], w: 1.7, h: 1.35, yaw: 0.36, pitch: 0.2 },
  chihuahua: { at: [CUSHION_AT[0], 1.0, CUSHION_AT[2]], w: 1.6, h: 1.2, yaw: 0.36, pitch: 0.24 },
};

/** 캐릭터가 선 방향에서 이만큼 돌아간 곳에서 찍는다. 직각을 넘기면 캐릭터가 동물보다 뒤로 물러나 작게 보인다 */
const BEHIND = 1.95;
/** 동물을 비출 때 카메라가 놓일 수 있는 방향. 벽 뒤로 넘어가지 않는다 */
const SIDE_YAW = [-0.7, 1.35] as const;

export const isAnimal = (id: ThingId): id is AnimalId => id === 'raccoon' || id === 'chihuahua';

/** 물건은 정해 둔 방향에서, 동물은 캐릭터와 나란히 보이는 옆쪽에서 비춘다 */
export function closeupOf(id: ThingId, x: number, z: number): Closeup {
  const base = closeups[id];
  if (!isAnimal(id)) return base;
  const [ax, ay, az] = base.at;
  const line = Math.atan2(x - ax, z - az);
  const sides = [line + BEHIND, line - BEHIND].map((a) => Math.atan2(Math.sin(a), Math.cos(a)));
  const yaw = MathUtils.clamp(Math.abs(sides[0] - base.yaw) < Math.abs(sides[1] - base.yaw) ? sides[0] : sides[1], ...SIDE_YAW);
  // 동물을 주인공으로 두고 캐릭터는 옆에 걸치게 한다
  return { ...base, at: [ax + (x - ax) * 0.16, ay, az + (z - az) * 0.16], yaw, blocked: line };
}
