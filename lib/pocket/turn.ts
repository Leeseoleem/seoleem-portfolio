import { MathUtils } from 'three';

/** a에서 b로 도는 가장 짧은 각도 */
export const shortestTurn = (a: number, b: number) => MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI;
