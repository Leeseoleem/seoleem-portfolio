/** 전속력으로 도는 시간, 점점 느려지는 시간, 헥헥거리며 숨을 고르는 시간(초) */
const RUN_SECONDS = 5;
const SLOW_SECONDS = 4;
const PANT_SECONDS = 4;
/** 가장 빠를 때 1초에 도는 각도(라디안) */
const TOP_SPEED = 15;

const SPIN_SECONDS = RUN_SECONDS + SLOW_SECONDS;
export const FRENZY_SECONDS = SPIN_SECONDS + PANT_SECONDS;

/** 너무 기뻐 날뛰는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const frenzy = {
  /** 지금까지 돈 각도 */
  angle: 0,
  /** 도는 빠르기. 0이면 멈췄고 1이면 전속력이다 */
  speed: 0,
  /** 숨이 찬 정도. 다 돌고 나서 1에서 0으로 가라앉는다 */
  pant: 0,
};

/** 날뛰기 시작한 뒤 지난 시간으로 정한다. 빙글빙글 돌다가, 점점 느려지고, 앉아서 헥헥거린다 */
export function frenzyAt(age: number) {
  const slowed = Math.min(SLOW_SECONDS, Math.max(0, age - RUN_SECONDS));
  frenzy.speed = 1 - slowed / SLOW_SECONDS;
  frenzy.angle = TOP_SPEED * (Math.min(age, RUN_SECONDS) + slowed - slowed ** 2 / (2 * SLOW_SECONDS));
  frenzy.pant = age < SPIN_SECONDS ? 0 : Math.max(0, 1 - (age - SPIN_SECONDS) / PANT_SECONDS);
  return frenzy;
}
