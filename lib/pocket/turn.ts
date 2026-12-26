import { MathUtils } from 'three';

/** a에서 b로 도는 가장 짧은 각도 */
export const shortestTurn = (a: number, b: number) => MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI;

/** 말을 걸었을 때와 그냥 쳐다볼 때, 화면 쪽에서 돌아설 수 있는 가장 큰 각도. 더 돌면 등만 보인다 */
const TALK_TURN = 0.7;
const LOOK_TURN = 1.05;

/** 동물이 캐릭터를 돌아보는 방향. 카메라 쪽(yaw)을 기준으로 얼굴이 보이는 만큼만 돈다 */
export function glanceYaw(yaw: number, toPlayer: number, talking: boolean) {
  const limit = talking ? TALK_TURN : LOOK_TURN;
  return yaw + MathUtils.clamp(shortestTurn(yaw, toPlayer), -limit, limit);
}
