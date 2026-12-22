'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector2, type Mesh, type MeshLambertMaterial, type Texture } from 'three';
import { pocketPalette as p } from '@/lib/pocket/palette';
import { roomClock } from '@/lib/pocket/runtime';
import { CUSHION_AT, RACCOON_AT, ROOM_D, ROOM_W, spots, WALL_H, type Spot } from '@/lib/pocket/layout';
import { makeEasel, makeFloor, makePhone, makePoster, makeScreen, makeShade, makeSunPatch, makeWall } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';
import { Bedding } from './Bedding';
import { Bubble } from './Bubble';
import { Chihuahua } from './Chihuahua';
import { Outlined } from './Outlined';
import { Raccoon } from './Raccoon';
import { Box, Soft } from './Soft';

/** 텍스처를 한 번 만들고, 사라질 때 함께 치운다 */
function useTexture(create: () => Texture): Texture {
  // create는 모듈 함수라 바뀌지 않는다. 매번 새로 만들면 프레임마다 GPU로 다시 올라간다
  const texture = useMemo(() => create(), [create]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const makeBackWall = () => makeWall([2, 1]);
const makeSideWall = () => makeWall([1.5, 1]);
const f = p.furniture;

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
      <Bedding />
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
  const poster = useTexture(makePoster);
  const shade = useTexture(makeShade);
  const sunPatch = useTexture(makeSunPatch);
  const halfW = ROOM_W / 2;
  const halfD = ROOM_D / 2;
  return (
    <group>
      <Box at={[0, -0.17, 0]} size={[ROOM_W + 0.3, 0.3, ROOM_D + 0.3]} color={p.room.base} />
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
      {/* 벽 아래쪽을 두른 판 */}
      <Box at={[0, 0.48, -halfD + 0.015]} size={[ROOM_W, 0.8, 0.03]} color={p.room.wallPanel} />
      <Box at={[-halfW + 0.015, 0.48, 0]} size={[0.03, 0.8, ROOM_D]} color={p.room.wallPanel} />
      <Box at={[0, 0.91, -halfD + 0.03]} size={[ROOM_W, 0.07, 0.06]} color={p.room.wallTrim} />
      <Box at={[-halfW + 0.03, 0.91, 0]} size={[0.06, 0.07, ROOM_D]} color={p.room.wallTrim} />
      <Shade map={shade} at={[-1.35, -2.3]} size={[2.3, 1.3]} />
      <Shade map={shade} at={[-0.4, -1.32]} size={[0.65, 0.65]} />
      <Shade map={shade} at={[1.15, -2.2]} size={[1, 0.9]} />
      <Shade map={shade} at={[3.02, -2.45]} size={[1.15, 1]} />
      <Shade map={shade} at={[-3.45, -0.72]} size={[0.95, 0.95]} />
      <Shade map={shade} at={[-3.05, 1.42]} size={[1.85, 2.95]} />
      <Shade map={shade} at={[3.52, 2.32]} size={[0.65, 0.65]} />
      {/* 창으로 든 햇빛. 창살 자리만큼 갈라져 있다 */}
      {[0.55, 1.25].map((z) => (
        <mesh key={z} position={[-1.35, 0.018, z + 0.55]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <planeGeometry args={[1.25, 0.58]} />
          <meshBasicMaterial map={sunPatch} transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
      {/* 벽의 두께와 걸레받이 */}
      <Box at={[-0.075, WALL_H + 0.05, -halfD - 0.075]} size={[ROOM_W + 0.15, 0.1, 0.15]} color={p.room.wallTrim} />
      <Box at={[-halfW - 0.075, WALL_H + 0.05, 0]} size={[0.15, 0.1, ROOM_D]} color={p.room.wallTrim} />
      <Box at={[0, 0.08, -halfD + 0.03]} size={[ROOM_W, 0.16, 0.06]} color={p.room.wallTrim} />
      <Box at={[-halfW + 0.03, 0.08, 0]} size={[0.06, 0.16, ROOM_D]} color={p.room.wallTrim} />
      {/* 러그 */}
      <Box at={[0.4, 0.012, 1.1]} size={[2.8, 0.024, 2]} color={p.room.rug} />
      <Box at={[0.4, 0.03, 1.1]} size={[2.3, 0.04, 1.5]} color={p.room.rugInner} />
      {/* 왼쪽 벽의 창문 */}
      <group position={[-halfW + 0.03, 1.75, 1.2]}>
        <Box at={[0, 0, 0]} size={[0.08, 1.2, 1.5]} color={p.room.wallTrim} />
        <Box at={[0.03, 0, 0]} size={[0.06, 1.02, 1.3]} color={p.room.glass} glow />
        <Box at={[0.05, 0, 0]} size={[0.06, 1.02, 0.07]} color={p.room.wallTrim} />
        <Box at={[0.09, 0.05, -0.85]} size={[0.08, 1.4, 0.34]} color={p.room.curtain} />
        <Box at={[0.09, 0.05, 0.85]} size={[0.08, 1.4, 0.34]} color={p.room.curtain} />
      </group>
      <mesh position={[2.05, 2, -halfD + 0.02]} rotation={[0, 0, 0.03]}>
        <planeGeometry args={[0.66, 0.88]} />
        <Soft map={poster} flat />
      </mesh>
      {/* 벽 선반과 책 */}
      <Box at={[-2.95, 1.95, -halfD + 0.16]} size={[1.5, 0.07, 0.32]} color={f.woodDark} />
      {[f.bookA, f.bookB, f.bookC, f.bookD, f.bookA, f.bookC].map((color, i) => (
        <Box key={i} at={[-3.5 + i * 0.15, 2.17 - (i % 3) * 0.03, -halfD + 0.16]} size={[0.11, 0.38 - (i % 3) * 0.06, 0.24]} color={color} />
      ))}
    </group>
  );
}

function ComputerDesk() {
  const screen = useTexture(makeScreen);
  return (
    <group position={[-1.35, 0, -2.4]}>
      <Box at={[0, 0.78, 0]} size={[2.1, 0.09, 1]} color={f.wood} />
      <Box at={[-0.95, 0.37, 0]} size={[0.1, 0.74, 0.9]} color={f.woodDark} />
      <Box at={[0.95, 0.37, 0]} size={[0.1, 0.74, 0.9]} color={f.woodDark} />
      {/* 브라운관 모니터 */}
      <Box at={[-0.15, 0.87, -0.12]} size={[0.6, 0.08, 0.5]} color={f.crtDark} />
      <Box at={[-0.15, 1.32, 0]} size={[1.02, 0.84, 0.3]} color={f.crt} />
      <Box at={[-0.15, 1.3, -0.28]} size={[0.74, 0.62, 0.36]} color={f.crtDark} />
      <mesh position={[-0.15, 1.36, 0.18]}>
        <planeGeometry args={[0.82, 0.62]} />
        <Soft map={screen} glow />
      </mesh>
      <Box at={[0.28, 0.96, 0.155]} size={[0.05, 0.03, 0.02]} color={p.device.buttonC} glow />
      <pointLight position={[-0.15, 1.3, 0.9]} color={p.light.screen} intensity={1.6} distance={2.6} />
      {/* 키보드, 마우스, 머그, 본체 */}
      <Box at={[-0.2, 0.845, 0.34]} size={[0.72, 0.04, 0.22]} color={f.crt} />
      <Box at={[0.32, 0.845, 0.34]} size={[0.1, 0.05, 0.14]} color={f.crt} />
      <Box at={[-0.8, 0.9, 0.28]} size={[0.14, 0.17, 0.14]} color={p.room.rug} />
      <Box at={[0.7, 1.12, -0.08]} size={[0.32, 0.6, 0.6]} color={f.crt} />
      <Box at={[0.7, 1.26, 0.225]} size={[0.22, 0.05, 0.02]} color={f.crtDark} />
      {/* 의자는 앞을 비워 두려고 옆으로 빼 놓았다 */}
      <group position={[0.95, 0, 1.05]} rotation={[0, -0.7, 0]}>
        <Box at={[0, 0.42, 0]} size={[0.5, 0.09, 0.5]} color={f.chair} />
        <Box at={[0, 0.78, 0.22]} size={[0.46, 0.5, 0.07]} color={f.chair} />
        <Box at={[0, 0.2, 0]} size={[0.08, 0.38, 0.08]} color={f.metalDark} />
        <Box at={[0, 0.03, 0]} size={[0.5, 0.05, 0.09]} color={f.metalDark} />
        <Box at={[0, 0.03, 0]} size={[0.09, 0.05, 0.5]} color={f.metalDark} />
      </group>
    </group>
  );
}

function Easel() {
  const drawing = useTexture(makeEasel);
  return (
    <group position={[1.15, 0, -2.3]}>
      <Box at={[-0.34, 0.8, 0.05]} size={[0.07, 1.62, 0.07]} turn={[-0.12, 0, -0.1]} color={f.woodLight} />
      <Box at={[0.34, 0.8, 0.05]} size={[0.07, 1.62, 0.07]} turn={[-0.12, 0, 0.1]} color={f.woodLight} />
      <Box at={[0, 0.8, -0.25]} size={[0.07, 1.65, 0.07]} turn={[0.22, 0, 0]} color={f.woodDark} />
      <Box at={[0, 0.63, 0.17]} size={[0.9, 0.07, 0.16]} color={f.woodLight} />
      <group position={[0, 1.2, 0.1]} rotation={[-0.12, 0, 0]}>
        <Box at={[0, 0, 0]} size={[0.9, 1.06, 0.05]} color={f.woodDark} />
        <mesh position={[0, 0, 0.055]}>
          <planeGeometry args={[0.8, 0.98]} />
          <Soft map={drawing} flat />
        </mesh>
      </group>
    </group>
  );
}

function Cabinet() {
  return (
    <group position={[3.0, 0, -2.55]}>
      <Box at={[0, 0.55, 0]} size={[0.95, 1.1, 0.7]} color={f.metal} />
      {[0.2, 0.55, 0.9].map((y) => (
        <group key={y}>
          <Box at={[0, y, 0.355]} size={[0.85, 0.3, 0.02]} color={f.metalDark} />
          <Box at={[0, y + 0.04, 0.38]} size={[0.26, 0.05, 0.04]} color={f.paper} />
        </group>
      ))}
      {/* 비스듬히 세워 둔 이력서 */}
      <group position={[0, 1.38, 0.05]} rotation={[-0.25, 0, 0]}>
        <Box at={[0, 0, -0.02]} size={[0.54, 0.7, 0.03]} color={f.woodDark} />
        <Box at={[0, 0, 0.01]} size={[0.46, 0.62, 0.02]} color={f.paper} />
        <Box at={[-0.1, 0.2, 0.025]} size={[0.18, 0.05, 0.01]} color={f.ink} />
        {[0.08, 0, -0.08, -0.16].map((y) => (
          <Box key={y} at={[0, y, 0.025]} size={[0.36, 0.025, 0.01]} color={f.metal} />
        ))}
      </group>
    </group>
  );
}

function Nightstand() {
  const screen = useTexture(makePhone);
  return (
    <group position={[-3.55, 0, -0.75]} rotation={[0, Math.PI / 2, 0]}>
      <Box at={[0, 0.3, 0]} size={[0.75, 0.6, 0.7]} color={f.wood} />
      <Box at={[0, 0.33, 0.36]} size={[0.6, 0.22, 0.02]} color={f.woodDark} />
      <Box at={[0, 0.33, 0.38]} size={[0.1, 0.05, 0.04]} color={f.woodLight} />
      {/* 거치대에 세운 핸드폰. 멀리서도 알아보게 실제보다 크다 */}
      <Box at={[0, 0.63, 0.05]} size={[0.36, 0.07, 0.3]} color={f.metalDark} />
      <group position={[0, 0.98, 0.02]} rotation={[-0.2, 0, 0]}>
        <Box at={[0, 0, 0]} size={[0.36, 0.66, 0.05]} color={f.phone} />
        <mesh position={[0, 0, 0.055]}>
          <planeGeometry args={[0.3, 0.58]} />
          <Soft map={screen} glow />
        </mesh>
      </group>
    </group>
  );
}

function Bed() {
  return (
    <group position={[-3.15, 0, 1.35]}>
      <Box at={[0, 0.18, 0]} size={[1.55, 0.3, 2.7]} color={f.wood} />
      <Box at={[0, 0.42, 0]} size={[1.42, 0.22, 2.55]} color={f.pillow} />
      <Box at={[0, 0.48, 0.4]} size={[1.5, 0.2, 1.8]} color={f.sheet} />
      <Box at={[0, 0.505, -0.5]} size={[1.53, 0.21, 0.24]} color={f.pillow} />
      <Box at={[0, 0.6, -0.95]} size={[0.95, 0.18, 0.42]} turn={[0.12, 0.08, 0]} color={f.pillow} />
      <Box at={[0, 0.55, -1.36]} size={[1.55, 0.95, 0.09]} color={f.woodDark} />
    </group>
  );
}

function Plant() {
  return (
    <group position={[3.5, 0, 2.3]}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.26, 0.19, 0.4, 7]} />
        <Soft color={f.pot} flat />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.cos(i * 1.26) * 0.17, 0.72, Math.sin(i * 1.26) * 0.17]} scale={[1, 2.7, 1]} rotation={[Math.sin(i * 1.26) * 0.45, 0, -Math.cos(i * 1.26) * 0.45]}>
          <sphereGeometry args={[0.15, 5, 4]} />
          <Soft color={f.leaf} flat />
        </mesh>
      ))}
    </group>
  );
}

