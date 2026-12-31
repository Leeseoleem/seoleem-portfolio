'use client';

import type { Ref } from 'react';
import type { Group } from 'three';
import { Box } from './Soft';

/** 머리 옆에서 튀는 세 줄. 보이고 숨기는 것은 쓰는 쪽이 정한다 */
export function Sparks({ ref, at, color }: { ref: Ref<Group>; at: [number, number, number]; color: string }) {
  return (
    <group ref={ref} visible={false} position={at}>
      {[0.35, 0.8, 1.25].map((a) => (
        <Box key={a} at={[-Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0]} size={[0.1, 0.032, 0.02]} turn={[0, 0, -a]} color={color} glow />
      ))}
    </group>
  );
}
