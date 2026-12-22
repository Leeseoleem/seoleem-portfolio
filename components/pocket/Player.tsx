'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { canStand, findSpot, NEAR_DISTANCE, spots, WALK_SPEED } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { CAMERA_YAW, input, player } from '@/lib/pocket/runtime';
import { usePocketStore } from '@/stores/usePocketStore';
import { Box, Psx } from './Psx';

const c = pocketPalette.me;

/** a에서 b로 도는 가장 짧은 각도 */
const shortestTurn = (a: number, b: number) => MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI;

/**
 * 한 프레임만큼 옮긴다. 이동 키가 눌려 있으면 그쪽이 먼저고, 아니면 찾아 둔 길을 따라간다.
 * 벽이나 가구에 비스듬히 부딪히면 멈추지 않고 미끄러지게 두 축을 따로 본다.
 */
function step(dt: number) {
  const store = usePocketStore.getState();
  let dx = 0;
  let dz = 0;
  if (store.arrived && !store.opened && (input.x || input.y)) {
    if (player.path.length || store.heading) {
      player.path = [];
      store.cancelWalk();
    }
    const length = Math.hypot(input.x, input.y);
    const ix = input.x / length;
    const iy = input.y / length;
    // 화면에서 위가 방에서는 비스듬한 방향이라 카메라 각도만큼 돌린다
    dx = ix * Math.cos(CAMERA_YAW) - iy * Math.sin(CAMERA_YAW);
    dz = -ix * Math.sin(CAMERA_YAW) - iy * Math.cos(CAMERA_YAW);
  } else {
    while (player.path.length && Math.hypot(player.path[0][0] - player.x, player.path[0][1] - player.z) < 0.04) player.path.shift();
    const next = player.path[0];
    if (next) {
      const distance = Math.hypot(next[0] - player.x, next[1] - player.z);
      const reach = Math.min(1, distance / (WALK_SPEED * dt));
      dx = ((next[0] - player.x) / distance) * reach;
      dz = ((next[1] - player.z) / distance) * reach;
    }
  }

  const beforeX = player.x;
  const beforeZ = player.z;
  if (canStand(player.x + dx * WALK_SPEED * dt, player.z)) player.x += dx * WALK_SPEED * dt;
  if (canStand(player.x, player.z + dz * WALK_SPEED * dt)) player.z += dz * WALK_SPEED * dt;
  player.moving = Math.hypot(player.x - beforeX, player.z - beforeZ) > 0.0005;
  // 길을 따라가다 걸리면 제자리걸음을 하지 않고 그만둔다
  if (!player.moving && player.path.length) player.path = [];

  const near = spots.find((s) => Math.hypot(s.stand[0] - player.x, s.stand[1] - player.z) < NEAR_DISTANCE)?.id ?? null;
  if (near !== store.near) store.setNear(near);

  const facing = !player.moving && near ? findSpot(near)?.face : undefined;
  const target = player.moving ? Math.atan2(dx, dz) : (facing ?? player.yaw);
  player.yaw += shortestTurn(player.yaw, target) * Math.min(1, dt * 12);

  if (store.heading && !player.path.length) {
    if (near === store.heading) store.open(store.heading);
    else store.cancelWalk();
  }
}

/** 방 안을 돌아다니는 캐릭터. 머리가 큰 2.5등신이다 */
export function Player() {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);

  useFrame(({ clock }, delta) => {
    // 탭을 떠났다 돌아오면 한 프레임이 길어져 벽을 뚫는다
    step(Math.min(delta, 0.05));
    if (!root.current || !body.current || !legL.current || !legR.current || !armL.current || !armR.current) return;
    const t = clock.elapsedTime;
    root.current.position.set(player.x, 0, player.z);
    root.current.rotation.y = player.yaw;
    const swing = player.moving ? Math.sin(t * 11) * 0.7 : 0;
    legL.current.rotation.x = swing;
    legR.current.rotation.x = -swing;
    armL.current.rotation.x = -swing * 0.8;
    armR.current.rotation.x = swing * 0.8;
    body.current.position.y = player.moving ? Math.abs(Math.sin(t * 11)) * 0.045 : Math.sin(t * 2.4) * 0.012;
  });

  return (
    <group ref={root}>
      <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.27, 8]} />
        <meshBasicMaterial color={pocketPalette.shadow} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={legL} position={[0.09, 0.36, 0]}>
        <Box at={[0, -0.14, 0]} size={[0.14, 0.28, 0.16]} color={c.bottom} />
        <Box at={[0, -0.31, 0.03]} size={[0.15, 0.09, 0.24]} color={c.shoes} />
      </group>
      <group ref={legR} position={[-0.09, 0.36, 0]}>
        <Box at={[0, -0.14, 0]} size={[0.14, 0.28, 0.16]} color={c.bottom} />
        <Box at={[0, -0.31, 0.03]} size={[0.15, 0.09, 0.24]} color={c.shoes} />
      </group>
      <group ref={body}>
        <mesh position={[0, 0.54, 0]}>
          <cylinderGeometry args={[0.17, 0.23, 0.4, 6]} />
          <Psx color={c.top} />
        </mesh>
        <group ref={armL} position={[0.22, 0.7, 0]} rotation={[0, 0, 0.1]}>
          <Box at={[0, -0.13, 0]} size={[0.11, 0.28, 0.13]} color={c.top} />
          <Box at={[0, -0.3, 0]} size={[0.09, 0.08, 0.1]} color={c.skin} />
        </group>
        <group ref={armR} position={[-0.22, 0.7, 0]} rotation={[0, 0, -0.1]}>
          <Box at={[0, -0.13, 0]} size={[0.11, 0.28, 0.13]} color={c.top} />
          <Box at={[0, -0.3, 0]} size={[0.09, 0.08, 0.1]} color={c.skin} />
        </group>
        {/* 머리. 앞은 +z */}
        <Box at={[0, 0.98, 0]} size={[0.42, 0.42, 0.38]} color={c.skin} />
        <Box at={[0, 1.2, -0.02]} size={[0.48, 0.14, 0.46]} color={c.hair} />
        <Box at={[0, 1, -0.17]} size={[0.48, 0.46, 0.14]} color={c.hair} />
        <Box at={[0.225, 1.02, -0.03]} size={[0.07, 0.4, 0.3]} color={c.hair} />
        <Box at={[-0.225, 1.02, -0.03]} size={[0.07, 0.4, 0.3]} color={c.hair} />
        <Box at={[0.04, 1.13, 0.2]} size={[0.38, 0.09, 0.05]} color={c.hair} />
        <Box at={[0.1, 0.97, 0.195]} size={[0.055, 0.09, 0.02]} color={c.eye} />
        <Box at={[-0.1, 0.97, 0.195]} size={[0.055, 0.09, 0.02]} color={c.eye} />
        <Box at={[0.15, 0.89, 0.193]} size={[0.07, 0.04, 0.01]} color={c.cheek} />
        <Box at={[-0.15, 0.89, 0.193]} size={[0.07, 0.04, 0.01]} color={c.cheek} />
        <Box at={[0, 0.86, 0.193]} size={[0.07, 0.025, 0.01]} color={c.eye} />
        {/* 후드와 앞주머니 */}
        <Box at={[0, 0.75, -0.06]} size={[0.34, 0.12, 0.3]} color={c.pocket} />
        <Box at={[0, 0.46, 0.17]} size={[0.24, 0.13, 0.06]} color={c.pocket} />
      </group>
    </group>
  );
}
