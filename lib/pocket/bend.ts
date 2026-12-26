import { Float32BufferAttribute, MathUtils, Vector3, type BufferGeometry, type Mesh } from 'three';
import type { V } from './faces';
import type { Surface } from './surface';

const X = new Vector3(1, 0, 0);

/**
 * 다리가 통째로 돌지 않고 관절에서 휘게 한다. 몸에 붙은 곳은 그대로 있고, 몸에서 reach만큼 멀어지면 온전히 돈다.
 * 앞뒤로 angle만큼 휜 모양을 하나씩 만들어 두고 swing으로 섞는다. geometry는 관절(pivot)을 원점으로 옮긴 것이다.
 */
export function bendable(geometry: BufferGeometry, host: Surface, pivot: V, angle: number, reach: number) {
  const { position, normal } = geometry.attributes;
  const joint = new Vector3(...pivot);
  const weights = Array.from({ length: position.count }, (_, i) => MathUtils.smoothstep(host.closest(new Vector3().fromBufferAttribute(position, i).add(joint)).distance, 0.004, reach));
  const turned = (from: typeof position, by: number) => {
    const p = new Vector3();
    return new Float32BufferAttribute(weights.flatMap((w, i) => p.fromBufferAttribute(from, i).applyAxisAngle(X, by * w).toArray()), 3);
  };
  geometry.morphAttributes.position = [turned(position, angle), turned(position, -angle)];
  geometry.morphAttributes.normal = [turned(normal, angle), turned(normal, -angle)];
  return geometry;
}

/** 휜 정도를 정한다. 1이면 발이 뒤로, -1이면 앞으로 끝까지 간다 */
export function swing(mesh: Mesh, amount: number) {
  if (!mesh.morphTargetInfluences?.length) mesh.updateMorphTargets();
  const mix = mesh.morphTargetInfluences;
  if (!mix?.length) return;
  mix[0] = Math.max(0, amount);
  mix[1] = Math.max(0, -amount);
}
