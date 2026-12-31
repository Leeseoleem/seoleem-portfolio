'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import {
  CHIHUAHUA_NOSE,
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
import { DOZE_SECONDS, dozeAt } from '@/lib/pocket/doze';
import { boundAt, FRENZY_SECONDS, frenzyAt } from '@/lib/pocket/frenzy';
import { flinchAt } from '@/lib/pocket/flinch';
import { CAMERA_YAW, chihuahua, GREET_SECONDS, GRUDGE, heading, player, QUIET_SECONDS, raccoon, roomClock, STARTLED_SECONDS } from '@/lib/pocket/runtime';
import { SIDLE_SECONDS, sidleAt } from '@/lib/pocket/sidle';
import { glanceYaw, shortestTurn } from '@/lib/pocket/turn';
import { isDogAsleep, waking } from '@/lib/pocket/waking';
import { passed, playAt, type SfxName } from '@/lib/pocket/sfx';
import { usePocketStore } from '@/stores/usePocketStore';
import { AngerMark } from './AngerMark';
import { Dust } from './Dust';
import { Hearts } from './Hearts';
import { Pants } from './Pants';
import { SleepBubbles } from './SleepBubbles';
import { Sparks } from './Sparks';

const SIZE = 0.62;
/** 화를 다 낸 뒤 이 시간 동안은 딴짓으로 치지 않는다(초) */
const SULK_SECONDS = 4;
/** 쓰다듬으면 좋아하는 시간(초) */
const HAPPY_SECONDS = 2.6;
/** 캐릭터가 이만큼 가까우면 그쪽으로 돌아본다 */
const NOTICE = 2.6;
/** 눈을 깜빡이는 시간(초) */
const BLINK = 0.24;
/** 웅크려 잘 때 머리의 자리. 앞발 위에 턱을 괸다 */
const CURLED_HEAD = [-0.1, 0.01, 0.14] as const;
const CURLED_TILT = [-0.06, -0.12, 0.2] as const;
/** 엎드릴 때 몸이 내려앉는 깊이. 앞다리가 방석 아래로 접혀 들어간다 */
const LIE_DOWN = 0.3;

/** 빙글빙글 돌 때 그리는 원의 반지름과 안쪽으로 기우는 각도 */
const SPIN_RADIUS = 0.2;
const SPIN_LEAN = 0.24;
/** 달리며 떠오르는 높이 */
const HOP = 0.085;
/** 쓰다듬는 동안 1초에 통통 튀는 횟수 */
const HAPPY_HOPS = 2.2;

/** 기분이 풀려 폴짝폴짝 뛰는 횟수와 시간(초), 뛰어오르는 높이 */
const RELIEF_HOPS = 4;
const RELIEF_SECONDS = 2.4;
const RELIEF_HOP = 0.17;

/** 다리를 뻗은(stretch 1) 모양과 배 밑으로 모은(-1) 모양, 대각선의 두 발을 번갈아 든(step 1과 -1) 모양을 섞는다 */
function swingLegs(body: Mesh, stretch: number, step = 0) {
  if (!body.morphTargetInfluences?.length) body.updateMorphTargets();
  const mix = body.morphTargetInfluences;
  if (!mix?.length) return;
  mix[0] = Math.max(0, stretch);
  mix[1] = Math.max(0, -stretch);
  mix[2] = Math.max(0, step);
  mix[3] = Math.max(0, -step);
}

const isAsleep = () => chihuahua.asleep;
const hear = (name: SfxName, options?: Parameters<typeof playAt>[3]) => playAt(name, CUSHION_AT[0], CUSHION_AT[2], options);

/** 한 번 낼름하는 시간, 두 번 낼름하고 다음까지 쉬는 주기(초) */
const LICK_SECONDS = 0.46;
const LICK_EVERY = 2.8;

/** 혀를 든 정도. 0이면 아래로 늘어뜨린 것이고 1이면 코 쪽으로 핥아 올린 것이다. 쓰다듬는 동안에는 쉬지 않는다 */
function lickAt(t: number, eager: boolean) {
  const phase = eager ? t : t % LICK_EVERY;
  if (!eager && phase > LICK_SECONDS * 2) return 0;
  return (1 - Math.cos((phase / LICK_SECONDS) * Math.PI * 2)) / 2;
}

