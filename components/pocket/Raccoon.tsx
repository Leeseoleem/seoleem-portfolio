'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { RACCOON_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { makeRaccoonBody, makeRaccoonCurl, makeRaccoonFaces, makeRaccoonHead, makeRaccoonTail, makeSleepLetter, RACCOON_MOUTH, raccoonPivots } from '@/lib/pocket/raccoon';
import { CAMERA_YAW, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { makeTicket } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';
import { Sparks } from './Sparks';

const SIZE = 0.82;
/** 이 거리 안에서 캐릭터가 움직이면 깨고, 이만큼 멀어지면 졸기 시작한다 */
const WAKE = 1.25;
const FAR = 2.1;
/** 가까이 있어도 이만큼 가만히 있으면 졸기 시작한다(초) */
const QUIET_SECONDS = 8;
/** 꾸벅꾸벅 조는 시간과 고개를 한 번 떨구는 시간(초) */
const DROWSY_SECONDS = 3.6;
const NOD_SECONDS = 1.2;
/** 깨거나 티켓을 줄 때 웃는 시간(초) */
const GLAD_SECONDS = 1.8;

const letters = [
  { x: -0.12, y: 0.82, size: 0.1 },
  { x: 0.04, y: 0.95, size: 0.12 },
  { x: 0.24, y: 1.1, size: 0.17 },
] as const;

type Phase = 'asleep' | 'awake' | 'drowsy';

/** 러그 위에서 자는 너구리. 캐릭터가 다가오면 깨고, 누르면 입에서 티켓을 꺼낸다. 심심해지면 졸다가 다시 잔다 */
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
  const ticket = useRef<Mesh>(null);
  const state = useRef({ phase: 'asleep' as Phase, since: -10, stirred: 0, tickets: raccoon.tickets, gladFrom: -10 });

  const geometry = useMemo(
    () => ({ head: makeRaccoonHead(), body: makeRaccoonBody(), tail: makeRaccoonTail(), curl: makeRaccoonCurl(), letter: makeSleepLetter() }),
    [],
  );
  const faces = useMemo(() => makeRaccoonFaces(), []);
  const ticketMap = useMemo(() => makeTicket(), []);
  useEffect(
    () => () => {
      raccoon.playing = false;
      ticketMap.dispose();
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces, ticketMap],
  );

  useFrame((_, delta) => {
    if (!root.current || !standing.current || !curled.current || !head.current || !face.current || !tail.current || !curl.current || !zs.current || !joy.current || !ticket.current) return;
    const t = roomClock.now;
    const s = state.current;
    const dx = player.x - RACCOON_AT[0];
    const dz = player.z - RACCOON_AT[1];
    const distance = Math.hypot(dx, dz);
    const store = usePocketStore.getState();
    const turn = (phase: Phase) => {
      s.phase = phase;
      s.since = t;
    };
    if (player.moving) s.stirred = t;
    if (s.tickets !== raccoon.tickets) {
      s.tickets = raccoon.tickets;
      s.stirred = t;
      s.gladFrom = t;
      raccoon.playing = true;
      if (s.phase !== 'awake') turn('awake');
    } else if (s.phase === 'awake') {
      if (distance > FAR || t - s.stirred > QUIET_SECONDS) {
        turn('drowsy');
        raccoon.playing = false;
        store.dropTicket();
      }
    } else if (distance < WAKE && player.moving) {
      if (s.phase === 'asleep') s.gladFrom = t;
      turn('awake');
    } else if (s.phase === 'drowsy' && t - s.since > DROWSY_SECONDS) {
      turn('asleep');
    }
    const age = t - s.since;
    const up = s.phase !== 'asleep';
    standing.current.visible = up;
    curled.current.visible = !up;
    // 자세를 바꾸는 순간 한 번 눌렸다 튀어 오른다
    const bounce = age < 0.5 && s.phase !== 'drowsy' ? Math.sin((age / 0.5) * Math.PI * 2) * 0.16 * (1 - age / 0.5) : 0;
    root.current.scale.set(SIZE * (1 + bounce), SIZE * (1 - bounce), SIZE * (1 + bounce));

    if (s.phase === 'drowsy') {
      // 고개를 천천히 떨구다 번쩍 드는 것을 되풀이한다. 떨굴수록 눈이 감긴다
      const nod = (age % NOD_SECONDS) / NOD_SECONDS;
      face.current.map = nod > 0.2 ? faces.asleep : faces.awake;
      joy.current.visible = false;
      ticket.current.visible = false;
      head.current.rotation.x = -0.16 + nod * nod * 0.5;
      head.current.rotation.z = 0.08;
      tail.current.rotation.y = 0;
    } else if (up) {
      // 화면 쪽과 캐릭터 쪽 사이를 본다. 얼굴이 가려지지 않을 만큼만 돌린다
      const aim = MathUtils.clamp(Math.atan2(dx, dz) - CAMERA_YAW, -0.75, 0.75);
      standing.current.rotation.y += (CAMERA_YAW + aim - standing.current.rotation.y) * Math.min(1, delta * 6);
      const glad = t - s.gladFrom < GLAD_SECONDS;
      // 티켓은 입에서 쏙 나와 물린 채로 살랑거린다
      const out = MathUtils.smoothstep(t - s.gladFrom, 0.15, 0.55);
      ticket.current.visible = store.ticket;
      ticket.current.scale.setScalar(Math.max(0.01, out + Math.sin(out * Math.PI) * 0.35));
      ticket.current.rotation.z = Math.sin(t * 2.6) * 0.07;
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
          <mesh ref={ticket} position={[RACCOON_MOUTH[0], RACCOON_MOUTH[1] - 0.13, RACCOON_MOUTH[2] + 0.06]} visible={false}>
            <planeGeometry args={[0.6, 0.3]} />
            <meshBasicMaterial map={ticketMap} alphaTest={0.5} side={DoubleSide} />
          </mesh>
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
