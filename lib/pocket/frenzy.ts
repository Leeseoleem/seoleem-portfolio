import { MathUtils } from 'three';

/** 제자리에서 방방 뛰는 시간, 전속력이 되기까지, 전속력으로 도는 시간, 느려지는 시간, 헥헥거리며 숨을 고르는 시간(초) */
const LEAP_SECONDS = 1.3;
const RAMP_SECONDS = 0.7;
const RUN_SECONDS = 4.2;
const SLOW_SECONDS = 3.8;
export const PANT_SECONDS = 4;
/** 제자리에서 뛰는 횟수와, 한 바퀴를 도는 동안의 걸음 수 */
const LEAPS = 2;
const STRIDES = 2;
/** 가장 빠를 때 1초에 도는 각도(라디안) */
const TOP_SPEED = 11.5;

/** 제자리에서 뛰기를 마치고 달리기 시작하는 때(초) */
export const SPIN_FROM = LEAP_SECONDS;
const SPIN_SECONDS = RAMP_SECONDS + RUN_SECONDS + SLOW_SECONDS;
/** 다 돌고 앉아 헥헥거리기 시작하는 때(초) */
export const PANT_FROM = SPIN_FROM + SPIN_SECONDS;
export const FRENZY_SECONDS = PANT_FROM + PANT_SECONDS;

/** 한 번 뛰는 동안 공중에 떠 있는 몫. 나머지는 바닥을 딛고 웅크렸다 편다 */
const AIR = 0.58;

/** 한 번 뛰는 동안의 몸. 매 프레임 같은 객체를 고쳐 쓴다 */
export const bound = {
  /** 떠오른 높이. 던진 공처럼 오르내린다 */
  up: 0,
  /** 바닥을 디디며 몸이 눌린 정도 */
  squash: 0,
};

/** phase는 뛴 횟수다. 정수일 때 발을 구른다 */
export function boundAt(phase: number) {
  const at = phase - Math.floor(phase);
  const x = at / AIR;
  bound.up = x < 1 ? 4 * x * (1 - x) : 0;
  bound.squash = x < 1 ? 0 : Math.sin(((at - AIR) / (1 - AIR)) * Math.PI);
  return bound;
}

/** 너무 기뻐 날뛰는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const frenzy = {
  /** 아직 서서 뛰거나 도는 중인지. 아니면 앉아서 숨을 고른다 */
  standing: true,
  /** 지금까지 돈 각도 */
  angle: 0,
  /** 도는 빠르기. 0이면 멈췄고 1이면 전속력이다 */
  speed: 0,
  /** 떠오른 높이와 몸이 눌린 정도 */
  up: 0,
  squash: 0,
  /** 앞으로 숙인 정도. 뛰어오를 때는 음수로 고개가 들린다 */
  pitch: 0,
  /** 다리를 앞뒤로 뻗은 정도. 음수면 배 밑으로 모은 것이다 */
  stretch: 0,
  /** 숨이 찬 정도. 다 돌고 나서 1에서 0으로 가라앉는다 */
  pant: 0,
};

/** 날뛰기 시작한 뒤 지난 시간으로 정한다. 제자리에서 방방 뛰다가, 빙글빙글 달리고, 점점 느려져 앉아서 헥헥거린다 */
export function frenzyAt(age: number) {
  const run = MathUtils.clamp(age - SPIN_FROM, 0, SPIN_SECONDS);
  const ramp = Math.min(run, RAMP_SECONDS);
  const flat = MathUtils.clamp(run - RAMP_SECONDS, 0, RUN_SECONDS);
  const slowed = Math.max(0, run - RAMP_SECONDS - RUN_SECONDS);
  frenzy.standing = age < PANT_FROM;
  frenzy.speed = (ramp / RAMP_SECONDS) * (1 - slowed / SLOW_SECONDS);
  frenzy.angle = TOP_SPEED * (ramp ** 2 / (2 * RAMP_SECONDS) + flat + slowed - slowed ** 2 / (2 * SLOW_SECONDS));
  frenzy.pant = frenzy.standing ? 0 : Math.max(0, 1 - (age - PANT_FROM) / PANT_SECONDS);

  const leaping = age < SPIN_FROM;
  // 제자리에서는 먼저 웅크렸다가 뛴다. 달릴 때의 걸음은 돈 각도에 맞춰 함께 느려진다
  const phase = leaping ? AIR + (age / LEAP_SECONDS) * LEAPS : (frenzy.angle / (Math.PI * 2)) * STRIDES + AIR;
  const { up, squash } = boundAt(phase);
  const swing = Math.cos(phase * Math.PI * 2);
  const effort = leaping ? 1 : Math.sqrt(frenzy.speed);
  frenzy.up = up * (leaping ? 1.9 : effort);
  frenzy.squash = squash * effort;
  frenzy.pitch = -swing * (leaping ? 0.16 : 0.2 * effort);
  frenzy.stretch = swing * (leaping ? 0.45 : effort);
  return frenzy;
}