/** 두 번 짖고 한 번 으르렁거리는 것이 한 묶음이다(초) */
const ROUND = 1.6;
const BARK = 0.4;
/** 이만큼 화를 내고 나면 삐져서 등을 돌리고 앉는다 */
const ROUNDS = 3;
const RAGE_SECONDS = STARTLED_SECONDS + ROUND * ROUNDS;

/** 화내기 시작한 뒤 지난 시간으로 지금 할 짓을 정한다 */
function rage(age: number): { mood: ChihuahuaMood; beat: number } {
  if (age < STARTLED_SECONDS) return { mood: 'startled', beat: Math.max(0, Math.sin((age / 0.35) * Math.PI)) * (age < 0.35 ? 1 : 0) };
  const inRound = (age - STARTLED_SECONDS) % ROUND;
  if (inRound < BARK * 2) {
    const phase = (inRound % BARK) / BARK;
    return phase < 0.7 ? { mood: 'bark', beat: Math.sin((phase / 0.7) * Math.PI) } : { mood: 'growl', beat: 0 };
  }
  return { mood: 'growl', beat: 0 };
}

/** 침대 위 방석의 치와와. 웅크려 자다가 캐릭터가 다가오면 놀라 깨서 쳐다보고, 이미 깨어 있으면 웃으며 반긴다. 심심해지면 고개를 까딱이며 졸다가 다시 웅크려 잔다. 캐릭터가 너구리와 놀면 벌떡 일어나 노려보며 세 번 화내고, 그 뒤로는 삐져서 등을 돌리고 앉는다. 화내는 중에 말을 걸어도 홱 돌아앉는다. 쓰다듬을 때마다 돌아보고, 꼬리를 흔들고, 세 번째에 폴짝폴짝 뛰며 풀린다. 너무 많이 쓰다듬으면 기뻐서 빙글빙글 돌다가 헥헥거린다 */
export function Chihuahua() {
  const dog = useRef<Group>(null);
  const sitting = useRef<Mesh>(null);
  const standing = useRef<Mesh>(null);
  const spinFrom = useRef(0);
  const curled = useRef<Mesh>(null);
  const head = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const earL = useRef<Mesh>(null);
  const earR = useRef<Mesh>(null);
  const tongue = useRef<Mesh>(null);
  const tail = useRef<Mesh>(null);
  const bolts = useRef<Group>(null);
  const anger = useRef<Group>(null);
  const state = useRef({ provoked: false, angry: false, since: -SULK_SECONDS, phase: 'asleep' as 'asleep' | 'awake' | 'drowsy', risen: false, from: 0, stirred: 0, startledAt: -10, greetedAt: -10, wasNear: false, turned: false, sidleAt: -10, sidleFrom: 0, sidled: 0, mood: 'calm' as ChihuahuaMood, grounded: false, ran: false });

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
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces],
  );

  useFrame((_, delta) => {
    if (!dog.current || !sitting.current || !standing.current || !curled.current || !head.current || !face.current || !earL.current || !earR.current || !tongue.current || !tail.current || !bolts.current || !anger.current) return;
    const t = roomClock.now;
    const s = state.current;
    const { near: here, talk: talking } = usePocketStore.getState();
    // 이미 등을 돌리고 앉았으면 너구리와 또 놀아도 다시 화내지 않고 삐져 있는다
    if (raccoon.playing && !s.provoked && !s.turned) {
      s.angry = true;
      s.since = t;
      chihuahua.grudge = GRUDGE;
    }
    s.provoked = raccoon.playing;
    if (s.angry && (t - s.since > RAGE_SECONDS || talking?.id === 'chihuahua')) {
      s.angry = false;
      s.turned = true;
      s.since = t;
      hear('curl', { gain: 0.6 });
    }
    const age = t - s.since;
    const gapX = player.x - CUSHION_AT[0];
    const gapZ = player.z - CUSHION_AT[2];
    const toPlayer = Math.atan2(gapX, gapZ);
    const noticed = Math.hypot(gapX, gapZ) < NOTICE;

    // 처음에는 캐릭터와 함께 자다가 침대가 들썩이면 깬다. 그 뒤로는 심심하면 졸고, 자거나 졸 때 다가오면 깜짝 놀란다. 깨어 있었으면 반갑게 웃는다
    const near = here === 'chihuahua';
    const thrilled = t - chihuahua.thrilledAt;
    const wild = thrilled < FRENZY_SECONDS;
    const busy = wild || s.angry || talking?.id === 'chihuahua' || s.turned || age < SULK_SECONDS;
    if ((noticed && player.moving) || busy) s.stirred = t;
    if (!s.risen) {
      if (!isDogAsleep()) {
        s.risen = true;
        s.phase = 'awake';
        s.stirred = t;
        if (!waking.done) s.startledAt = t;
      }
    } else {
      const wakes = s.phase !== 'awake' && (busy || (near && player.moving));
      if (wakes) {
        s.phase = 'awake';
        s.startledAt = t;
        if (!s.angry && !wild) hear('yip');
      } else if (s.phase === 'awake' && t - s.stirred > QUIET_SECONDS) {
        s.phase = 'drowsy';
        s.from = t;
      } else if (s.phase === 'drowsy' && t - s.from > DOZE_SECONDS) {
        s.phase = 'asleep';
        hear('curl', { gain: 0.6 });
      }
    }
    if (near && !s.wasNear && !wild && t - s.startledAt > STARTLED_SECONDS) {
      s.greetedAt = t;
      if (!busy) hear('sniff');
    }
    s.wasNear = near;
    chihuahua.asleep = s.phase === 'asleep';
    const shock = t - s.startledAt;

    if (s.phase !== 'awake') {
      const { eyes, nod, curl: k } = dozeAt(chihuahua.asleep ? DOZE_SECONDS : t - s.from);
      standing.current.visible = tongue.current.visible = bolts.current.visible = anger.current.visible = false;
      sitting.current.visible = tail.current.visible = k < 0.6;
      sitting.current.position.y = -LIE_DOWN * k;
      const [tx, ty, tz] = chihuahuaPivots.tailSitting;
      tail.current.position.set(tx, ty, tz);
      tail.current.rotation.z = 0;
      // 몸이 내려앉는 동안 안쪽에서 둥글게 만 몸이 부풀어 자리를 바꾼다
      curled.current.visible = k > 0.2;
      const grow = 0.55 + MathUtils.smoothstep(k, 0.2, 0.95) * 0.45;
      curled.current.scale.set(grow, grow * (1 + Math.sin(t * 2.1) * 0.03 * k), grow);
      face.current.map = faces[eyes];
      head.current.geometry = geometry.headShut;
      const [hx, hy, hz] = chihuahuaPivots.headSitting;
      head.current.position.set(MathUtils.lerp(hx, CURLED_HEAD[0], k), MathUtils.lerp(hy, CURLED_HEAD[1], k), MathUtils.lerp(hz, CURLED_HEAD[2], k));
      head.current.rotation.set(MathUtils.lerp(-0.16 + nod * 0.55, CURLED_TILT[0] + Math.sin(t * 2.1) * 0.012, k), CURLED_TILT[1] * k, MathUtils.lerp(nod * 0.1, CURLED_TILT[2], k));
      // 귀는 졸수록 처지고, 잘 때는 뒤로 눕는다
      const droop = Math.max(nod * 0.14, k * 0.34);
      earL.current.rotation.z = -droop;
      earR.current.rotation.z = droop;
      dog.current.position.set(0, 0.11, 0);
      dog.current.scale.setScalar(1);
      dog.current.rotation.y += shortestTurn(dog.current.rotation.y, CAMERA_YAW) * Math.min(1, delta * 4);
      return;
    }
    curled.current.visible = false;
    tail.current.visible = true;
    sitting.current.position.y = 0;
    head.current.position.x = chihuahuaPivots.headSitting[0];
    head.current.position.z = chihuahuaPivots.headSitting[2];
    head.current.rotation.y = 0;
    if (wild) {
      const { standing: running, angle, speed, up, squash, pitch, stretch, pant } = frenzyAt(thrilled);
      const breath = Math.sin(t * 21) * pant;
      // 바닥을 디딜 때마다 발소리가 나고, 다 돌면 털썩 앉아 숨을 헐떡인다
      const grounded = squash > 0.02;
      if (running && grounded && !s.grounded) hear('patter');
      s.grounded = grounded;
      if (!running && s.ran) hear('plop');
      s.ran = running;
      if (!running && pant > 0.12 && passed(t - delta, t, (Math.PI * 2) / 21)) hear('pant', { gain: 0.4 + pant * 0.6 });
      chihuahua.upset = false;
      bolts.current.visible = anger.current.visible = false;
      sitting.current.visible = !running;
      standing.current.visible = running;
      tongue.current.visible = true;
      head.current.geometry = geometry.headShut;
      face.current.map = running || t % 3.1 < BLINK ? faces.happy : faces.calm;
      if (running) {
        // 방방 뛰다가 제 꼬리를 쫓듯 작은 원을 그리며 달린다. 몸은 안쪽으로 기운다
        if (thrilled < delta * 2) spinFrom.current = dog.current.rotation.y;
        const yaw = spinFrom.current + angle;
        const r = SPIN_RADIUS * Math.min(1, speed * 1.6);
        dog.current.rotation.set(pitch, yaw, -SPIN_LEAN * speed);
        dog.current.position.set(-Math.cos(yaw) * r, 0.11 + up * HOP, Math.sin(yaw) * r);
        dog.current.scale.set(1 + squash * 0.06, 1 - squash * 0.13 + up * 0.03, 1 + squash * 0.05);
        swingLegs(standing.current, stretch);
      } else {
        dog.current.rotation.x = 0;
        dog.current.rotation.y += shortestTurn(dog.current.rotation.y, noticed ? glanceYaw(heading.yaw, toPlayer, talking?.id === 'chihuahua') : CAMERA_YAW) * Math.min(1, delta * 5);
        dog.current.position.set(0, 0.11, 0);
        // 털썩 앉으며 한 번 눌렸다가 펴진다
        const plop = MathUtils.smoothstep(pant, 0.92, 1) * 0.12;
        dog.current.scale.set(1 + breath * 0.02 + plop * 0.5, 1 + breath * 0.035 - plop, 1 + breath * 0.02 + plop * 0.5);
      }
      const [, headY] = running ? chihuahuaPivots.headStanding : chihuahuaPivots.headSitting;
      // 몸이 앞뒤로 흔들려도 머리는 앞을 보려고 버틴다
      head.current.position.y = headY + breath * 0.012 - squash * 0.02;
      head.current.rotation.x = -0.22 - pitch * 0.75 + breath * 0.07;
      head.current.rotation.z = 0;
      // 귀는 뛰어오를 때 눕고 내려올 때 들린다. 숨을 고를 때는 혀를 길게 빼고 헐떡인다
      const flap = running ? 0.14 + speed * 0.16 + stretch * 0.14 : 0.1 * pant;
      earL.current.rotation.z = -flap;
      earR.current.rotation.z = flap;
      tongue.current.rotation.x = 0.1 + breath * 0.22 - stretch * 0.25;
      tongue.current.scale.set(1, 1 + pant * 0.45, 1);
      const [tx, ty, tz] = running ? chihuahuaPivots.tailStanding : chihuahuaPivots.tailSitting;
      tail.current.position.set(tx, ty, tz);
      tail.current.rotation.z = Math.sin(t * 18) * (running ? 0.55 : 0.25);
      return;
    }
    dog.current.rotation.x = dog.current.rotation.z = 0;
    // 한 번 쓰다듬으면 일어서서 종종걸음으로 돌아선 뒤 앉는다
    if (s.turned && !s.angry && chihuahua.grudge < GRUDGE) {
      s.sidleAt = t;
      s.sidled = 0;
    }
    if (chihuahua.grudge < GRUDGE) s.turned = false;
    // 기분이 풀리면 서서 폴짝폴짝 뛴다
    const relieved = t - chihuahua.relievedAt;
    const leaping = !s.angry && relieved < RELIEF_SECONDS;
    const leap = (relieved / RELIEF_SECONDS) * RELIEF_HOPS;
    const sidling = !s.angry && !leaping && t - s.sidleAt < SIDLE_SECONDS;
    const walk = sidling ? sidleAt(t - s.sidleAt) : null;
    swingLegs(standing.current, leaping ? Math.sin(leap * Math.PI * 2) * 0.4 : 0, walk?.step);
    // 쓰다듬으면 앉은 채로 통통 튄다
    const joy = boundAt(leaping ? leap : (t - chihuahua.pettedAt) * HAPPY_HOPS);
    if (leaping && joy.squash > 0.02 && !s.grounded) hear('patter');
    s.grounded = joy.squash > 0.02;
    // 한번 삐지면 충분히 달래 줄 때까지 뚱해 있다
    const petted = t - chihuahua.pettedAt;
    const content: ChihuahuaMood = chihuahua.grudge > 0 ? 'sulk' : petted < HAPPY_SECONDS ? 'happy' : 'calm';
    const { mood, beat }: { mood: ChihuahuaMood; beat: number } = s.angry ? rage(age) : { mood: shock < STARTLED_SECONDS && content === 'calm' ? 'startled' : content === 'calm' && (shock < STARTLED_SECONDS + BLINK || t % 3.1 < BLINK) ? 'asleep' : content, beat: 0 };
    if (mood === 'bark' && s.mood !== 'bark') hear('bark');
    if (s.angry && mood === 'startled' && s.mood !== 'startled') hear('yip');
    if (mood === 'growl' && passed(t - delta, t, ROUND, s.since + STARTLED_SECONDS + BARK * 2)) hear('growl');
    s.mood = mood;
    chihuahua.upset = s.angry || content === 'sulk';
    // 두 번째 쓰다듬을 때부터 꼬리가 슬쩍슬쩍 흔들린다
    const eased = s.angry ? 0 : GRUDGE - chihuahua.grudge;
    const wagging = mood === 'sulk' && eased > 1;
    const happy = mood === 'happy';
    const calm = !s.angry && (content === 'calm' || happy);
    const growling = mood === 'growl';
    const greeting = !s.angry && content === 'calm' && mood !== 'startled' && t - s.greetedAt < GREET_SECONDS;

    const upright = s.angry || leaping || !!walk?.standing;
    sitting.current.visible = !upright;
    standing.current.visible = upright;
    head.current.geometry = mood === 'bark' ? geometry.headOpen : geometry.headShut;
    face.current.map = greeting ? faces.happy : faces[mood];
    // 혀는 내민 채로 위아래로 흔들며 낼름한다. 쉴 때도 살랑이고, 놀라거나 삐졌을 때만 집어넣는다
    const lick = lickAt(t, happy);
    tongue.current.visible = calm && mood !== 'startled';
    tongue.current.rotation.x = 0.1 - lick * 1.15 + Math.sin(t * 5) * 0.09;
    tongue.current.scale.set(1, 0.85 + lick * 0.3, 1);
    bolts.current.visible = mood === 'startled' || mood === 'bark';
    bolts.current.scale.setScalar(1 + beat * 0.2);
    anger.current.visible = growling;
    anger.current.scale.setScalar(1 + Math.sin(t * 9) * 0.1);

    const ease = Math.min(1, delta * 10);
    const snap = Math.min(1, delta * 22);
    // 놀라는 순간 움찔하며 물러난다
    const { recoil, shake, hop } = flinchAt(s.angry ? Infinity : shock);
    dog.current.position.y = 0.11 + hop * 0.05 + beat * 0.09 + (happy ? joy.up * (leaping ? RELIEF_HOP : 0.045) : 0);
    // 으르렁거릴 때는 몸을 부르르 떤다
    const { y: yaw } = dog.current.rotation;
    dog.current.position.x = (growling ? Math.sin(t * 46) * 0.006 : 0) - Math.sin(yaw) * recoil * 0.1 + Math.cos(yaw) * shake * 0.012;
    dog.current.position.z = -Math.cos(yaw) * recoil * 0.1 - Math.sin(yaw) * shake * 0.012;
    const press = happy ? joy.squash * (leaping ? 2 : 1) : 0;
    dog.current.scale.set(1 + recoil * 0.05 + press * 0.03, 1 - recoil * 0.12 - press * 0.06, 1 - recoil * 0.05 + press * 0.03);
    // 화가 났으면 얼굴이 옆으로 돌아가더라도 캐릭터를 똑바로 노려본다. 가까이 오면 캐릭터를 돌아보고, 꼬리를 흔들 때는 꼬리가 보이게 더 옆으로 돈다
    const chatting = talking?.id === 'chihuahua';
    const facing = s.angry ? toPlayer : chatting || noticed || s.turned ? glanceYaw(chatting ? heading.yaw : CAMERA_YAW, toPlayer, chatting && !wagging) + (s.turned ? Math.PI : 0) : CAMERA_YAW;
    if (walk) {
      if (s.sidleAt === t) s.sidleFrom = shortestTurn(facing, yaw);
      if (walk.count > s.sidled) hear('patter', { gain: 0.5 });
      s.sidled = walk.count;
      dog.current.rotation.y = facing + s.sidleFrom * (1 - walk.turned);
      // 발을 든 쪽으로 살짝 기울고, 일어서고 앉을 때 몸이 눌렸다 펴진다
      dog.current.rotation.z = walk.step * 0.035;
      dog.current.position.y += Math.abs(walk.step) * 0.012;
      dog.current.scale.y *= 1 - walk.squash * 0.1;
    } else {
      dog.current.rotation.y += shortestTurn(dog.current.rotation.y, facing) * ease;
    }
    const [, headY] = upright ? chihuahuaPivots.headStanding : chihuahuaPivots.headSitting;
    head.current.position.y += (headY - head.current.position.y) * snap;
    // 카메라가 위에서 내려다보므로 얼굴을 늘 조금 든다. 화났을 때만 고개를 낮춰 캐릭터를 노려보고, 짖을 때마다 치켜든다
    const nod = mood === 'bark' ? 0.02 - beat * 0.2 : growling ? 0.12 : mood === 'startled' ? -0.16 - recoil * 0.2 : mood === 'sulk' ? -0.2 : happy ? -0.34 : -0.16 + Math.sin(t * 1.6) * 0.03;
    head.current.rotation.x += (nod - head.current.rotation.x) * snap;
    head.current.rotation.z += ((happy ? Math.sin(t * 5) * 0.13 : calm ? Math.sin(t * 0.7) * 0.1 : 0) - head.current.rotation.z) * ease;
    // 귀는 가끔 쫑긋하고, 뚱할 때 살짝, 쓰다듬으면 푹 눕는다
    const fold = happy ? 0.42 : calm ? Math.max(0, Math.sin(t * 2.3) - 0.92) * 3 : mood === 'sulk' ? 0.16 + eased * 0.1 : recoil * 0.3;
    earL.current.rotation.z += (-fold - earL.current.rotation.z) * ease;
    earR.current.rotation.z += (fold - earR.current.rotation.z) * ease;
    const [tx, ty, tz] = upright ? chihuahuaPivots.tailStanding : chihuahuaPivots.tailSitting;
    tail.current.position.set(tx, ty, tz);
    tail.current.rotation.z = calm ? Math.sin(t * (happy || greeting ? 18 : 4)) * (happy || greeting ? 0.6 : 0.3) : wagging ? Math.sin(t * 9) * 0.5 : 0;
  });

  const material = <meshLambertMaterial map={faces.calm} vertexColors side={DoubleSide} />;
  return (
    <group position={[...CUSHION_AT]} scale={SIZE}>
      <mesh geometry={geometry.cushion} rotation={[0, CAMERA_YAW, 0]}>
        {material}
      </mesh>
      <SleepBubbles head={head} nose={CHIHUAHUA_NOSE} asleep={isAsleep} />
      <Dust of={dog} />
      <group ref={dog} position={[0, 0.11, 0]} rotation={[0, CAMERA_YAW, 0, 'YXZ']} userData={{ figure: true }}>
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
          <Pants at={[0, chihuahuaPivots.headSitting[1] + 0.12, 0.38]} />
          <mesh ref={tail} geometry={geometry.tail} position={chihuahuaPivots.tailSitting}>
            {material}
          </mesh>
          <mesh ref={head} geometry={geometry.headShut} position={chihuahuaPivots.headSitting}>
            <meshLambertMaterial ref={face} map={faces.calm} vertexColors side={DoubleSide} />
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
