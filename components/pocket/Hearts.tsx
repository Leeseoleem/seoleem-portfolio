'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, Shape, type Group } from 'three';
import { pocketPalette } from '@/lib/pocket/palette';
import { roomClock } from '@/lib/pocket/runtime';

/** 각이 보이는 하트. 폭이 1쯤이다 */
const heart = new Shape();
([[0, -0.5], [0.5, 0.02], [0.5, 0.28], [0.3, 0.44], [0.12, 0.4], [0, 0.24], [-0.12, 0.4], [-0.3, 0.44], [-0.5, 0.28], [-0.5, 0.02]] as const).forEach(([x, y], i) => (i ? heart.lineTo(x, y) : heart.moveTo(x, y)));

const drops = [
  { x: -0.34, delay: 0.1, size: 0.2 },
  { x: 0.36, delay: 0.5, size: 0.26 },
  { x: 0.02, delay: 0.95, size: 0.22 },
] as const;
const RISE_SECONDS = 1.5;

/** 쓰다듬으면 떠오르는 하트 세 개 */
export function Hearts({ at, of }: { at: [number, number, number]; of: { readonly pettedAt: number } }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    const age = roomClock.now - of.pettedAt;
    group.current?.children.forEach((h, i) => {
      const { x, delay, size } = drops[i];
      const k = (age - delay) / RISE_SECONDS;
      h.visible = k > 0 && k < 1;
      h.position.set(x + Math.sin(k * 7) * 0.05, k * 0.6, 0);
      h.scale.setScalar(Math.max(0.001, size * Math.min(1, k * 6, (1 - k) * 4)));
    });
  });
  return (
    <group ref={group} position={at}>
      {drops.map(({ x }) => (
        <mesh key={x} visible={false}>
          <shapeGeometry args={[heart]} />
          <meshBasicMaterial color={pocketPalette.chihuahua.heart} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
