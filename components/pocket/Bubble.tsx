'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Sprite, type SpriteMaterial } from 'three';
import { chihuahua, roomClock } from '@/lib/pocket/runtime';
import { makeBubbles } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';

const SIZE = 0.62;
/** 쓰다듬는 동안에는 하트가 보이도록 말풍선을 접어 둔다(초) */
const PET_SECONDS = 2.6;

/** 동물 머리 위에 뜨는 말풍선. 테두리를 두르면 생김새가 묻히므로, 물건과 달리 이것으로 알린다 */
export function Bubble({ id, at }: { id: 'raccoon' | 'chihuahua'; at: readonly [number, number, number] }) {
  const sprite = useRef<Sprite>(null);
  const material = useRef<SpriteMaterial>(null);
  const maps = useMemo(() => makeBubbles(), []);
  useEffect(
    () => () => {
      for (const map of Object.values(maps)) map.dispose();
    },
    [maps],
  );

  useFrame((_, delta) => {
    if (!sprite.current || !material.current) return;
    const { near, ticket } = usePocketStore.getState();
    const t = roomClock.now;
    const petting = id === 'chihuahua' && t - chihuahua.pettedAt < PET_SECONDS;
    const goal = near === id && !petting ? SIZE : 0;
    const size = MathUtils.lerp(sprite.current.scale.x, goal, 1 - Math.exp(-delta * 14));
    sprite.current.visible = size > 0.02;
    sprite.current.scale.setScalar(Math.max(size, 0.001));
    sprite.current.position.y = at[1] + Math.sin(t * 3) * 0.03;
    material.current.map = id === 'chihuahua' ? maps.paw : ticket ? maps.go : maps.ticket;
  });

  return (
    <sprite ref={sprite} position={[...at]} scale={0.001} visible={false} renderOrder={5}>
      <spriteMaterial ref={material} map={maps.paw} transparent depthTest={false} />
    </sprite>
  );
}
