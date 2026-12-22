'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh } from 'three';
import { pocketPalette } from '@/lib/pocket/palette';
import { makeSleepLetter } from '@/lib/pocket/raccoon';
import { CAMERA_YAW, roomClock } from '@/lib/pocket/runtime';
import { SIDE_VIEW, wakePose } from '@/lib/pocket/waking';
import { Soft } from './Soft';

const letters = [
  { x: 0, y: 0, size: 0.12 },
  { x: 0.16, y: 0.16, size: 0.15 },
  { x: 0.38, y: 0.36, size: 0.21 },
] as const;

/** 자는 몸을 덮어 볼록해진 이불과 잠꼬대 글자. 일어나면 이불은 납작하게 꺼진다 */
export function Bedding() {
  const lump = useRef<Mesh>(null);
  const zs = useRef<Group>(null);
  const letter = useMemo(() => makeSleepLetter(), []);
  useEffect(() => () => letter.dispose(), [letter]);

  useFrame(() => {
    if (!lump.current || !zs.current) return;
    const t = roomClock.now;
    const { blanket, mood } = wakePose;
    lump.current.visible = blanket > 0.02;
    // 납작한 원기둥의 축을 침대 길이로 눕힌 것이라 z가 높이다
    lump.current.scale.z = Math.max(0.02, blanket * (1.14 + Math.sin(t * 1.8) * 0.03));
    zs.current.visible = mood === 'asleep' && blanket === 1;
    zs.current.children.forEach((z, i) => {
      z.position.y = letters[i].y + Math.sin(t * 1.4 - i * 0.8) * 0.03;
    });
  });

  return (
    <group>
      <mesh ref={lump} position={[-3.4, 0.56, 1.3]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.46, 0.56, 0.66, 9]} />
        <Soft color={pocketPalette.furniture.sheet} flat />
      </mesh>
      <group ref={zs} position={[-3.15, 1.4, 0.35]} rotation={[0, CAMERA_YAW + SIDE_VIEW, 0]}>
        {letters.map(({ x, y, size }) => (
          <mesh key={x} geometry={letter} position={[x, y, 0]} rotation={[-0.4, 0, 0.1]} scale={size}>
            <meshBasicMaterial vertexColors side={DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
