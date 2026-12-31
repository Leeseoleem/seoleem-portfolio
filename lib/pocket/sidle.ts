import { MathUtils } from 'three';

/** 일어서는 시간, 발을 디디며 도는 시간, 다시 앉는 시간(초) */
const RISE_SECONDS = 0.16;
const WALK_SECONDS = 1.2;
const SIT_SECONDS = 0.18;
export const SIDLE_SECONDS = RISE_SECONDS + WALK_SECONDS + SIT_SECONDS;
/** 도는 동안 내딛는 걸음 수. 대각선의 두 발씩 번갈아 든다 */
const STEPS = 6;

/** 토라져 등을 돌렸던 동물이 걸어서 돌아앉는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const sidle = {
  /** 몸이 돌아선 정도. 1이면 다 돌았다 */
  turned: 0,
  /** 네 발로 서 있는지 */
  standing: false,
  /** 발을 든 정도. 양수와 음수는 서로 다른 대각선의 두 발이다 */
  step: 0,
  /** 일어서고 앉을 때 몸이 눌리는 정도 */
  squash: 0,
  /** 지금까지 디딘 걸음 수. 바뀔 때 소리를 낸다 */
  count: 0,
};

/** age는 돌아앉기 시작한 뒤 지난 시간(초)이다 */
export function sidleAt(age: number) {
  const walk = MathUtils.clamp((age - RISE_SECONDS) / WALK_SECONDS, 0, 1);
  const left = SIDLE_SECONDS - age;
  sidle.turned = MathUtils.smoothstep(walk, 0, 1) * 0.5 + walk * 0.5;
  sidle.standing = age > RISE_SECONDS / 2 && left > SIT_SECONDS / 2;
  sidle.step = Math.sin(walk * STEPS * Math.PI);
  sidle.squash = Math.max(1 - Math.abs(age / (RISE_SECONDS / 2) - 1), 1 - Math.abs(left / (SIT_SECONDS / 2) - 1), 0);
  sidle.count = Math.floor(walk * STEPS);
  return sidle;
}
