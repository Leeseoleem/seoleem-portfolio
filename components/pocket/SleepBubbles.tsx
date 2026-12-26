'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { makeDroplet, makeSplash } from '@/lib/pocket/droplet';
import { heading, roomClock } from '@/lib/pocket/runtime';

/** 뽕, 뽕, 뽕 차례로 떠오르는 물방울. 뒤로 갈수록 크다 */
const bubbles = [
  { delay: 0, size: 0.15, sway: 1 },
  { delay: 0.9, size: 0.2, sway: -1 },
  { delay: 1.8, size: 0.26, sway: 1 },
] as const;
/** 세 방울이 한 차례 떠오르고 쉬었다가 다시 시작하는 주기, 한 방울이 떠 있는 시간, 터지는 시간(초) */
const ROUND = 5;
const RISE_SECONDS = 2.4;
const POP_SECONDS = 0.22;
/** 떠오르는 높이 */
const RISE = 1;

/** 자는 동안 머리 위로 떠올라 톡 터지는 물방울 세 개. 늘 화면 쪽을 본다 */
export function SleepBubbles({ at, scale = 1, asleep }: { at: [number, number, number]; scale?: number; asleep: () => boolean }) {
  const group = useRef<Group>(null);
  const drop = useMemo(() => makeDroplet(), []);
  const pop = useMemo(() => makeSplash(), []);
  useEffect(
    () => () => {
      drop.dispose();
      pop.dispose();
    },
    [drop, pop],
  );

  useFrame(() => {
    if (!group.current) return;
    group.current.visible = asleep();
    if (!group.current.visible) return;
    group.current.rotation.y = heading.yaw;
    group.current.children.forEach((child, i) => {
      const { delay, size, sway } = bubbles[i];
      const age = (roomClock.now % ROUND) - delay;
      const mesh = child as Mesh;
      const material = mesh.material as MeshBasicMaterial;
      mesh.visible = age > 0 && age < RISE_SECONDS + POP_SECONDS;
      if (!mesh.visible) return;
      const k = Math.min(1, age / RISE_SECONDS);
      const burst = MathUtils.clamp((age - RISE_SECONDS) / POP_SECONDS, 0, 1);
      mesh.position.set(k * 0.16 + Math.sin(k * 5) * 0.09 * sway, k * RISE, 0);
      // 뽕 하고 조금 크게 튀어나왔다가 제 크기로 돌아온다
      const born = MathUtils.clamp(age / 0.3, 0, 1);
      const swell = born + Math.sin(born * Math.PI) * 0.4;
      const wobble = Math.sin(age * 7) * 0.05;
      const s = size * (burst > 0 ? 1.25 + burst * 0.45 : Math.max(0.01, swell));
      mesh.scale.set(s * (1 + wobble), s * (1 - wobble), 1);
      mesh.geometry = burst > 0 ? pop : drop;
      material.opacity = 1 - burst * 0.8;
    });
  });

  return (
    <group ref={group} position={at} scale={scale}>
      {bubbles.map(({ delay }) => (
        <mesh key={delay} geometry={drop} rotation={[-0.4, 0, 0]} visible={false}>
          <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
