'use client';

import { useEffect, useMemo, type Ref } from 'react';
import type { Mesh } from 'three';
import { makeShade } from '@/lib/pocket/textures';

/** 캐릭터와 동물의 발밑에 깔리는 둥근 그늘. 가장자리가 부드럽게 사라진다 */
export function FootShade({ ref, size, y, opacity }: { ref?: Ref<Mesh>; size: number; y: number; opacity: number }) {
  const map = useMemo(() => makeShade(true), []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh ref={ref} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}
