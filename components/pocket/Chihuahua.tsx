'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import {
  chihuahuaPivots,
  makeChihuahuaCurl,
  makeChihuahuaEar,
  makeChihuahuaFaces,
  makeChihuahuaHead,
  makeChihuahuaSitting,
  makeChihuahuaStanding,
  makeChihuahuaTail,
  makeChihuahuaTongue,
  makeCushion,
  type ChihuahuaMood,
} from '@/lib/pocket/chihuahua';
import { CUSHION_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { CAMERA_YAW, chihuahua, glance, heading, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { shortestTurn } from '@/lib/pocket/turn';
import { isDogAsleep, waking } from '@/lib/pocket/waking';
import { usePocketStore } from '@/stores/usePocketStore';
import { AngerMark } from './AngerMark';
import { Hearts } from './Hearts';
import { SleepLetters } from './SleepLetters';
import { Sparks } from './Sparks';

const SIZE = 0.62;
/** 화낼 때 너구리 쪽으로 트는 각도. 얼굴이 화면에서 사라지지 않을 만큼만 돈다 */
const GLARE = 0.45;
/** 너구리가 티켓을 준 것을 보고 놀라는 시간, 그 뒤 짖어 대는 시간, 너구리와 헤어진 뒤 뚱해 있는 시간(초) */
const STARTLED_SECONDS = 0.7;
const BARKING_SECONDS = 5.6;
const SULK_SECONDS = 4;
/** 너구리가 티켓을 꺼내는 것을 먼저 보여 준 뒤 카메라를 부르고, 이만큼 붙잡아 둔다(초) */
const GLANCE_AFTER = 1.9;
const GLANCE_SECONDS = 3.2;
/** 쓰다듬으면 좋아하는 시간(초) */
const HAPPY_SECONDS = 2.6;
/** 자다 깨서 놀란 얼굴로 있는 시간(초) */
const WOKEN_SECONDS = 0.75;
/** 캐릭터가 이만큼 가까우면 그쪽으로 돌아본다 */
const NOTICE = 2.6;
/** 웅크려 잘 때 머리의 자리. 앞발 위에 턱을 괸다 */
const CURLED_HEAD = [-0.1, 0.045, 0.2] as const;

/** 두 번 짖고 한 번 으르렁거리는 것이 한 묶음이다(초) */
const ROUND = 1.6;
const BARK = 0.4;

/** 화내기 시작한 뒤 지난 시간으로 지금 할 짓을 정한다 */
function rage(age: number): { mood: ChihuahuaMood; beat: number } {
  if (age < STARTLED_SECONDS) return { mood: 'startled', beat: Math.max(0, Math.sin((age / 0.35) * Math.PI)) * (age < 0.35 ? 1 : 0) };
  const inRound = (age - STARTLED_SECONDS) % ROUND;
  if (age < STARTLED_SECONDS + BARKING_SECONDS && inRound < BARK * 2) {
    const phase = (inRound % BARK) / BARK;
    return phase < 0.7 ? { mood: 'bark', beat: Math.sin((phase / 0.7) * Math.PI) } : { mood: 'growl', beat: 0 };
  }
  return { mood: 'growl', beat: 0 };
}

/** 침대 위 방석의 치와와. 처음에는 웅크려 자다가 캐릭터가 일어나는 기척에 깬다. 캐릭터가 너구리에게 티켓을 받으면 벌떡 일어나 짖고, 너구리가 졸기 시작하면 앉아서 뚱해 있다. 쓰다듬으면 금세 풀린다 */
export function Chihuahua() {
  const dog = useRef<Group>(null);
  const sitting = useRef<Mesh>(null);
  const standing = useRef<Mesh>(null);
  const curled = useRef<Mesh>(null);
  const head = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const earL = useRef<Mesh>(null);
  const earR = useRef<Mesh>(null);
  const tongue = useRef<Mesh>(null);
  const tail = useRef<Mesh>(null);
  const bolts = useRef<Group>(null);
  const anger = useRef<Group>(null);
  const state = useRef({ angry: false, since: -SULK_SECONDS, glanceFrom: null as number | null, wokeAt: null as number | null });

  const geometry = useMemo(
    () => ({
      headShut: makeChihuahuaHead('shut'),
      headOpen: makeChihuahuaHead('open'),
      earL: makeChihuahuaEar(1),
      earR: makeChihuahuaEar(-1),
      tongue: makeChihuahuaTongue(),
      sitting: makeChihuahuaSitting(),
      standing: makeChihuahuaStanding(),
      curled: makeChihuahuaCurl(),
      tail: makeChihuahuaTail(),
      cushion: makeCushion(),
    }),
    [],
  );
  const faces = useMemo(() => makeChihuahuaFaces(), []);
  useEffect(
    () => () => {
      glance.on = false;
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces],
  );

  useFrame((_, delta) => {
    if (!dog.current || !sitting.current || !standing.current || !curled.current || !head.current || !face.current || !earL.current || !earR.current || !tongue.current || !tail.current || !bolts.current || !anger.current) return;
    const t = roomClock.now;
    const s = state.current;
    if (raccoon.playing !== s.angry) {
      s.angry = raccoon.playing;
      s.since = t;
      s.glanceFrom = null;
    }
    // 캐릭터와 함께 웅크려 자다가, 침대가 들썩이면 깜짝 놀라 일어나 캐릭터를 본다
    const asleep = isDogAsleep();
    if (!asleep && s.wokeAt === null) s.wokeAt = waking.done ? t - WOKEN_SECONDS : t;
    const woken = s.wokeAt === null ? 0 : t - s.wokeAt;
    if (asleep) {
      sitting.current.visible = standing.current.visible = tongue.current.visible = tail.current.visible = false;
      bolts.current.visible = anger.current.visible = false;
      curled.current.visible = true;
      curled.current.scale.y = 1 + Math.sin(t * 2.1) * 0.03;
      face.current.map = faces.asleep;
      head.current.position.set(...CURLED_HEAD);
      head.current.rotation.set(-0.06 + Math.sin(t * 2.1) * 0.012, -0.12, 0.2);
      // 귀는 뒤로 눕힌다
      earL.current.rotation.z = -0.34;
      earR.current.rotation.z = 0.34;
      dog.current.position.y = 0.11;
      return;
    }
    curled.current.visible = false;
    tail.current.visible = true;
    const talking = usePocketStore.getState().talk;
    const age = t - s.since;
    // 삐진 채로 말을 걸었으면 달래 줄 때까지 풀지 않는다. 쓰다듬은 뒤로는 다시 뚱해지지 않는다
    const waiting = talking?.id === 'chihuahua' && talking.angry && talking.step === 'start';
    const petted = t - chihuahua.pettedAt;
    const content: ChihuahuaMood = petted < HAPPY_SECONDS ? 'happy' : (age < SULK_SECONDS && petted > age) || waiting ? 'sulk' : 'calm';
    const { mood, beat }: { mood: ChihuahuaMood; beat: number } = s.angry ? rage(age) : { mood: woken < WOKEN_SECONDS ? 'startled' : content, beat: 0 };
    // 화를 낼 때마다 한 번만, 대화를 마치고 멈춰 있을 때 비춘다. 걷기 시작하면 바로 놓아 준다
    if (s.angry && s.glanceFrom === null && !talking && !player.moving && age > GLANCE_AFTER) s.glanceFrom = t;
    if (glance.on && player.moving) s.glanceFrom = -GLANCE_SECONDS;
    glance.on = s.angry && s.glanceFrom !== null && t - s.glanceFrom < GLANCE_SECONDS;
    chihuahua.upset = s.angry || mood === 'sulk';
    const happy = mood === 'happy';
    const calm = mood === 'calm' || happy;
    const growling = mood === 'growl';

    sitting.current.visible = !s.angry;
    standing.current.visible = s.angry;
    head.current.geometry = mood === 'bark' ? geometry.headOpen : geometry.headShut;
    face.current.map = faces[mood];
    tongue.current.visible = calm;
    tongue.current.rotation.x = Math.sin(t * 5) * 0.08;
    bolts.current.visible = mood === 'startled' || mood === 'bark';
    bolts.current.scale.setScalar(1 + beat * 0.2);
    anger.current.visible = growling;
    anger.current.scale.setScalar(1 + Math.sin(t * 9) * 0.1);

    const ease = Math.min(1, delta * 10);
    const snap = Math.min(1, delta * 22);
    // 깨는 순간 한 번 폴짝 뛴다
    const jump = Math.sin(MathUtils.clamp(woken / 0.35, 0, 1) * Math.PI) * 0.12;
    dog.current.position.y = 0.11 + jump + beat * 0.09 + (happy ? Math.abs(Math.sin(t * 7)) * 0.025 : 0);
    // 으르렁거릴 때는 몸을 부르르 떤다
    dog.current.position.x = growling ? Math.sin(t * 46) * 0.006 : 0;
    // 가까이 오면 캐릭터를 돌아본다. 말을 걸었을 때는 얼굴이 보이게 화면과 캐릭터의 중간을 본다
    const gapX = player.x - CUSHION_AT[0];
    const gapZ = player.z - CUSHION_AT[2];
    const toPlayer = Math.atan2(gapX, gapZ);
    const noticed = Math.hypot(gapX, gapZ) < NOTICE;
    const facing = talking?.id === 'chihuahua' ? heading.yaw + shortestTurn(heading.yaw, toPlayer) * 0.45 : noticed ? toPlayer : CAMERA_YAW + (s.angry ? GLARE : 0);
    dog.current.rotation.y += shortestTurn(dog.current.rotation.y, facing) * ease;
    const [, headY] = s.angry ? chihuahuaPivots.headStanding : chihuahuaPivots.headSitting;
    head.current.position.y += (headY - head.current.position.y) * snap;
    // 카메라가 위에서 내려다보므로 얼굴을 늘 조금 든다. 짖을 때는 더 치켜든다
    const nod = mood === 'bark' ? -0.3 - beat * 0.2 : growling ? -0.36 : mood === 'startled' ? -0.3 : mood === 'sulk' ? -0.2 : happy ? -0.34 : -0.16 + Math.sin(t * 1.6) * 0.03;
    head.current.rotation.x += (nod - head.current.rotation.x) * snap;
    head.current.rotation.z += ((happy ? Math.sin(t * 5) * 0.13 : calm ? Math.sin(t * 0.7) * 0.1 : 0) - head.current.rotation.z) * ease;
    // 귀는 가끔 쫑긋하고, 뚱할 때 살짝, 쓰다듬으면 푹 눕는다
    const fold = happy ? 0.42 : calm ? Math.max(0, Math.sin(t * 2.3) - 0.92) * 3 : mood === 'sulk' ? 0.16 : 0;
    earL.current.rotation.z += (-fold - earL.current.rotation.z) * ease;
    earR.current.rotation.z += (fold - earR.current.rotation.z) * ease;
    const [tx, ty, tz] = s.angry ? chihuahuaPivots.tailStanding : chihuahuaPivots.tailSitting;
    tail.current.position.set(tx, ty, tz);
    tail.current.rotation.z = calm ? Math.sin(t * (happy ? 18 : 7)) * (happy ? 0.6 : 0.45) : 0;
  });

  const material = <meshLambertMaterial map={faces.calm} vertexColors flatShading side={DoubleSide} />;
  return (
    <group position={[...CUSHION_AT]} scale={SIZE}>
      <mesh geometry={geometry.cushion} rotation={[0, CAMERA_YAW, 0]}>
        {material}
      </mesh>
      <SleepLetters at={[-0.05, 0.72, 0.2]} scale={1.1} asleep={isDogAsleep} />
      <group ref={dog} position={[0, 0.11, 0]} rotation={[0, CAMERA_YAW, 0]}>
        <group position={[0, 0, 0.09]}>
          <mesh ref={sitting} geometry={geometry.sitting}>
            {material}
          </mesh>
          <mesh ref={standing} geometry={geometry.standing} visible={false}>
            {material}
          </mesh>
          <mesh ref={curled} geometry={geometry.curled} visible={false}>
            {material}
          </mesh>
          <mesh ref={tail} geometry={geometry.tail} position={chihuahuaPivots.tailSitting}>
            {material}
          </mesh>
          <mesh ref={head} geometry={geometry.headShut} position={chihuahuaPivots.headSitting}>
            <meshLambertMaterial ref={face} map={faces.calm} vertexColors flatShading side={DoubleSide} />
            <mesh ref={earL} geometry={geometry.earL} position={chihuahuaPivots.earL}>
              {material}
            </mesh>
            <mesh ref={earR} geometry={geometry.earR} position={chihuahuaPivots.earR}>
              {material}
            </mesh>
            <mesh ref={tongue} geometry={geometry.tongue} position={chihuahuaPivots.tongue}>
              {material}
            </mesh>
            <Sparks ref={bolts} at={[-0.34, 0.62, 0.1]} color={pocketPalette.me.joy} />
            <Hearts at={[0, 0.72, 0.1]} of={chihuahua} />
            <AngerMark ref={anger} at={[-0.46, 0.66, 0.12]} color={pocketPalette.chihuahua.anger} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
