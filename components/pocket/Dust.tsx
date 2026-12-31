'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { frenzyAt, PANT_FROM, SPIN_FROM } from '@/lib/pocket/frenzy';
import { chihuahua, roomClock } from '@/lib/pocket/runtime';
import { makeSteam } from '@/lib/pocket/steam';

/** 한꺼번에 떠 있을 수 있는 먼지의 수 */
const PUFFS = [0, 1, 2, 3, 4, 5] as const;
/** 먼지가 떠 있는 시간과, 달리는 동안 다음 먼지까지 두는 간격(초) */
const LIFE = 0.75;
const RUN_GAP = 0.38;
/** 다 퍼졌을 때의 크기와 짙기 */
const SIZE = 0.85;
const HAZE = 0.42;
/** 발이 닿는 자리. 몸 가운데에서 옆과 뒤로 잰다 */
const FOOT_SIDE = 0.15;
const FOOT_BACK = -0.16;

interface Puff {
  born: number;
  x: number;
  y: number;
  z: number;
  /** 바깥으로 밀려나는 방향 */
  outX: number;
  outZ: number;
}

/** 치와와가 방방 뛰고 달리는 동안, 발을 디딜 때마다 발밑에서 폴폴 이는 먼지. 일어난 자리에 남아 흩어진다 */
export function Dust({ of }: { of: RefObject<Group | null> }) {
  const group = useRef<Group>(null);
  const state = useRef({ next: 0, last: -10, down: false, side: 1, puffs: PUFFS.map((): Puff => ({ born: -10, x: 0, y: 0, z: 0, outX: 0, outZ: 0 })) });
  const steam = useMemo(() => makeSteam(), []);
  useEffect(() => () => steam.dispose(), [steam]);

  useFrame(() => {
    if (!group.current || !of.current) return;
    const t = roomClock.now;
    const since = t - chihuahua.thrilledAt;
    const s = state.current;
    group.current.visible = since >= 0 && since < PANT_FROM + LIFE;
    if (!group.current.visible) return;

    const { standing, squash } = frenzyAt(since);
    const down = standing && squash > 0;
    const leaping = since < SPIN_FROM;
    if (down && !s.down && (leaping || t - s.last > RUN_GAP)) {
      s.last = t;
      const { position, rotation } = of.current;
      const [cos, sin] = [Math.cos(rotation.y), Math.sin(rotation.y)];
      // 제자리에서 뛸 때는 양옆으로, 달릴 때는 뒤로 번갈아 하나씩 인다
      s.side = -s.side;
      for (const side of leaping ? [1, -1] : [s.side]) {
        const puff = s.puffs[s.next];
        s.next = (s.next + 1) % PUFFS.length;
        const [lx, lz] = [side * FOOT_SIDE, leaping ? 0.1 : FOOT_BACK];
        puff.born = t;
        puff.x = position.x + cos * lx + sin * lz;
        puff.y = position.y + 0.04;
        puff.z = position.z - sin * lx + cos * lz;
        const away = leaping ? [side, 0.2] : [side * 0.4, -1];
        puff.outX = cos * away[0] + sin * away[1];
        puff.outZ = -sin * away[0] + cos * away[1];
      }
    }
    s.down = down;

    group.current.children.forEach((child, i) => {
      const { born, x, y, z, outX, outZ } = s.puffs[i];
      const k = (t - born) / LIFE;
      child.visible = k >= 0 && k < 1;
      if (!child.visible) return;
      const out = 1 - (1 - k) ** 2;
      child.position.set(x + outX * out * 0.16, y + k * 0.1, z + outZ * out * 0.16);
      child.rotation.y = i * 1.7 + k;
      child.scale.setScalar(SIZE * (0.4 + out * 0.6));
      ((child as Mesh).material as MeshLambertMaterial).opacity = HAZE * (1 - MathUtils.smoothstep(k, 0.35, 1));
    });
  });

  return (
    <group ref={group} visible={false}>
      {PUFFS.map((i) => (
        <mesh key={i} geometry={steam}>
          <meshLambertMaterial vertexColors transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
