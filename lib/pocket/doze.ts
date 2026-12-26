import { MathUtils } from 'three';

/** 눈을 깜빡이는 때와 감고 있는 시간(초). 뒤로 갈수록 오래 감는다 */
const BLINKS = [[0.35, 0.16], [0.95, 0.22], [1.6, 0.42]] as const;
/** 고개를 까딱거리기 시작하는 때, 한 번에 걸리는 시간, 까딱일 때마다 떨구는 깊이 */
const NOD_FROM = 2.3;
const NOD_SECONDS = 1.25;
const NOD_DEPTHS = [0.5, 0.75, 1] as const;
/** 한 번 까딱이는 동안 천천히 떨구는 몫. 나머지 짧은 동안 퍼뜩 든다 */
const NOD_FALL = 0.74;
const CURL_FROM = NOD_FROM + NOD_SECONDS * NOD_DEPTHS.length;
const CURL_SECONDS = 1.3;

/** 졸기 시작해서 잠들기까지 걸리는 시간(초) */
export const DOZE_SECONDS = CURL_FROM + CURL_SECONDS;

/** 동물이 조는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const doze = {
  /** 눈을 감았는지 */
  shut: false,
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
  doze.nod = depth * (phase < NOD_FALL ? MathUtils.smoothstep(phase / NOD_FALL, 0, 1) : 1 - MathUtils.smoothstep((phase - NOD_FALL) / (1 - NOD_FALL), 0, 0.7));
  doze.curl = MathUtils.smootherstep(age, CURL_FROM, DOZE_SECONDS);
  doze.shut = BLINKS.some(([from, seconds]) => age > from && age < from + seconds) || doze.nod > 0.3 || age > CURL_FROM;
  return doze;
}
