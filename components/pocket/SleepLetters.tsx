'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group } from 'three';
import { makeSleepLetter } from '@/lib/pocket/raccoon';
import { heading, roomClock } from '@/lib/pocket/runtime';

const letters = [
  { x: 0, y: 0, size: 0.12 },
  { x: 0.16, y: 0.16, size: 0.15 },
  { x: 0.38, y: 0.36, size: 0.21 },
] as const;

/** 자는 동안 머리 위로 떠오르는 z 세 개. 늘 화면 쪽을 본다 */
export function SleepLetters({ at, scale = 1, asleep }: { at: [number, number, number]; scale?: number; asleep: () => boolean }) {
  const group = useRef<Group>(null);
  const letter = useMemo(() => makeSleepLetter(), []);
  useEffect(() => () => letter.dispose(), [letter]);

  useFrame(() => {
    if (!group.current) return;
    group.current.visible = asleep();
    group.current.rotation.y = heading.yaw;
    group.current.children.forEach((z, i) => {
      z.position.y = letters[i].y + Math.sin(roomClock.now * 1.4 - i * 0.8) * 0.03;
    });
  });

  return (
    <group ref={group} position={at} scale={scale}>
      {letters.map(({ x, y, size }) => (
        <mesh key={x} geometry={letter} position={[x, y, 0]} rotation={[-0.4, 0, 0.1]} scale={size}>
          <meshBasicMaterial vertexColors side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
