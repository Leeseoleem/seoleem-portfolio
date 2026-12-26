import { MathUtils } from 'three';
import type { Mood } from './avatar';
import { PLAYER_START } from './layout';

/** 자는 동안과 일어나 내려오는 동안의 자세. 매 프레임 같은 객체를 고쳐 쓴다 */
export interface WakePose {
  x: number;
  y: number;
  z: number;
  /** 누우면 -90도, 서거나 앉으면 0 */
  pitch: number;
  yaw: number;
  /** 다리와 팔을 앞으로 든 각도 */
  legs: number;
  arms: number;
  /** 고개를 더 숙인 각도 */
  nod: number;
  mood: Mood;
  /** 착지할 때 눌리는 정도 */
  squash: number;
}

/** 베개를 벤 자리. 발은 방석에 닿지 않게 벽 쪽에 붙인다 */
const LYING = { x: -3.4, y: 0.78, z: 1.82 };
const LIE_LEGS = 0.16;
const SITTING = { x: -3.4, y: 0.2, z: 1.02 };
const EDGE = { x: -2.62, y: 0.2, z: 1.06 };

/** 단계가 끝나는 때(초). 잠, 눈뜸, 일어나 앉음, 기지개, 걸터앉음, 내려옴, 착지 */
const at = { sleep: 1.7, open: 2.3, sit: 3.0, stretch: 4.1, edge: 4.7, hop: 5.15, land: 5.5 } as const;
export const WAKE_SECONDS = at.land;

/** 방에 처음 들어왔을 때 한 번만 흐르는 시간 */
export const waking = { t: 0, done: false };

export const wakePose: WakePose = { ...LYING, pitch: -Math.PI / 2, yaw: 0, legs: LIE_LEGS, arms: 0, nod: 0, mood: 'asleep', squash: 0 };

/** 자는 동안 카메라를 침대 옆으로 돌려 두는 각도. 앞에서 보면 치와와에게 가린다 */
export const SIDE_VIEW = 0.72;

const between = (t: number, from: number, to: number) => MathUtils.smootherstep(t, from, to);

export function poseAt(t: number): WakePose {
  const p = wakePose;
  const sit = between(t, at.open, at.sit);
  const edge = between(t, at.stretch, at.edge);
  const hop = MathUtils.clamp((t - at.edge) / (at.hop - at.edge), 0, 1);
  p.x = MathUtils.lerp(MathUtils.lerp(LYING.x, EDGE.x, edge), PLAYER_START[0], hop);
  p.z = MathUtils.lerp(MathUtils.lerp(MathUtils.lerp(LYING.z, SITTING.z, sit), EDGE.z, edge), PLAYER_START[1], hop);
  p.y = MathUtils.lerp(MathUtils.lerp(LYING.y, SITTING.y, sit) + Math.sin(edge * Math.PI) * 0.06, 0, hop) + Math.sin(hop * Math.PI) * 0.34;
  p.pitch = (-Math.PI / 2) * (1 - sit);
  p.yaw = (Math.PI / 2) * edge;
  // 누워 있을 때는 다리를 이불에 붙인다
  p.legs = (LIE_LEGS * (1 - sit) - 1.5 * sit) * (1 - hop);
  // 두 팔을 번쩍 들어 기지개를 켜고, 뛰어내릴 때는 살짝 벌린다
  const stretch = between(t, at.sit, at.sit + 0.35) * (1 - between(t, at.stretch - 0.35, at.stretch));
  p.arms = -2.9 * stretch - 0.9 * Math.sin(hop * Math.PI);
  p.nod = -0.18 * stretch + 0.16 * Math.sin(sit * Math.PI);
  p.mood = t < at.sleep || stretch > 0.5 ? 'asleep' : t < at.sit + 0.35 ? 'bored' : 'plain';
  p.squash = t > at.hop ? Math.sin(MathUtils.clamp((t - at.hop) / (at.land - at.hop), 0, 1) * Math.PI) * 0.14 : 0;
  return p;
}

/** 카메라가 볼 자리(z). 누워 있을 때는 발이 아니라 얼굴 쪽을 본다 */
export const focusZ = (p: WakePose) => MathUtils.lerp(p.z, 0.75, p.pitch / (-Math.PI / 2));

/** 지금 카메라를 옆으로 돌려 둘 각도. 침대에서 내려오는 동안 0으로 돌아간다 */
export const sideViewAt = (t: number) => SIDE_VIEW * (1 - between(t, at.stretch, at.land));

/** 캐릭터가 눈을 뜨기 전인지. 잠꼬대 글자를 띄울 때 본다 */
export const isAsleep = () => waking.t < at.sleep;

/** 치와와가 아직 웅크려 자고 있을 때인지. 캐릭터가 몸을 일으키는 기척에 깬다 */
export const isDogAsleep = () => waking.t < at.sit - 0.25;
