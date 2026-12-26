'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { FRENZY_SECONDS, PANT_FROM, PANT_SECONDS } from '@/lib/pocket/frenzy';
import { chihuahua, roomClock } from '@/lib/pocket/runtime';
import { makeSteam } from '@/lib/pocket/steam';

/** 한꺼번에 떠 있을 수 있는 김의 수 */
const PUFFS = [0, 1, 2, 3] as const;
/** 김을 내뿜는 간격과 피어올라 사라지기까지의 시간(초). 간격은 헐떡이는 숨 두 번이다 */
const EVERY = (Math.PI * 4) / 21;
const LIFE = 1.7;
/** 김의 짙기. 뒤가 비치되 살짝 뽀얗다 */
const HAZE = 0.5;
/** 다 피어났을 때의 크기 */
const SIZE = 1.5;
/** 마지막 김은 숨이 거의 가라앉았을 때 나온다 */
const LAST = FRENZY_SECONDS - 0.7;

/** 헥헥거릴 때 입 앞에서 모락모락 피어오르는 김. 숨이 가라앉을수록 작아진다 */
export function Pants({ at }: { at: [number, number, number] }) {
  const group = useRef<Group>(null);
  const steam = useMemo(() => makeSteam(), []);
  useEffect(() => () => steam.dispose(), [steam]);

  useFrame(() => {
    if (!group.current) return;
    const since = roomClock.now - chihuahua.thrilledAt;
    group.current.visible = since > PANT_FROM && since < LAST + LIFE;
    if (!group.current.visible) return;
    const latest = Math.floor((since - PANT_FROM) / EVERY);
    group.current.children.forEach((child, i) => {
      // 김마다 제 차례가 돌아올 때까지 같은 자리에서 끝까지 피어오른다
      const n = latest - ((((latest - i) % PUFFS.length) + PUFFS.length) % PUFFS.length);
      const born = PANT_FROM + n * EVERY;
      const k = (since - born) / LIFE;
      child.visible = n >= 0 && born < LAST && k < 1;
      if (!child.visible) return;
      const side = n % 2 ? 1 : -1;
      const out = 1 - (1 - k) ** 2;
      child.position.set(side * (0.05 + out * 0.09) + Math.sin(k * 6 + n) * 0.025, k * 0.42, out * 0.2);
      child.rotation.set(0, n * 1.9 + k * side, side * k * 0.5);
      const strength = 1 - ((born - PANT_FROM) / PANT_SECONDS) * 0.45;
      child.scale.setScalar(SIZE * strength * (0.35 + MathUtils.smoothstep(k, 0, 0.45) * 0.65) * (1 - MathUtils.smoothstep(k, 0.7, 1) * 0.45));
      ((child as Mesh).material as MeshLambertMaterial).opacity = HAZE * (1 - MathUtils.smoothstep(k, 0.6, 1));
    });
  });

  return (
    <group ref={group} position={at} visible={false}>
      {PUFFS.map((i) => (
        <mesh key={i} geometry={steam}>
          <meshLambertMaterial vertexColors transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
