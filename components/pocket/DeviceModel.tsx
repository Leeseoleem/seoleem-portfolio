'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Material } from 'three';
import { pocketPalette } from '@/lib/pocket/palette';
import { dive } from '@/lib/pocket/runtime';
import { Box, Psx } from './Psx';

const c = pocketPalette.device;

/** 액정의 자리와 크기. 카메라가 이 면을 향해 들어간다 */
export const LCD = { y: 0.16, z: 0.66, w: 1.12, h: 0.94 };

/** 달걀 모양 기기. 액정에는 방을 찍은 그림이 나온다 */
export function DeviceModel({ lcdMaterial }: { lcdMaterial: Material }) {
  const root = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!root.current) return;
    // 들어가는 동안에는 흔들림을 거둬야 액정이 화면에 똑바로 들어찬다
    const calm = Math.max(0, 1 - dive.t * 2.5);
    root.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.16 * calm;
    root.current.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.04 * calm;
  });
  return (
    <group ref={root}>
      <mesh scale={[1.12, 1.36, 0.62]}>
        <icosahedronGeometry args={[1, 2]} />
        <Psx color={c.shell} />
      </mesh>
      <Box at={[0, LCD.y, 0.43]} size={[LCD.w + 0.34, LCD.h + 0.34, 0.38]} color={c.shellDark} />
      <Box at={[0, LCD.y, 0.5]} size={[LCD.w + 0.2, LCD.h + 0.2, 0.28]} color={c.bezel} />
      <Box at={[0, LCD.y, 0.62]} size={[LCD.w + 0.06, LCD.h + 0.06, 0.06]} color={c.bezelInner} />
      <mesh position={[0, LCD.y, LCD.z]} material={lcdMaterial}>
        <planeGeometry args={[LCD.w, LCD.h]} />
      </mesh>
      {[
        { x: -0.36, y: -0.72, color: c.buttonA },
        { x: 0, y: -0.82, color: c.buttonB },
        { x: 0.36, y: -0.72, color: c.buttonC },
      ].map((b) => (
        <mesh key={b.x} position={[b.x, b.y, 0.54]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.16, 8]} />
          <Psx color={b.color} />
        </mesh>
      ))}
      {/* 열쇠고리 */}
      <mesh position={[0, 1.44, 0]}>
        <torusGeometry args={[0.13, 0.04, 5, 8]} />
        <Psx color={c.chain} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.1 + i * 0.13, 1.62 + i * 0.12, 0]} rotation={[0, i % 2 ? Math.PI / 2 : 0, 0.8]}>
          <torusGeometry args={[0.08, 0.025, 4, 7]} />
          <Psx color={c.chain} />
        </mesh>
      ))}
    </group>
  );
}
