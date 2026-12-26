'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { RACCOON_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import {
  makeRaccoonBody,
  makeRaccoonCheek,
  makeRaccoonCurl,
  makeRaccoonFaces,
  makeRaccoonHead,
  makeRaccoonGasp,
  makeRaccoonMouth,
  makeRaccoonTail,
  makeRaccoonTicket,
  RACCOON_CHEEK,
  RACCOON_MOUTH,
  RACCOON_NOSE,
  raccoonPivots,
} from '@/lib/pocket/raccoon';
import { doze, DOZE_SECONDS, dozeAt } from '@/lib/pocket/doze';
import { flinchAt } from '@/lib/pocket/flinch';
import { ANNOYED_SECONDS, CAMERA_YAW, GREET_SECONDS, heading, player, QUIET_SECONDS, raccoon, roomClock, STARTLED_SECONDS } from '@/lib/pocket/runtime';
import { glanceYaw, shortestTurn } from '@/lib/pocket/turn';
import { makeTicket } from '@/lib/pocket/textures';
import { usePocketStore } from '@/stores/usePocketStore';
import { FootShade } from './FootShade';
import { Hearts } from './Hearts';
import { SleepBubbles } from './SleepBubbles';
import { Sparks } from './Sparks';

const SIZE = 0.82;
/** 캐릭터가 이보다 멀리 있으면 곁에서 움직인 것으로 치지 않는다. 놀라 깨는 것은 말풍선이 뜨는 거리와 같다 */
const FAR = 2.1;
/** 곁에서 이만큼 가만히 있으면 함께 노는 것이 끝난다. 눈을 깜빡이는 시간(초) */
const PLAY_SECONDS = 8;
const BLINK = 0.24;
/** 러그 위에 선 높이 */
const FLOOR = 0.024;
/** 웅크려 잘 때 머리의 자리와 기울기 */
const CURLED_HEAD = [-0.24, 0.05, 0.16] as const;
const CURLED_TILT = [-0.12, -0.1, 0.2] as const;
/** 엎드릴 때 몸이 내려앉는 깊이. 다리가 바닥 아래로 접혀 들어간다 */
const LIE_DOWN = 0.15;
/** 쓰다듬으면 좋아하는 시간(초) */
const PET_SECONDS = 2.6;

/** 귀찮을 때 몸을 마는 데, 다시 펴는 데 걸리는 시간(초) */
const CURL_UP = 0.6;
const UNCURL = 0.9;

const isAsleep = () => raccoon.asleep;

const SIDES = [1, -1] as const;

type Phase = 'asleep' | 'awake' | 'drowsy';