/** 물건 밑에 깔리는 그늘. 실시간 그림자 대신 가장자리가 번지는 판을 쓴다 */
function Shade({ at, size, map }: { at: [number, number]; size: [number, number]; map: Texture }) {
  return (
    <mesh position={[at[0], 0.014, at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size[0] * 1.35, size[1] * 1.35]} />
      <meshBasicMaterial map={map} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}

/** 구석을 데우는 스탠드 */
function FloorLamp() {
  return (
    <group position={[-3.5, 0, -2.5]}>
      <Box at={[0, 0.04, 0]} size={[0.36, 0.07, 0.36]} color={f.woodDark} />
      <Box at={[0, 0.85, 0]} size={[0.06, 1.6, 0.06]} color={f.woodDark} />
      <mesh position={[0, 1.65, 0]}>
        <cylinderGeometry args={[0.16, 0.29, 0.38, 6]} />
        <Soft color={p.room.sunPatch} glow />
      </mesh>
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
    const near = usePocketStore.getState().near === spot.id;
    mesh.current.rotation.y = roomClock.now * 2;
    mesh.current.position.y = top + Math.sin(roomClock.now * 3 + x) * 0.07;
    mesh.current.scale.setScalar(near ? 1.35 : 1);
    material.current.color.set(near ? p.marker.near : p.marker.idle);
  });
  return (
    <mesh ref={mesh} position={[x, top, z]}>
      <latheGeometry args={[markerProfile, 5]} />
      <meshLambertMaterial ref={material} flatShading emissive={p.marker.glow} />
    </mesh>
  );
}
