import { MathUtils } from 'three';
import { roomClock } from './runtime';

/** 눌렸을 때 놀라 있는 시간(초). 머리 옆에 노란 줄이 뜬다 */
const STARTLE = 0.6;
/** 팔을 들고 내리는 시간과 한 번 흔드는 시간(초) */
const LIFT = 0.22;
const SWING = 0.44;
const SWINGS = 3;
const TOTAL = STARTLE + LIFT + SWING * SWINGS + LIFT;

/** 든 팔의 각도와 흔드는 폭. 팔이 짧고 머리가 커서, 머리카락에 묻히지 않게 바깥 앞쪽으로 들고 조금 늘인다 */
const RAISED = -1.68;
const SWAY = 0.38;
const FORWARD = 0.6;
const STRETCH = 0.25;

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

/** 흔드는 팔의 각도. 매 프레임 같은 객체를 고쳐 쓴다. lift는 팔을 든 정도(0~1)다 */
const arm = { x: 0, z: 0, scale: 1, lift: 0 };

export function waveArm() {
  const t = roomClock.now - since - STARTLE;
  const swinging = SWING * SWINGS;
  arm.lift = MathUtils.smoothstep(t, 0, LIFT) * (1 - MathUtils.smoothstep(t, LIFT + swinging, LIFT * 2 + swinging));
  const sway = Math.sin((MathUtils.clamp(t - LIFT, 0, swinging) / SWING) * Math.PI * 2) * SWAY;
  arm.x = FORWARD * arm.lift;
  arm.z = (RAISED + sway) * arm.lift;
  arm.scale = 1 + STRETCH * arm.lift;
  return arm;
}
