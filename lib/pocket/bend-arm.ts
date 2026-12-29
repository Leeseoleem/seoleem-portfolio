import { MathUtils, Vector3, type BufferGeometry } from 'three';
import { ARM_FROM, ARM_TO, mirrorArm, pivots } from './avatar';

/** 팔꿈치 자리와 굽는 구간의 반너비. 어깨에서 손목 쪽으로 잰 길이다 */
const ELBOW = 0.125;
const SOFT = 0.055;
/** 손목이 도는 구간의 끝. 어깨에서부터 조금씩 비튼다 */
const TWIST_END = 0.24;

/**
 * 오른팔 한 덩어리를 팔꿈치에서 굽히고 손목을 돌린다. 팔을 따로 쪼개지 않고 점을 옮겨서 이음매가 없다.
 * bend는 팔꿈치를 바깥쪽으로 굽힌 각도, twist는 앞을 보던 엄지를 바깥으로 돌린 각도다. 둘 다 0이면 원래 모양이다.
 */
export function makeArmBender(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes;
  const points = position.array.slice();
  const normals = normal.array.slice();
  const from = new Vector3(...mirrorArm(ARM_FROM)).sub(new Vector3(...pivots.armR));
  const along = new Vector3(...mirrorArm(ARM_TO)).sub(new Vector3(...mirrorArm(ARM_FROM))).normalize();
  const elbow = from.clone().addScaledVector(along, ELBOW);
  const front = new Vector3(0, 0, 1);
  const p = new Vector3();
  const n = new Vector3();
  let straight = true;

  return (bend: number, twist: number) => {
    if (!bend && !twist && straight) return;
    straight = !bend && !twist;
    for (let i = 0; i < position.count; i++) {
      p.fromArray(points, i * 3).sub(from);
      n.fromArray(normals, i * 3);
      const t = p.dot(along);
      const turn = twist * MathUtils.smoothstep(t, 0, TWIST_END);
      p.applyAxisAngle(along, turn).add(from).sub(elbow);
      n.applyAxisAngle(along, turn);
      const fold = -bend * MathUtils.smoothstep(t, ELBOW - SOFT, ELBOW + SOFT);
      p.applyAxisAngle(front, fold).add(elbow);
      n.applyAxisAngle(front, fold);
      position.setXYZ(i, p.x, p.y, p.z);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
}
