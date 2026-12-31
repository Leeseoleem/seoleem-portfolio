import { MathUtils } from 'three';

/** 움찔 물러나는 데, 굳어 있는 데, 풀리는 데 걸리는 시간(초) */
const SNAP = 0.07;
const HOLD = 0.32;
const EASE = 0.4;

/** 놀라 움찔하는 모습. 매 프레임 같은 객체를 고쳐 쓴다 */
export const flinch = {
  /** 몸을 움츠리며 뒤로 물러난 정도 */
  recoil: 0,
  /** 부르르 떠는 정도. 좌우로 오간다 */
  shake: 0,
  /** 발이 바닥에서 뜬 정도 */
  hop: 0,
};

/** 놀란 뒤 지난 시간으로 정한다. 확 움츠러들어 잠깐 굳었다가 천천히 풀린다. 놀라지 않았으면 Infinity를 준다 */
export function flinchAt(shock: number) {
  flinch.recoil = MathUtils.smoothstep(shock, 0, SNAP) * (1 - MathUtils.smoothstep(shock, SNAP + HOLD, SNAP + HOLD + EASE));
  flinch.shake = shock > SNAP && flinch.recoil > 0 ? Math.sin(shock * 62) * flinch.recoil : 0;
  flinch.hop = Math.sin(MathUtils.clamp(shock / 0.2, 0, 1) * Math.PI);
  return flinch;
}
