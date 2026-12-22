'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { RACCOON_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { makeRaccoonBody, makeRaccoonCurl, makeRaccoonFaces, makeRaccoonHead, makeRaccoonTail, makeSleepLetter, raccoonPivots } from '@/lib/pocket/raccoon';
import { CAMERA_YAW, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { Sparks } from './Sparks';

const SIZE = 0.82;
/** 이 거리 안에 오면 깨고, 이만큼 멀어지면 다시 잔다 */
const WAKE = 1.25;
const SLEEP = 2.1;
/** 깨자마자 반기는 시간(초) */
const GLAD_SECONDS = 1.8;

const letters = [
  { x: -0.12, y: 0.82, size: 0.1 },
  { x: 0.04, y: 0.95, size: 0.12 },
  { x: 0.24, y: 1.1, size: 0.17 },
] as const;

/** 러그 위에서 자는 너구리. 캐릭터가 다가오면 일어나 반기고, 멀어지면 다시 몸을 만다 */
export function Raccoon() {
  const root = useRef<Group>(null);
  const standing = useRef<Group>(null);
  const curled = useRef<Group>(null);
  const head = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const tail = useRef<Mesh>(null);
  const curl = useRef<Mesh>(null);
  const zs = useRef<Group>(null);
  const joy = useRef<Group>(null);
  const state = useRef({ awake: false, since: -10 });

  const geometry = useMemo(
    () => ({ head: makeRaccoonHead(), body: makeRaccoonBody(), tail: makeRaccoonTail(), curl: makeRaccoonCurl(), letter: makeSleepLetter() }),
    [],
  );
  const faces = useMemo(() => makeRaccoonFaces(), []);
  useEffect(
    () => () => {
      raccoon.awake = false;
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces],
  );

  useFrame((_, delta) => {
    if (!root.current || !standing.current || !curled.current || !head.current || !face.current || !tail.current || !curl.current || !zs.current || !joy.current) return;
    const t = roomClock.now;
    const s = state.current;
    const dx = player.x - RACCOON_AT[0];
    const dz = player.z - RACCOON_AT[1];
    const distance = Math.hypot(dx, dz);
    if (s.awake ? distance > SLEEP : distance < WAKE) {
      s.awake = !s.awake;
      s.since = t;
      raccoon.awake = s.awake;
    }
    const age = t - s.since;
    standing.current.visible = s.awake;
    curled.current.visible = !s.awake;
    // 자세를 바꾸는 순간 한 번 눌렸다 튀어 오른다
    const bounce = age < 0.5 ? Math.sin((age / 0.5) * Math.PI * 2) * 0.16 * (1 - age / 0.5) : 0;
    root.current.scale.set(SIZE * (1 + bounce), SIZE * (1 - bounce), SIZE * (1 + bounce));

    if (s.awake) {
      // 화면 쪽과 캐릭터 쪽 사이를 본다. 얼굴이 가려지지 않을 만큼만 돌린다
      const aim = MathUtils.clamp(Math.atan2(dx, dz) - CAMERA_YAW, -0.75, 0.75);
      standing.current.rotation.y += (CAMERA_YAW + aim - standing.current.rotation.y) * Math.min(1, delta * 6);
      const glad = age < GLAD_SECONDS;
      face.current.map = glad ? faces.glad : faces.awake;
      joy.current.visible = glad;
      head.current.rotation.x = -0.16 + Math.sin(t * 2.2) * 0.02;
      head.current.rotation.z = glad ? 0.12 : 0;
      tail.current.rotation.y = Math.sin(t * (glad ? 12 : 3)) * (glad ? 0.4 : 0.22);
    } else {
      curl.current.scale.y = 1 + Math.sin(t * 1.8) * 0.025;
      zs.current.children.forEach((z, i) => {
        z.position.y = letters[i].y + Math.sin(t * 1.4 - i * 0.8) * 0.03;
        z.visible = (t * 0.7) % 4 > i * 0.8;
      });
    }
  });

  const material = <meshLambertMaterial map={faces.awake} vertexColors flatShading side={DoubleSide} />;
  return (
    <group ref={root} position={[RACCOON_AT[0], 0.015, RACCOON_AT[1]]} scale={SIZE}>
      <mesh position={[0, 0.005, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.46, 10]} />
        <meshBasicMaterial color={pocketPalette.shadow} transparent opacity={0.25} depthWrite={false} />
      </mesh>
      <group ref={standing} visible={false} rotation={[0, CAMERA_YAW, 0]}>
        <mesh geometry={geometry.body}>{material}</mesh>
        <mesh ref={tail} geometry={geometry.tail} position={raccoonPivots.tail}>
          {material}
        </mesh>
        <mesh ref={head} geometry={geometry.head} position={raccoonPivots.head}>
          <meshLambertMaterial ref={face} map={faces.awake} vertexColors flatShading side={DoubleSide} />
          <Sparks ref={joy} at={[-0.28, 0.62, 0.1]} color={pocketPalette.me.joy} />
        </mesh>
      </group>
      <group ref={curled} rotation={[0, CAMERA_YAW, 0]}>
        <mesh ref={curl} geometry={geometry.curl}>
          {material}
        </mesh>
        <mesh geometry={geometry.head} position={[-0.24, 0.05, 0.16]} rotation={[-0.12, -0.1, 0.2]}>
          <meshLambertMaterial map={faces.asleep} vertexColors flatShading side={DoubleSide} />
        </mesh>
        <group ref={zs}>
          {letters.map(({ x, y, size }) => (
            <mesh key={x} geometry={geometry.letter} position={[x, y, 0.1]} rotation={[-0.4, 0, 0.1]} scale={size}>
              <meshBasicMaterial vertexColors side={DoubleSide} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
