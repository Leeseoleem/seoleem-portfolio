'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { canStand, findSpot, NEAR_DISTANCE, spots, WALK_SPEED } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { CAMERA_YAW, input, player } from '@/lib/pocket/runtime';
import { usePocketStore } from '@/stores/usePocketStore';
import { Blob, Soft } from './Soft';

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

/** 방 안을 돌아다니는 캐릭터. 머리가 몸만큼 큰 2등신이다 */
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
        <circleGeometry args={[0.27, 10]} />
        <meshBasicMaterial color={pocketPalette.shadow} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={legL} position={[0.085, 0.3, 0]}>
        <mesh position={[0, -0.11, 0]}>
          <cylinderGeometry args={[0.07, 0.085, 0.24, 5]} />
          <Soft color={c.bottom} />
        </mesh>
        <Blob at={[0, -0.24, 0.03]} size={[0.17, 0.13, 0.24]} color={c.shoes} />
      </group>
      <group ref={legR} position={[-0.085, 0.3, 0]}>
        <mesh position={[0, -0.11, 0]}>
          <cylinderGeometry args={[0.07, 0.085, 0.24, 5]} />
          <Soft color={c.bottom} />
        </mesh>
        <Blob at={[0, -0.24, 0.03]} size={[0.17, 0.13, 0.24]} color={c.shoes} />
      </group>
      <group ref={body}>
        {/* 어깨가 좁고 아래로 퍼지는 몸통 */}
        <mesh position={[0, 0.46, 0]}>
          <cylinderGeometry args={[0.12, 0.215, 0.36, 7]} />
          <Soft color={c.top} />
        </mesh>
        <Blob at={[0, 0.3, 0]} size={[0.43, 0.16, 0.43]} color={c.top} />
        <Blob at={[0, 0.63, -0.02]} size={[0.32, 0.13, 0.3]} color={c.pocket} />
        <Blob at={[0, 0.4, 0.16]} size={[0.2, 0.12, 0.1]} color={c.pocket} />
        {/* 손가락 없이 끝이 둥근 팔 */}
        <group ref={armL} position={[0.13, 0.59, 0]}>
          <Blob at={[0.07, -0.1, 0]} size={[0.13, 0.3, 0.14]} turn={[0, 0, 0.5]} color={c.top} />
          <Blob at={[0.135, -0.22, 0]} size={[0.11, 0.11, 0.11]} color={c.skin} />
        </group>
        <group ref={armR} position={[-0.13, 0.59, 0]}>
          <Blob at={[-0.07, -0.1, 0]} size={[0.13, 0.3, 0.14]} turn={[0, 0, -0.5]} color={c.top} />
          <Blob at={[-0.135, -0.22, 0]} size={[0.11, 0.11, 0.11]} color={c.skin} />
        </group>
        {/* 머리. 앞은 +z. 몸보다 훨씬 크고 옆으로 넓다 */}
        <group position={[0, 0.92, 0]}>
          <Blob at={[0, 0, 0]} size={[0.66, 0.56, 0.56]} color={c.skin} />
          {/* 뒷머리와 윗머리는 얼굴을 비켜 뒤로 물린 덩어리, 앞머리는 이마를 덮는 덩어리다 */}
          <Blob at={[0, 0.05, -0.07]} size={[0.72, 0.62, 0.56]} color={c.hair} />
          <Blob at={[0.09, 0.2, 0.09]} size={[0.5, 0.24, 0.42]} turn={[0.25, 0, -0.3]} color={c.hair} />
          <Blob at={[-0.17, 0.18, 0.09]} size={[0.32, 0.24, 0.4]} turn={[0.25, 0, 0.45]} color={c.hair} />
          <Blob at={[0.31, -0.03, 0.03]} size={[0.12, 0.38, 0.28]} color={c.hair} />
          <Blob at={[-0.31, -0.03, 0.03]} size={[0.12, 0.38, 0.28]} color={c.hair} />
          {[0.12, -0.12].map((x) => (
            <group key={x} position={[x, -0.02, 0.262]} rotation={[0, x * 1.7, 0]}>
              <Blob at={[0, 0, 0]} size={[0.075, 0.12, 0.03]} color={c.eye} />
              <Blob at={[0.014, 0.03, 0.013]} size={[0.026, 0.034, 0.012]} color={c.glint} glow />
            </group>
          ))}
          {[0.2, -0.2].map((x) => (
            <Blob key={x} at={[x, -0.105, 0.21]} size={[0.1, 0.055, 0.03]} turn={[0.2, x * 3, 0]} color={c.cheek} />
          ))}
          <Blob at={[0, -0.115, 0.258]} size={[0.06, 0.022, 0.02]} color={c.mouth} />
        </group>
      </group>
    </group>
  );
}
