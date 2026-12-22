'use client';

import type { Ref } from 'react';
import type { Group } from 'three';
import { Box } from './Soft';

/** 머리 옆에 뜨는 화난 표시. ㄱ자 네 개가 가운데를 비우고 모인다 */
export function AngerMark({ ref, at, color }: { ref: Ref<Group>; at: [number, number, number]; color: string }) {
  return (
    <group ref={ref} visible={false} position={at} rotation={[0, 0, 0.12]}>
      {([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, y]) => (
        <group key={`${x}${y}`} scale={[x, y, 1]}>
          <Box at={[0.04, 0.105, 0]} size={[0.036, 0.11, 0.02]} color={color} glow />
          <Box at={[0.088, 0.04, 0]} size={[0.132, 0.036, 0.02]} color={color} glow />
        </group>
      ))}
    </group>
  );
}
