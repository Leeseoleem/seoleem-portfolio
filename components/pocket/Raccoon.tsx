'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { RACCOON_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { makeRaccoonBody, makeRaccoonCurl, makeRaccoonFaces, makeRaccoonHead, makeRaccoonTail, makeSleepLetter, RACCOON_MOUTH, raccoonPivots } from '@/lib/pocket/raccoon';
import { CAMERA_YAW, heading, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { shortestTurn } from '@/lib/pocket/turn';
import { makeTicket } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';
import { FootShade } from './FootShade';
import { Hearts } from './Hearts';
import { Sparks } from './Sparks';

const SIZE = 0.82;
/** 캐릭터가 이만큼 멀어지면 졸기 시작한다. 깨는 것은 말풍선이 뜨는 거리와 같다 */
const FAR = 2.1;
/** 가까이 있어도 이만큼 가만히 있으면 졸기 시작한다(초) */
const QUIET_SECONDS = 8;
/** 하품하는 시간, 그 뒤로 스르르 주저앉기까지 합친 시간, 몸을 말고 자리 잡는 시간(초) */
const YAWN_SECONDS = 1.7;
const DROWSY_SECONDS = 4.6;
const SETTLE_SECONDS = 0.9;
/** 깨거나 티켓을 줄 때 웃는 시간(초) */
const GLAD_SECONDS = 1.8;
/** 쓰다듬으면 좋아하는 시간(초) */
const PET_SECONDS = 2.6;

const letters = [
  { x: -0.12, y: 0.82, size: 0.1 },
  { x: 0.04, y: 0.95, size: 0.12 },
  { x: 0.24, y: 1.1, size: 0.17 },
] as const;

type Phase = 'asleep' | 'awake' | 'drowsy';

/** 러그 위에서 자는 너구리. 캐릭터가 다가오면 깨고, 말을 걸면 입에서 티켓을 꺼낸다. 심심해지면 졸다가 다시 잔다 */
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
  const yawn = useRef<Mesh>(null);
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
    if (!root.current || !standing.current || !curled.current || !head.current || !face.current || !tail.current || !curl.current || !zs.current || !joy.current || !ticket.current || !yawn.current) return;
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
    const showing = store.talk?.id === 'raccoon';
    if (player.moving || showing) s.stirred = t;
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
      }
    } else if (store.near === 'raccoon' && player.moving) {
      if (s.phase === 'asleep') s.gladFrom = t;
      turn('awake');
    } else if (s.phase === 'drowsy' && t - s.since > DROWSY_SECONDS) {
      turn('asleep');
    }
    const age = t - s.since;
    const up = s.phase !== 'asleep';
    standing.current.visible = up;
    curled.current.visible = !up;
    // 잠에서 깨는 순간 한 번 눌렸다 튀어 오른다
    const bounce = age < 0.5 && s.phase === 'awake' ? Math.sin((age / 0.5) * Math.PI * 2) * 0.16 * (1 - age / 0.5) : 0;
    root.current.scale.set(SIZE * (1 + bounce), SIZE * (1 - bounce), SIZE * (1 + bounce));

    if (s.phase === 'drowsy') {
      // 고개를 젖혀 크게 하품하고, 눈이 풀린 채 몸을 스르르 낮춘다. 끝까지 한 번에 이어지고 되돌아가지 않는다
      const gape = Math.sin(MathUtils.clamp(age / YAWN_SECONDS, 0, 1) * Math.PI) ** 0.7;
      const sink = MathUtils.smootherstep(age, YAWN_SECONDS * 0.8, DROWSY_SECONDS);
      const blinking = age > YAWN_SECONDS + 0.7 && age < YAWN_SECONDS + 1;
      face.current.map = gape > 0.35 || blinking || sink > 0.72 ? faces.asleep : faces.sleepy;
      // 말고 누울 방향으로 미리 돌아서, 누울 때 얼굴이 튀지 않는다
      standing.current.rotation.y += shortestTurn(standing.current.rotation.y, CAMERA_YAW) * Math.min(1, delta * 4);
      yawn.current.visible = gape > 0.05;
      yawn.current.scale.set(0.6 + gape * 0.4, gape, 1);
      joy.current.visible = false;
      ticket.current.visible = false;
      standing.current.scale.set(1 + sink * 0.1, 1 - sink * 0.34 + gape * 0.04, 1 + sink * 0.06);
      head.current.rotation.x = -0.16 - gape * 0.26 + sink * 0.06;
      head.current.rotation.z = sink * 0.2;
      tail.current.rotation.y = Math.sin(t * 1.6) * 0.16 * (1 - sink) + sink * 0.7;
    } else if (up) {
      // 캐릭터 쪽으로 돌아본다. 말을 걸었을 때는 얼굴과 티켓이 보이게 화면과 캐릭터의 중간을 본다
      const toPlayer = Math.atan2(dx, dz);
      const facing = showing ? heading.yaw + shortestTurn(heading.yaw, toPlayer) * 0.45 : toPlayer;
      standing.current.rotation.y += shortestTurn(standing.current.rotation.y, facing) * Math.min(1, delta * 6);
      standing.current.scale.setScalar(1);
      yawn.current.visible = false;
      const petted = t - raccoon.pettedAt < PET_SECONDS;
      const glad = petted || t - s.gladFrom < GLAD_SECONDS;
      // 티켓은 입에서 쏙 나와 물린 채로 살랑거린다
      const out = MathUtils.smoothstep(t - s.gladFrom, 0.15, 0.55);
      ticket.current.visible = showing && store.talk?.step === 'start';
      ticket.current.scale.setScalar(Math.max(0.01, out + Math.sin(out * Math.PI) * 0.35));
      ticket.current.rotation.z = Math.sin(t * 2.6) * 0.07;
      face.current.map = glad ? faces.glad : faces.awake;
      joy.current.visible = glad && !petted;
      if (petted) standing.current.scale.y = 1 + Math.sin(t * 9) * 0.025;
      head.current.rotation.x = -0.16 + Math.sin(t * 2.2) * 0.02;
      head.current.rotation.z = petted ? Math.sin(t * 5) * 0.15 : glad ? 0.12 : 0;
      tail.current.rotation.y = Math.sin(t * (glad ? 12 : 3)) * (glad ? 0.4 : 0.22);
    } else {
      // 주저앉은 높이에서 이어받아 천천히 자리를 잡는다
      const settle = MathUtils.smoothstep(age, 0, SETTLE_SECONDS);
      curled.current.scale.set(0.9 + settle * 0.1, 1.12 - settle * 0.12, 0.9 + settle * 0.1);
      curl.current.scale.y = 1 + Math.sin(t * 1.8) * 0.025;
      zs.current.children.forEach((z, i) => {
        z.position.y = letters[i].y + Math.sin(t * 1.4 - i * 0.8) * 0.03;
        z.visible = age > SETTLE_SECONDS && (t * 0.7) % 4 > i * 0.8;
      });
    }
  });

  const material = <meshLambertMaterial map={faces.awake} vertexColors flatShading side={DoubleSide} />;
  return (
    <group ref={root} position={[RACCOON_AT[0], 0.024, RACCOON_AT[1]]} scale={SIZE}>
      <group position={[0, 0, -0.1]}>
        <FootShade size={1.45} y={0.005} opacity={0.5} />
      </group>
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
          <mesh ref={yawn} position={[RACCOON_MOUTH[0], RACCOON_MOUTH[1] - 0.045, RACCOON_MOUTH[2] + 0.015]} visible={false}>
            <circleGeometry args={[0.062, 8]} />
            <meshBasicMaterial color={pocketPalette.chihuahua.mouth} side={DoubleSide} />
          </mesh>
          <Hearts at={[0, 0.66, 0.1]} of={raccoon} />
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
