import { MathUtils } from 'three';

/** 고개만 돌려 힐끔 보는 시간과, 엉덩이를 들썩이며 돌아앉는 시간(초) */
const PEEK_SECONDS = 0.7;
const SHUFFLE_SECONDS = 1.7;
export const SIDLE_SECONDS = PEEK_SECONDS + SHUFFLE_SECONDS;
/** 나눠 도는 횟수와, 한 번에서 움직이는 몫. 나머지는 멈칫한다 */
const SHUFFLES = 4;
const MOVING = 0.68;
/** 힐끔 볼 때 고개를 돌리는 각도 */
const PEEK = 0.75;

/** 토라져 등을 돌렸던 동물이 슬그머니 돌아앉는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const sidle = {
  /** 몸이 돌아앉은 정도. 1이면 다 돌았다 */
  turned: 0,
  /** 도는 쪽으로 고개를 먼저 돌린 각도 */
  peek: 0,
  /** 엉덩이를 들썩인 높이 */
  hop: 0,
  /** 한 번 들썩일 때마다 좌우로 번갈아 기우는 정도 */
  sway: 0,
  /** 지금까지 들썩인 횟수. 바뀔 때 소리를 낸다 */
  count: 0,
};

/** age는 돌아앉기 시작한 뒤 지난 시간(초)이다 */
export function sidleAt(age: number) {
  const phase = MathUtils.clamp((age - PEEK_SECONDS) / SHUFFLE_SECONDS, 0, 1) * SHUFFLES;
  const done = Math.min(Math.floor(phase), SHUFFLES);
  const step = Math.min(1, (phase - done) / MOVING);
  const lift = Math.sin(step * Math.PI);
  sidle.turned = Math.min(1, (done + MathUtils.smoothstep(step, 0, 1)) / SHUFFLES);
  sidle.peek = PEEK * MathUtils.smoothstep(age, 0, PEEK_SECONDS * 0.6) * (1 - MathUtils.smoothstep(sidle.turned, 0.4, 1));
  sidle.hop = lift;
  sidle.sway = lift * (done % 2 ? -1 : 1);
  sidle.count = phase > 0 ? Math.min(done + 1, SHUFFLES) : 0;
  return sidle;
}
