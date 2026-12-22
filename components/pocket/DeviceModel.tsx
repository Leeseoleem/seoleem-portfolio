'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Shape, type Group, type Material } from 'three';
import { pocketPalette } from '@/lib/pocket/palette';
import { dive } from '@/lib/pocket/runtime';
import { Psx } from './Psx';

const c = pocketPalette.device;

/** 액정의 자리와 크기. 카메라가 이 면을 향해 들어간다 */
export const LCD = { y: 0.16, z: 0.66, w: 1.12, h: 0.94 };

/** 모서리를 굴린 판. 앞뒤 깊이를 직접 정해 겹쳐 쌓는다 */
function Plate({ w, h, r, back, front, color }: { w: number; h: number; r: number; back: number; front: number; color: string }) {
  const shape = useMemo(() => {
    const s = new Shape();
    const x = w / 2;
    const y = h / 2;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y);
    s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r);
    s.quadraticCurveTo(-x, -y, -x + r, -y);
    return s;
  }, [w, h, r]);
  return (
    <mesh position={[0, LCD.y, back]}>
      <extrudeGeometry args={[shape, { depth: front - back, bevelEnabled: false, curveSegments: 3 }]} />
      <Psx color={color} />
    </mesh>
  );
}

/** 배경에 떠서 천천히 도는 조각들 */
const confetti = Array.from({ length: 16 }, (_, i) => ({
  x: Math.sin(i * 2.4) * (2.4 + (i % 4) * 0.7),
  y: Math.cos(i * 1.7) * 2.1,
  z: -2.2 - (i % 3) * 0.6,
  size: 0.12 + (i % 3) * 0.06,
  color: c.confetti[i % c.confetti.length],
  square: i % 2 === 0,
}));

export function Confetti() {
  const root = useRef<Group>(null);
  useFrame(({ clock }) => {
    root.current?.children.forEach((piece, i) => {
      piece.rotation.set(clock.elapsedTime * 0.3 + i, clock.elapsedTime * 0.4 + i, 0);
      piece.position.y = confetti[i].y + Math.sin(clock.elapsedTime * 0.6 + i) * 0.12;
    });
  });
  return (
    <group ref={root}>
      {confetti.map((piece, i) => (
        <mesh key={i} position={[piece.x, piece.y, piece.z]}>
          {piece.square ? <boxGeometry args={[piece.size, piece.size, piece.size]} /> : <octahedronGeometry args={[piece.size, 0]} />}
          <Psx color={piece.color} />
        </mesh>
      ))}
    </group>
  );
}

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
      {/* 앞뒤 껍데기가 맞물린 이음새 */}
      <mesh scale={[1.125, 1.365, 0.9]}>
        <torusGeometry args={[1, 0.035, 4, 24]} />
        <Psx color={c.shellDark} />
      </mesh>
      {/* 액정 둘레. 바깥부터 껍데기 테, 노란 테, 크림색 판, 검은 틈 */}
      <Plate w={LCD.w + 0.44} h={LCD.h + 0.44} r={0.34} back={0.2} front={0.55} color={c.shellDark} />
      <Plate w={LCD.w + 0.34} h={LCD.h + 0.34} r={0.3} back={0.2} front={0.59} color={c.ring} />
      <Plate w={LCD.w + 0.22} h={LCD.h + 0.22} r={0.22} back={0.2} front={0.62} color={c.bezel} />
      <Plate w={LCD.w + 0.06} h={LCD.h + 0.06} r={0.05} back={0.2} front={0.645} color={c.bezelInner} />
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
