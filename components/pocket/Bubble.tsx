'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Sprite, type SpriteMaterial } from 'three';
import { roomClock } from '@/lib/pocket/runtime';
import { BUBBLE_SIZE, makeBubbles } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';

/** 말풍선의 높이 */
const SIZE = 0.72;
const RATIO = BUBBLE_SIZE[0] / BUBBLE_SIZE[1];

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
    const { near, talk } = usePocketStore.getState();
    const t = roomClock.now;
    // 말을 걸면 대화창이 대신하므로 접는다
    const goal = near === id && !talk ? SIZE : 0;
    const size = MathUtils.lerp(sprite.current.scale.y, goal, 1 - Math.exp(-delta * 14));
    sprite.current.visible = size > 0.02;
    sprite.current.scale.set(Math.max(size, 0.001) * RATIO, Math.max(size, 0.001), 1);
    sprite.current.position.y = at[1] + Math.sin(t * 3) * 0.03;
  });

  return (
    <sprite ref={sprite} position={[...at]} scale={0.001} visible={false} renderOrder={5}>
      <spriteMaterial ref={material} map={id === 'chihuahua' ? maps.paw : maps.ticket} transparent depthTest={false} />
    </sprite>
  );
}
