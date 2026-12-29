import { Color, MathUtils, Vector3, type BufferGeometry } from 'three';
import { ARM_FROM, ARM_TO, ELBOW, ELBOW_SOFT, mirrorArm, pivots } from './avatar';
import { pocketPalette } from './palette';

/**
 * 흔드는 팔을 팔꿈치에서 굽히고 손을 돌린다. 팔을 쪼개지 않고 점을 옮겨서 이음매가 없다.
 * bend는 팔꿈치를 바깥쪽으로 굽힌 각도, twist는 앞을 보던 엄지를 바깥으로 돌린 각도다.
 * 소매는 굽히기만 한다. 같이 비틀면 꽈배기처럼 꼬인다. 손은 소맷부리 안에서 통째로 돈다.
 */
export function makeArmBender(geometry: BufferGeometry) {
  const { position, normal, color } = geometry.attributes;
  const points = position.array.slice();
  const normals = normal.array.slice();
  // 살색인 점이 손이다
  const skin = new Color(pocketPalette.me.skin);
  const isHand = Array.from({ length: color.count }, (_, i) => Math.abs(color.getX(i) - skin.r) + Math.abs(color.getZ(i) - skin.b) < 0.01);
  const from = new Vector3(...mirrorArm(ARM_FROM)).sub(new Vector3(...pivots.armR));
  const along = new Vector3(...mirrorArm(ARM_TO)).sub(new Vector3(...mirrorArm(ARM_FROM))).normalize();
  const elbow = from.clone().addScaledVector(along, ELBOW);
  const front = new Vector3(0, 0, 1);
  const p = new Vector3();
  const n = new Vector3();

  return (bend: number, twist: number) => {
    for (let i = 0; i < position.count; i++) {
      p.fromArray(points, i * 3).sub(elbow);
      n.fromArray(normals, i * 3);
      const t = p.dot(along);
      if (isHand[i]) {
        p.applyAxisAngle(along, twist);
        n.applyAxisAngle(along, twist);
      }
      const fold = -bend * MathUtils.smoothstep(t, -ELBOW_SOFT, ELBOW_SOFT);
      p.applyAxisAngle(front, fold).add(elbow);
      n.applyAxisAngle(front, fold);
      position.setXYZ(i, p.x, p.y, p.z);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
}
