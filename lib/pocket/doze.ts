import { MathUtils } from 'three';

/** 눈이 감기기 시작하는 때와 다시 뜰 때까지 걸리는 시간(초). 뒤로 갈수록 천천히 오래 감는다 */
const BLINKS = [[0.8, 1], [2.9, 1.4], [5.4, 2]] as const;
/** 한 번 깜빡이는 동안 눈꺼풀이 내려오는 몫과 올라가는 몫 */
const LID_FALL = 0.4;
const LID_RISE = 0.3;
/** 고개를 까딱거리기 시작하는 때, 한 번에 걸리는 시간, 까딱일 때마다 떨구는 깊이 */
const NOD_FROM = 8;
const NOD_SECONDS = 3;
const NOD_DEPTHS = [0.5, 0.75, 1] as const;
/** 한 번 까딱이는 동안 천천히 떨구는 몫. 나머지 동안 느릿하게 든다 */
const NOD_FALL = 0.68;
const CURL_FROM = NOD_FROM + NOD_SECONDS * NOD_DEPTHS.length;
const CURL_SECONDS = 2.6;

/** 졸기 시작해서 잠들기까지 걸리는 시간(초) */
export const DOZE_SECONDS = CURL_FROM + CURL_SECONDS;

/** 동물이 조는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const doze = {
  /** 눈꺼풀. 게슴츠레 뜬 눈에서 거의 감긴 눈을 거쳐 꼭 감는다 */
  eyes: 'sleepy' as 'sleepy' | 'heavy' | 'asleep',
  /** 고개를 떨군 정도 */
  nod: 0,
  /** 몸을 웅크린 정도 */
  curl: 0,
};

/** 졸기 시작한 뒤 지난 시간으로 자세를 정한다. 눈을 깜빡이고, 고개를 까딱이다가, 웅크린다 */
export function dozeAt(age: number) {
  const round = Math.floor((age - NOD_FROM) / NOD_SECONDS);
  const phase = (age - NOD_FROM) / NOD_SECONDS - round;
  const depth = NOD_DEPTHS[round] ?? 0;
  doze.nod = depth * (phase < NOD_FALL ? MathUtils.smoothstep(phase / NOD_FALL, 0, 1) : 1 - MathUtils.smoothstep((phase - NOD_FALL) / (1 - NOD_FALL), 0, 0.9));
  doze.curl = MathUtils.smootherstep(age, CURL_FROM, DOZE_SECONDS);
  let lid = Math.max(MathUtils.smoothstep(doze.nod, 0.05, 0.45), MathUtils.smoothstep(age, CURL_FROM, CURL_FROM + 0.5));
  for (const [from, seconds] of BLINKS) {
    const k = (age - from) / seconds;
    if (k > 0 && k < 1) lid = Math.max(lid, Math.min(1, k / LID_FALL, (1 - k) / LID_RISE));
  }
  doze.eyes = lid < 0.4 ? 'sleepy' : lid < 0.85 ? 'heavy' : 'asleep';
  return doze;
}
