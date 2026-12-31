import { MathUtils } from 'three';
import { roomClock } from './runtime';

/** 눌렸을 때 놀라 있는 시간(초). 머리 옆에 노란 줄이 뜬다 */
const STARTLE = 0.6;
/** 팔을 들고 내리는 시간과 한 번 흔드는 시간(초) */
const LIFT = 0.34;
const SWING = 0.44;
const SWINGS = 3;
const TOTAL = STARTLE + LIFT + SWING * SWINGS + LIFT;

/**
 * 다 든 팔의 자세. 위팔은 옆으로 들고, 팔꿈치를 굽혀 아래팔을 세우고, 손바닥이 앞을 보게 손목을 돌린다.
 * 팔이 짧고 머리가 커서, 손이 머리카락에 묻히지 않게 조금 늘인다.
 */
const SHOULDER = -1.1;
const ELBOW_BEND = 0.98;
const TWIST = 1.5;
const FORWARD = 0.42;
const STRETCH = 0.32;
/** 아래팔이 좌우로 흔들리는 폭 */
const SWAY = 0.34;

let since = -100;

/** 주인공을 눌러 인사하게 한다. 이미 인사하는 중이면 끝까지 마저 한다 */
export const greet = () => {
  if (!isGreeting()) since = roomClock.now;
};
export const stopGreeting = () => {
  since = -100;
};
export const isGreeting = () => roomClock.now - since < TOTAL;
export const isStartled = () => roomClock.now - since < STARTLE;

/** 흔드는 팔의 자세. 매 프레임 같은 객체를 고쳐 쓴다. lift는 팔을 든 정도(0~1), bend와 twist는 팔꿈치와 손목의 각도다 */
const arm = { x: 0, z: 0, scale: 1, bend: 0, twist: 0, lift: 0 };

/** t는 놀란 표정이 끝난 뒤로 흐른 시간(초)이다 */
export function waveArm(t = roomClock.now - since - STARTLE) {
  const swinging = SWING * SWINGS;
  const left = LIFT * 2 + swinging - t;
  arm.lift = Math.min(MathUtils.smoothstep(t, 0, LIFT), MathUtils.smoothstep(left, 0, LIFT));
  // 위팔이 먼저 올라가고 아래팔이 뒤따라 펴진다. 내릴 때는 거꾸로다
  const fore = Math.min(MathUtils.smoothstep(t, LIFT * 0.25, LIFT * 1.15), MathUtils.smoothstep(left, LIFT * 0.25, LIFT * 1.15));
  const sway = Math.sin((MathUtils.clamp(t - LIFT, 0, swinging) / SWING) * Math.PI * 2) * SWAY;
  arm.x = FORWARD * arm.lift;
  arm.z = SHOULDER * arm.lift;
  arm.bend = (ELBOW_BEND + sway) * fore;
  arm.twist = TWIST * fore;
  arm.scale = 1 + STRETCH * arm.lift;
  return arm;
}
