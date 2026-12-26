'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector2, type BufferGeometry, type Mesh, type MeshLambertMaterial, type Texture } from 'three';
import {
  makeBed,
  makeCabinet,
  makeChair,
  makeDesk,
  makeEaselStand,
  makeFittings,
  makeLampShade,
  makeLampStand,
  makeNightstand,
  makePlant,
  makeRug,
} from '@/lib/pocket/furniture';
import { pocketPalette as p } from '@/lib/pocket/palette';
import { roomClock } from '@/lib/pocket/runtime';
import { CUSHION_AT, RACCOON_AT, ROOM_D, ROOM_W, spots, WALL_H, type Spot } from '@/lib/pocket/layout';
import { makeEasel, makeFloor, makePhone, makePoster, makeResume, makeScreen, makeShade, makeSky, makeSunPatch, makeWall } from '@/lib/pocket/textures';
import { isAsleep } from '@/lib/pocket/waking';
import { usePocketStore } from '@/stores/usePocketStore';
import { Bubble } from './Bubble';
import { Chihuahua } from './Chihuahua';
import { Outlined } from './Outlined';
import { Raccoon } from './Raccoon';
import { SleepBubbles } from './SleepBubbles';
import { Soft, type Vec3 } from './Soft';

/** 텍스처를 한 번 만들고, 사라질 때 함께 치운다 */
function useTexture(create: () => Texture): Texture {
  // create는 모듈 함수라 바뀌지 않는다. 매번 새로 만들면 프레임마다 GPU로 다시 올라간다
  const texture = useMemo(() => create(), [create]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const makeFurnitureShade = () => makeShade();
const makeBackWall = () => makeWall([2, 1]);
const makeSideWall = () => makeWall([1.5, 1]);

/** 그늘 판을 물건보다 이만큼 크게 잡는다. 가장자리가 번질 자리다 */
const SHADE_SPREAD = 1.35;

/** 방 한 칸. 앞과 오른쪽 벽을 잘라 낸 모형이라 카메라가 그쪽에서 들여다본다 */
export function RoomModel() {
  return (
    <group>
      <Shell />
      <Outlined id="monitor">
        <ComputerDesk />
      </Outlined>
      <Outlined id="notebook">
        <Easel />
      </Outlined>
      <Outlined id="docs">
        <Cabinet />
      </Outlined>
      <Outlined id="phone">
        <Nightstand />
      </Outlined>
      <Bed />
      <SleepBubbles at={[-3.15, 1.4, 0.35]} asleep={isAsleep} />
      <Plant />
      <FloorLamp />
      <Raccoon />
      <Chihuahua />
      <Bubble id="raccoon" at={[RACCOON_AT[0], 1.3, RACCOON_AT[1]]} />
      <Bubble id="chihuahua" at={[CUSHION_AT[0], 1.62, CUSHION_AT[2]]} />
      {spots.map((spot) => (
        <Marker key={spot.id} spot={spot} />
      ))}
    </group>
  );
}

function Shell() {
  const floor = useTexture(makeFloor);
  const back = useTexture(makeBackWall);
  const side = useTexture(makeSideWall);
  const shade = useTexture(makeFurnitureShade);
  const sunPatch = useTexture(makeSunPatch);
  const halfW = ROOM_W / 2;
  const halfD = ROOM_D / 2;
  return (
    <group>
      <Piece make={makeFittings} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROOM_W, ROOM_D, 8, 6]} />
        <Soft map={floor} flat />
      </mesh>
      <mesh position={[0, WALL_H / 2, -halfD]}>
        <planeGeometry args={[ROOM_W, WALL_H, 8, 3]} />
        <Soft map={back} flat />
      </mesh>
      <mesh position={[-halfW, WALL_H / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[ROOM_D, WALL_H, 6, 3]} />
        <Soft map={side} flat />
      </mesh>
      {/* 방 아래의 잔디. 무늬 없는 단색이다 */}
      <mesh position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[110, 110]} />
        <meshBasicMaterial color={p.room.void} />
      </mesh>
      <Shade map={shade} at={[-1.35, -2.3]} size={[2.3, 1.3]} />
      <Shade map={shade} at={[-0.4, -1.35]} size={[0.8, 0.8]} />
      <Shade map={shade} at={[-3.5, -2.5]} size={[0.6, 0.6]} />
      <Shade map={shade} at={[1.15, -2.2]} size={[1, 0.9]} />
      <Shade map={shade} at={[3.02, -2.45]} size={[1.15, 1]} />
      <Shade map={shade} at={[-3.45, -0.72]} size={[0.95, 0.95]} />
      <Shade map={shade} at={[-3.05, 1.42]} size={[1.85, 2.95]} />
      <Shade map={shade} at={[3.52, 2.32]} size={[0.65, 0.65]} />
      {/* 벽과 바닥이 만나는 구석, 선반 아래, 액자 둘레의 그늘 */}
      <Shade map={shade} at={[0, -halfD]} size={[ROOM_W / SHADE_SPREAD, 0.75]} />
      <Shade map={shade} at={[-halfW, 0]} size={[0.75, ROOM_D / SHADE_SPREAD]} />
      <WallShade map={shade} at={[-2.72, 1.8]} size={[2.1, 0.5]} />
      <WallShade map={shade} at={[2.08, 1.98]} size={[1.12, 1.4]} />
      {/* 창으로 든 햇빛. 창살 자리만큼 갈라져 있다 */}
      {[0.55, 1.25].map((z) => (
        <mesh key={z} position={[-1.35, 0.018, z + 0.55]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <planeGeometry args={[1.25, 0.58]} />
          <meshBasicMaterial map={sunPatch} transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
      <group position={[0.4, 0, 1.1]}>
        <Piece make={makeRug} />
      </group>
      <Picture create={makeSky} at={[-halfW + 0.03, 1.75, 1.2]} turn={[0, Math.PI / 2, 0]} size={[1.3, 1.04]} glow />
      <Picture create={makePoster} at={[2.05, 2.05, -halfD + 0.032]} turn={[0, 0, 0.02]} size={[0.7, 0.92]} />
    </group>
  );
}

/** 면을 직접 짠 물건 하나. 도형을 한 번 만들고, 사라질 때 함께 치운다 */
function Piece({ make, glow = false }: { make: () => BufferGeometry; glow?: boolean }) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <Soft toned glow={glow} />
    </mesh>
  );
}

/** 물건에 붙인 그림. 화면은 스스로 빛난다 */
function Picture({ create, at, size, turn, glow = false }: { create: () => Texture; at: Vec3; size: [number, number]; turn?: Vec3; glow?: boolean }) {
  const texture = useTexture(create);
  return (
    <mesh position={at} rotation={turn}>
      <planeGeometry args={size} />
      <Soft map={texture} glow={glow} flat />
    </mesh>
  );
}

function ComputerDesk() {
  return (
    <group position={[-1.35, 0, -2.4]}>
      <Piece make={makeDesk} />
      <Picture create={makeScreen} at={[-0.15, 1.39, 0.136]} size={[0.84, 0.63]} glow />
      <mesh position={[0.24, 0.982, 0.208]}>
        <circleGeometry args={[0.018, 8]} />
        <Soft color={p.powerLight} glow />
      </mesh>
      <pointLight position={[-0.15, 1.3, 0.9]} color={p.light.screen} intensity={1.6} distance={2.6} />
      {/* 의자는 앞을 비워 두려고 옆으로 빼 놓았다 */}
      <group position={[0.95, 0, 1.05]} rotation={[0, -0.7, 0]}>
        <Piece make={makeChair} />
      </group>
    </group>
  );
}

function Easel() {
  return (
    <group position={[1.15, 0, -2.3]}>
      <Piece make={makeEaselStand} />
      <group position={[0, 1.2, 0.1]} rotation={[-0.12, 0, 0]}>
        <Picture create={makeEasel} at={[0, 0, 0.026]} size={[0.84, 1.02]} />
      </group>
    </group>
  );
}

function Cabinet() {
  return (
    <group position={[3.0, 0, -2.55]}>
      <Piece make={makeCabinet} />
      <group position={[0.1, 1.5, 0.06]} rotation={[-0.2, 0, 0]}>
        <Picture create={makeResume} at={[0, -0.025, 0.012]} size={[0.5, 0.65]} />
      </group>
    </group>
  );
}

function Nightstand() {
  return (
    <group position={[-3.55, 0, -0.75]} rotation={[0, Math.PI / 2, 0]}>
      <Piece make={makeNightstand} />
      {/* 멀리서도 알아보게 핸드폰은 실제보다 크다 */}
      <group position={[0, 1.0, 0.03]} rotation={[-0.2, 0, 0]}>
        <Picture create={makePhone} at={[0, 0, 0.0365]} size={[0.3, 0.6]} glow />
      </group>
    </group>
  );
}

function Bed() {
  return (
    <group position={[-3.15, 0, 1.35]}>
      <Piece make={makeBed} />
    </group>
  );
}

function Plant() {
  return (
    <group position={[3.5, 0, 2.3]}>
      <Piece make={makePlant} />
    </group>
  );
}

/** 물건 밑에 깔리는 그늘. 실시간 그림자 대신 가장자리가 번지는 판을 쓴다 */
function Shade({ at, size, map }: { at: [number, number]; size: [number, number]; map: Texture }) {
  return (
    <mesh position={[at[0], 0.014, at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size[0] * SHADE_SPREAD, size[1] * SHADE_SPREAD]} />
      <meshBasicMaterial map={map} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}

/** 뒷벽에 걸린 것 뒤로 비치는 그늘 */
function WallShade({ at, size, map }: { at: [number, number]; size: [number, number]; map: Texture }) {
  return (
    <mesh position={[at[0], at[1], 0.008 - ROOM_D / 2]}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent opacity={0.45} depthWrite={false} />
    </mesh>
  );
}

/** 구석을 데우는 스탠드 */
function FloorLamp() {
  return (
    <group position={[-3.5, 0, -2.5]}>
      <Piece make={makeLampStand} />
      <Piece make={makeLampShade} glow />
      <pointLight position={[0.4, 1.4, 0.4]} color={p.light.lamp} intensity={1.8} distance={4} />
    </group>
  );
}

/** 아래가 뾰족한 물방울 */
const markerProfile = [
  [0, -0.2],
  [0.06, -0.09],
  [0.12, 0.02],
  [0.13, 0.09],
  [0.09, 0.16],
  [0, 0.19],
].map(([x, y]) => new Vector2(x, y));

/** 볼 수 있는 자리 위에 뜬 표식. 앞에 서면 색이 바뀐다 */
function Marker({ spot }: { spot: Spot }) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<MeshLambertMaterial>(null);
  const [x, y, z] = spot.center;
  const top = y + spot.size[1] / 2 + 0.42;
  useFrame(() => {
    if (!mesh.current || !material.current) return;
    const { near: here, talk } = usePocketStore.getState();
    const near = here === spot.id;
    // 물건을 들여다보는 동안에는 화면을 가리지 않게 숨긴다
    mesh.current.visible = !talk;
    mesh.current.rotation.y = roomClock.now * 2;
    mesh.current.position.y = top + Math.sin(roomClock.now * 3 + x) * 0.07;
    mesh.current.scale.setScalar(near ? 1.35 : 1);
    material.current.color.set(near ? p.marker.near : p.marker.idle);
  });
  return (
    <mesh ref={mesh} position={[x, top, z]}>
      <latheGeometry args={[markerProfile, 12]} />
      <meshLambertMaterial ref={material} emissive={p.marker.glow} />
    </mesh>
  );
}
