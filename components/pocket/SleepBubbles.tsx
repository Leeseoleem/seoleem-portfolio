'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshBasicMaterial, type Object3D } from 'three';
import { makeDroplet, makeSplash } from '@/lib/pocket/droplet';
import { heading, roomClock } from '@/lib/pocket/runtime';
import { playAt } from '@/lib/pocket/sfx';

/** 한꺼번에 떠 있을 수 있는 방울의 수 */
const DROPS = [0, 1, 2, 3] as const;
/** 방울이 나오는 간격과, 그 간격에서 늦어질 수 있는 시간, 터지는 시간(초). 간격이 있어 방울끼리 붙지 않는다 */
const EVERY = 1.25;
const LATE = 0.5;
const POP_SECONDS = 0.22;
/** 사이트를 열 때마다 다르게 떠오른다 */
const SEED = Math.random() * 1000;

/** n번째 방울의 k번째 성질을 정하는 0에서 1 사이의 수. 같은 방울이면 늘 같은 값이다 */
const chance = (n: number, k: number) => {
  const x = Math.sin((n + SEED) * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const between = (n: number, k: number, from: number, to: number) => from + chance(n, k) * (to - from);

interface Props {
  /** 방울이 나오는 머리와, 그 머리에서 잰 코끝의 자리 */
  head: RefObject<Object3D | null>;
  nose: readonly [number, number, number];
  scale?: number;
  asleep: () => boolean;
}

/** 자는 동안 코끝에서 떠올라 톡 터지는 물방울. 크기와 자리, 떠오르는 길이 방울마다 다르다. 늘 화면 쪽을 본다 */
export function SleepBubbles({ head, nose, scale = 1, asleep }: Props) {
  const group = useRef<Group>(null);
  const nap = useRef({ since: 0, count: 0 });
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
    if (!group.current?.parent || !head.current) return;
    const was = group.current.visible;
    group.current.visible = asleep();
    if (!group.current.visible) return;
    if (!was) {
      nap.current.since = roomClock.now;
      nap.current.count += 1;
    }
    // 잠들자마자 첫 방울이 나오고, 잠들 때마다 다른 방울이 나온다
    const t = roomClock.now - nap.current.since;
    const first = nap.current.count * 100;
    group.current.parent.worldToLocal(head.current.localToWorld(group.current.position.set(...nose)));
    group.current.rotation.y = heading.yaw;
    const latest = Math.floor(t / EVERY);
    group.current.children.forEach((child, i) => {
      const order = latest - ((((latest - i) % DROPS.length) + DROPS.length) % DROPS.length);
      const n = first + order;
      const born = order * EVERY + chance(n, 0) * LATE;
      const age = t - born;
      const life = between(n, 1, 1.9, 2.8);
      const mesh = child as Mesh;
      mesh.visible = order >= 0 && age > 0 && age < life + POP_SECONDS;
      if (!mesh.visible) return;
      const k = Math.min(1, age / life);
      const burst = MathUtils.clamp((age - life) / POP_SECONDS, 0, 1);
      const from = between(n, 2, -0.05, 0.05);
      const sway = Math.sin(k * between(n, 3, 3.5, 6.5) + chance(n, 4) * 6) * 0.06 * k;
      mesh.position.set(from + between(n, 5, -0.22, 0.34) * k + sway, 0.02 + between(n, 6, 0.55, 1.05) * k, 0.03);
      // 코끝에서 뽕 하고 부풀어 나와, 떠오르며 조금 더 커진다
      const grown = MathUtils.clamp(age / 0.45, 0, 1);
      const swell = grown + Math.sin(grown * Math.PI) * 0.3;
      const wobble = Math.sin(age * 7 + n) * 0.05;
      const s = between(n, 7, 0.1, 0.27) * (0.85 + k * 0.15) * (burst > 0 ? 1.25 + burst * 0.45 : Math.max(0.01, swell));
      mesh.scale.set(s * (1 + wobble), s * (1 - wobble), 1);
      if (burst > 0 && mesh.geometry !== pop) playAt('bubble', mesh.matrixWorld.elements[12], mesh.matrixWorld.elements[14]);
      mesh.geometry = burst > 0 ? pop : drop;
      (mesh.material as MeshBasicMaterial).opacity = 1 - burst * 0.8;
    });
  });

  return (
    <group ref={group} scale={scale} visible={false}>
      {DROPS.map((i) => (
        <mesh key={i} geometry={drop} rotation={[-0.4, 0, 0]} visible={false}>
          <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