/** 러그 위에서 자는 너구리. 캐릭터가 다가오면 놀라 깨서 쳐다보고, 이미 깨어 있으면 웃어 준다. 말을 걸면 무언가 우물거리고, 입을 확인하면 티켓이 나온다. 너무 많이 쓰다듬으면 귀찮아서 몸을 말아 버린다. 심심해지면 고개를 까딱이며 졸다가 웅크려 잔다 */
export function Raccoon() {
  const root = useRef<Group>(null);
  const standing = useRef<Group>(null);
  const curled = useRef<Group>(null);
  const head = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const tail = useRef<Mesh>(null);
  const curl = useRef<Mesh>(null);
  const joy = useRef<Group>(null);
  const ticket = useRef<Mesh>(null);
  const sleeper = useRef<Mesh>(null);
  const mouth = useRef<Mesh>(null);
  const gasp = useRef<Mesh>(null);
  const cheeks = useRef<(Mesh | null)[]>([]);
  const body = useRef<Mesh>(null);
  const state = useRef({ phase: 'asleep' as Phase, since: -10, stirred: 0, tickets: raccoon.tickets, ticketFrom: -10, startledAt: -10, greetedAt: -10, wasNear: false });

  const geometry = useMemo(
    () => ({ head: makeRaccoonHead(), body: makeRaccoonBody(), tail: makeRaccoonTail(), curl: makeRaccoonCurl(), mouth: makeRaccoonMouth(), gasp: makeRaccoonGasp(), cheeks: [makeRaccoonCheek(1), makeRaccoonCheek(-1)], ticket: makeRaccoonTicket() }),
    [],
  );
  const faces = useMemo(() => makeRaccoonFaces(), []);
  const ticketMap = useMemo(() => makeTicket(), []);
  useEffect(
    () => () => {
      raccoon.playing = false;
      ticketMap.dispose();
      for (const g of Object.values(geometry).flat()) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces, ticketMap],
  );

  useFrame((_, delta) => {
    if (!root.current || !standing.current || !curled.current || !head.current || !face.current || !tail.current || !curl.current || !joy.current || !ticket.current || !sleeper.current || !mouth.current || !gasp.current || !body.current) return;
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
    const sulking = t - raccoon.annoyedAt;
    const annoyed = sulking < ANNOYED_SECONDS;
    if ((player.moving && distance < FAR) || showing || annoyed) s.stirred = t;
    if (s.tickets !== raccoon.tickets) {
      s.tickets = raccoon.tickets;
      s.ticketFrom = t;
    }
    if (s.phase === 'awake') {
      // 치와와가 샘내는 것은 곁에서 놀 때뿐이다. 너구리는 그 뒤로도 한참 깨어 있다
      if (distance > FAR || t - s.stirred > PLAY_SECONDS) raccoon.playing = false;
      if (t - s.stirred > QUIET_SECONDS) turn('drowsy');
    } else if (s.phase === 'drowsy' && t - s.since > DOZE_SECONDS) {
      turn('asleep');
    }
    // 자거나 졸고 있었으면 깜짝 놀라고, 깨어 있었으면 반갑게 웃는다
    const near = store.near === 'raccoon';
    if (s.phase !== 'awake' && (showing || (near && player.moving))) {
      turn('awake');
      s.startledAt = t;
      s.stirred = t;
    } else if (near && !s.wasNear) {
      s.greetedAt = t;
    }
    s.wasNear = near;
    const age = t - s.since;
    const up = s.phase !== 'asleep';
    raccoon.asleep = !up;
    // 놀라는 순간 움찔하며 물러난다
    const shock = t - s.startledAt;
    const { recoil, shake, hop } = flinchAt(shock);
    root.current.position.y = FLOOR + hop * 0.06;

    // 입에 든 것을 확인하기 전까지 오물오물 씹는다
    const chewing = showing && store.talk?.step === 'start' && shock > STARTLED_SECONDS;
    const chew = chewing ? (1 - Math.cos(t * 11)) / 2 : 0;
    const holding = up && !annoyed && showing && store.talk?.step === 'ticket';
    // 다문 입을 오물오물 옆으로 비비며 씹고, 놀라면 작게 벌어진다. 티켓은 넓게 다문 입으로 문다
    gasp.current.visible = up && !annoyed && shock < STARTLED_SECONDS;
    mouth.current.visible = !gasp.current.visible;
    mouth.current.position.x = RACCOON_MOUTH[0] + (chewing ? Math.sin(t * 5.5) * 0.012 : 0);
    mouth.current.scale.set(holding ? 2.2 : 1 - chew * 0.3, 1 + chew * 0.35, 1);
    // 입에 든 것이 양 볼을 오가며 불룩해진다
    const rolling = Math.sin(t * 2.2);
    const bulge = chewing ? MathUtils.smoothstep(Math.abs(rolling), 0.15, 0.7) * (1.05 + chew * 0.2) : 0;
    for (const [i, side] of SIDES.entries()) {
      const cheek = cheeks.current[i];
      if (!cheek) continue;
      cheek.visible = bulge > 0.02 && Math.sign(rolling) === side;
      cheek.scale.setScalar(Math.max(0.01, bulge));
    }
    if (s.phase === 'drowsy' || annoyed) {
      const { eyes, nod } = dozeAt(annoyed ? 0 : age);
      const k = annoyed ? MathUtils.smootherstep(sulking, 0, CURL_UP) * (1 - MathUtils.smootherstep(sulking, ANNOYED_SECONDS - UNCURL, ANNOYED_SECONDS)) : doze.curl;
      face.current.map = annoyed ? faces.annoyed : faces[eyes];
      joy.current.visible = ticket.current.visible = false;
      // 흥미를 잃고 앞으로 돌아앉아 졸다가, 다리를 접고 앞발 위로 머리를 내려놓는다
      standing.current.rotation.y += shortestTurn(standing.current.rotation.y, CAMERA_YAW) * Math.min(1, delta * 4);
      standing.current.scale.setScalar(1);
      standing.current.position.set(0, 0, 0);
      standing.current.visible = true;
      body.current.visible = tail.current.visible = k < 0.62;
      body.current.position.y = -LIE_DOWN * k;
      const [px, py, pz] = raccoonPivots.head;
      head.current.scale.setScalar(1);
      head.current.position.set(MathUtils.lerp(px, CURLED_HEAD[0], k), MathUtils.lerp(py, CURLED_HEAD[1], k), MathUtils.lerp(pz, CURLED_HEAD[2], k));
      head.current.rotation.set(MathUtils.lerp(-0.16 + nod * 0.52, CURLED_TILT[0], k), CURLED_TILT[1] * k, MathUtils.lerp(nod * 0.1, CURLED_TILT[2], k));
      const [tx, ty, tz] = raccoonPivots.tail;
      tail.current.position.set(tx, ty - LIE_DOWN * k, tz);
      tail.current.rotation.y = Math.sin(t * 1.6) * 0.12 * (1 - k) + k * 1.1;
      // 몸이 내려앉는 동안 안쪽에서 둥글게 만 등이 부풀어 자리를 바꾼다
      curled.current.visible = k > 0.25;
      sleeper.current.visible = false;
      const grow = 0.55 + MathUtils.smoothstep(k, 0.25, 0.95) * 0.45;
      curl.current.scale.set(grow, grow * (1 + Math.sin(t * 1.8) * 0.025 * k), grow);
    } else if (up) {
      standing.current.visible = body.current.visible = tail.current.visible = true;
      curled.current.visible = false;
      body.current.position.y = 0;
      head.current.position.set(...raccoonPivots.head);
      tail.current.position.set(...raccoonPivots.tail);
      const facing = glanceYaw(heading.yaw, Math.atan2(dx, dz), showing);
      standing.current.rotation.y += shortestTurn(standing.current.rotation.y, facing) * Math.min(1, delta * 7);
      const petted = t - raccoon.pettedAt < PET_SECONDS;
      const startled = shock < STARTLED_SECONDS;
      const greeting = !startled && !chewing && t - s.greetedAt < GREET_SECONDS;
      const { y: yaw } = standing.current.rotation;
      standing.current.scale.set(1 + recoil * 0.05, (petted ? 1 + Math.sin(t * 9) * 0.025 : 1) - recoil * 0.12, 1 - recoil * 0.06);
      standing.current.position.set(-Math.sin(yaw) * recoil * 0.12 + Math.cos(yaw) * shake * 0.012, 0, -Math.cos(yaw) * recoil * 0.12 - Math.sin(yaw) * shake * 0.012);
      // 티켓은 입에서 쏙 나와 물린 채로 살랑거린다
      const out = MathUtils.smoothstep(t - s.ticketFrom, 0.15, 0.55);
      ticket.current.visible = holding;
      ticket.current.scale.setScalar(Math.max(0.01, out + Math.sin(out * Math.PI) * 0.35));
      ticket.current.rotation.z = Math.sin(t * 2.6) * 0.05;
      // 웃는 것은 쓰다듬을 때와 반길 때뿐이다. 평소에는 가끔 눈을 깜빡이며 빤히 본다
      face.current.map = petted || greeting ? faces.glad : startled ? faces.startled : shock < STARTLED_SECONDS + BLINK || t % 3.4 < BLINK ? faces.asleep : faces.awake;
      joy.current.visible = startled && !petted;
      head.current.scale.set(1 + chew * 0.035, 1 - chew * 0.035, 1);
      head.current.rotation.x = -0.16 + chew * 0.05 - recoil * 0.2 + (startled ? 0 : Math.sin(t * 2.2) * 0.02);
      head.current.rotation.y = 0;
      head.current.rotation.z = petted ? Math.sin(t * 5) * 0.15 : greeting ? Math.sin(t * 4) * 0.07 : shake * 0.03;
      tail.current.rotation.y = petted || greeting ? Math.sin(t * 12) * 0.4 : startled ? 0 : Math.sin(t * 2.4) * 0.16;
    } else {
      standing.current.visible = false;
      curled.current.visible = sleeper.current.visible = true;
      const breath = 1 + Math.sin(age * 1.8) * 0.025;
      curl.current.scale.set(1, breath, 1);
    }
  });

  const material = <meshLambertMaterial map={faces.awake} vertexColors side={DoubleSide} />;
  return (
    <group ref={root} position={[RACCOON_AT[0], FLOOR, RACCOON_AT[1]]} scale={SIZE} userData={{ figure: true }}>
      <SleepBubbles head={sleeper} nose={RACCOON_NOSE} scale={1.1} asleep={isAsleep} />
      <group position={[0, 0, -0.1]}>
        <FootShade size={1.45} y={0.005} opacity={0.5} />
      </group>
      <group ref={standing} visible={false} rotation={[0, CAMERA_YAW, 0]}>
        <mesh ref={body} geometry={geometry.body}>
          {material}
        </mesh>
        <mesh ref={tail} geometry={geometry.tail} position={raccoonPivots.tail}>
          {material}
        </mesh>
        <mesh ref={head} geometry={geometry.head} position={raccoonPivots.head}>
          <meshLambertMaterial ref={face} map={faces.awake} vertexColors side={DoubleSide} />
          <mesh ref={mouth} geometry={geometry.mouth} position={RACCOON_MOUTH}>
            {material}
          </mesh>
          <mesh ref={gasp} geometry={geometry.gasp} position={RACCOON_MOUTH} visible={false}>
            {material}
          </mesh>
          {SIDES.map((side, i) => (
            <mesh
              key={side}
              ref={(mesh) => {
                cheeks.current[i] = mesh;
              }}
              geometry={geometry.cheeks[i]}
              position={[RACCOON_CHEEK[0] * side, RACCOON_CHEEK[1], RACCOON_CHEEK[2]]}
              visible={false}
            >
              {material}
            </mesh>
          ))}
          <mesh ref={ticket} geometry={geometry.ticket} position={RACCOON_MOUTH} visible={false}>
            <meshBasicMaterial map={ticketMap} alphaTest={0.5} side={DoubleSide} />
          </mesh>
          <Hearts at={[0, 0.66, 0.1]} of={raccoon} />
          <Sparks ref={joy} at={[-0.28, 0.62, 0.1]} color={pocketPalette.me.joy} />
        </mesh>
      </group>
      <group ref={curled} rotation={[0, CAMERA_YAW, 0]}>
        <mesh ref={curl} geometry={geometry.curl}>
          {material}
        </mesh>
        <mesh ref={sleeper} geometry={geometry.head} position={[...CURLED_HEAD]} rotation={[...CURLED_TILT]}>
          <meshLambertMaterial map={faces.asleep} vertexColors side={DoubleSide} />
          <mesh geometry={geometry.mouth} position={RACCOON_MOUTH}>
            {material}
          </mesh>
        </mesh>
      </group>
    </group>
  );
}
