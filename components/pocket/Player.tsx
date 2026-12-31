'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { AVATAR_NOSE, makeAvatar, makeAvatarTextures, makeWavingArm, pivots, type AvatarPart, type Mood } from '@/lib/pocket/avatar';
import { makeArmBender } from '@/lib/pocket/bend-arm';
import { isAnimal } from '@/lib/pocket/closeups';
import { canStand, findThing, nearestThing, WALK_SPEED } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { chihuahua, closeup, heading, input, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { shortestTurn } from '@/lib/pocket/turn';
import { focusZ, isAsleep, poseAt, WAKE_SECONDS, waking, wakePose } from '@/lib/pocket/waking';
import { isGreeting, isStartled, stopGreeting, waveArm } from '@/lib/pocket/wave';
import { passed, play } from '@/lib/pocket/sfx';
import { usePocketStore } from '@/stores/usePocketStore';
import { FootShade } from './FootShade';
import { SleepBubbles } from './SleepBubbles';
import { Sparks } from './Sparks';

/** 처음 한 번, 침대에서 자다가 일어나 내려온다. 끝나면 true다 */
function wake(dt: number) {
  if (waking.done) return true;
  waking.t = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? WAKE_SECONDS : waking.t + dt;
  const pose = poseAt(waking.t);
  player.x = pose.x;
  player.z = focusZ(pose);
  player.yaw = pose.yaw;
  waking.done = waking.t >= WAKE_SECONDS;
  return waking.done;
}

/**
 * 한 프레임만큼 옮긴다. 이동 키가 눌려 있으면 그쪽이 먼저고, 아니면 찾아 둔 길을 따라간다.
 * 벽이나 가구에 비스듬히 부딪히면 멈추지 않고 미끄러지게 두 축을 따로 본다.
 */
function step(dt: number) {
  const store = usePocketStore.getState();
  // 목적지를 받으면 화면을 보고 잠깐 놀란 뒤 출발한다
  if (feeling.shown === 'surprised' && store.heading) {
    player.moving = false;
    player.yaw += shortestTurn(player.yaw, heading.yaw) * Math.min(1, dt * 16);
    return;
  }
  let dx = 0;
  let dz = 0;
  if (store.arrived && !store.opened && !store.talk && (input.x || input.y)) {
    if (player.path.length || store.heading) {
      player.path = [];
      store.cancelWalk();
    }
    const length = Math.hypot(input.x, input.y);
    const ix = input.x / length;
    const iy = input.y / length;
    // 화면에서 위가 방에서는 비스듬한 방향이라 카메라 각도만큼 돌린다
    dx = ix * Math.cos(heading.yaw) - iy * Math.sin(heading.yaw);
    dz = -ix * Math.sin(heading.yaw) - iy * Math.cos(heading.yaw);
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

  const near = nearestThing(player.x, player.z);
  if (near !== store.near) store.setNear(near);

  // 말을 걸면 상대를 본다. 표정을 지을 때는 화면 쪽으로 돌아보고, 그 밖에는 걷던 쪽을 그대로 본다
  const facing = store.talk && findThing(store.talk.id);
  const showing = feeling.shown !== 'plain' && !feeling.company && !store.opened;
  const greeting = isGreeting();
  const target = player.moving ? Math.atan2(dx, dz) : greeting ? heading.yaw : facing ? Math.atan2(facing.center[0] - player.x, facing.center[2] - player.z) : showing ? heading.yaw : player.yaw;
  player.yaw += shortestTurn(player.yaw, target) * Math.min(1, dt * 12);

  if (store.heading && !player.path.length) {
    if (near === store.heading) store.interact(store.heading);
    else store.cancelWalk();
  }
}

/** 걸을 때 팔다리가 흔들리는 빠르기. 반 바퀴마다 한 발씩 딛는다 */
const STRIDE = 11;
/** 러그 위에서는 발소리가 폭신하다. 러그의 가운데와 반너비다 */
const onRug = () => Math.abs(player.x - 0.4) < 1.45 && Math.abs(player.z - 1.1) < 1.02;

/** 동물을 쓰다듬는 시간(초). 이동안 손을 뻗는다 */
const PET_SECONDS = 2.2;
/** 쓰다듬는 손의 빠르기. 한 번 오갈 때마다 스윽 소리가 난다 */
const PET_SPEED = 9;
/** 손을 뻗는 각도. 치와와는 침대 위에, 너구리는 바닥에 있다 */
const REACH_BED = -1.75;
const REACH_FLOOR = -1.15;

const lastPet = () => Math.max(chihuahua.pettedAt, chihuahua.soothedAt, raccoon.pettedAt);

type SparkKind = 'joy' | 'startle';

/** 상황이 바뀐 순간에 짓는 표정. 정한 시간이 지나면 평소 얼굴로 돌아온다 */
/** 방의 가구에 비해 캐릭터를 크게 세워 표정이 읽히게 한다 */
const SIZE = 1.4;

const feeling = { mood: 'plain' as Mood, until: 0, idleSince: 0, shown: 'plain' as Mood, sparkling: false, company: false };
/** 이만큼 가만히 두면 시큰둥해진다(초) */
const BORED_AFTER = 9;

/** sparkling이 false면 머리 옆에 튀는 줄 없이 표정만 짓는다 */
function feel(mood: Mood, now: number, seconds: number, sparkling = true) {
  feeling.sparkling = sparkling;
  feeling.mood = mood;
  feeling.until = now + seconds;
}

/**
 * 지금 지을 표정을 고른다.
 * 목적지를 받으면 놀람, 너구리에게 티켓을 받으면 활짝 웃음, 자고 일어나면 활짝, 내용을 보고 나면 눈웃음, 오래 두면 시큰둥, 나머지는 기본이다.
 * 눌리면 놀란 뒤 활짝 웃는다. 동물 곁에서는 늘 웃는다. 놀라거나 시큰둥해지지 않는다.
 */
function pickMood(now: number, before: Snapshot): Mood {
  const { arrived, opened, heading: goal, near, talk } = usePocketStore.getState();
  const beside = talk?.id ?? near;
  feeling.company = arrived && !opened && beside !== null && isAnimal(beside);
  if (arrived && !before.arrived) feel('happy', now, 2.2, false);
  if (goal && goal !== before.heading) feel(isAnimal(goal) ? 'smile' : 'surprised', now, 0.55);
  if (raccoon.tickets !== before.tickets) feel('happy', now, 1.8);
  if (lastPet() > before.pettedAt) feel('smile', now, PET_SECONDS);
  if (!opened && before.opened) feel('smile', now, 2.2);
  before.arrived = arrived;
  before.tickets = raccoon.tickets;
  before.pettedAt = lastPet();
  before.opened = opened;
  before.heading = goal;

  if (player.moving || opened || talk || goal) stopGreeting();
  const greeting = isGreeting();
  if (player.moving || opened || !arrived || feeling.company || greeting) feeling.idleSince = now;
  if (greeting) {
    const startled = isStartled();
    if (startled !== before.startled) play(startled ? 'startle' : 'hello');
    before.startled = startled;
    feeling.sparkling = startled;
    return feeling.sparkling && !feeling.company ? 'surprised' : 'happy';
  }
  before.startled = false;
  if (now < feeling.until) return feeling.mood;
  if (feeling.company) return 'smile';
  return now - feeling.idleSince > BORED_AFTER ? 'bored' : 'plain';
}

type Snapshot = Pick<ReturnType<typeof usePocketStore.getState>, 'arrived' | 'opened' | 'heading'> & { tickets: number; pettedAt: number; startled: boolean };

const sparksOf: Partial<Record<Mood, SparkKind>> = { happy: 'joy', surprised: 'startle' };
const parts = ['torso', 'armL', 'armR', 'legL', 'legR', 'head'] as const satisfies readonly AvatarPart[];

/** 방 안을 돌아다니는 캐릭터. 짧은 단발에 둥근 안경, 회색 후드티 차림이다 */
export function Player() {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const limbs = useRef<Partial<Record<AvatarPart, Mesh | null>>>({});
  const sleeper = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const sparks = useRef<Partial<Record<SparkKind, Group | null>>>({});
  const before = useRef<Snapshot>({ arrived: false, tickets: raccoon.tickets, pettedAt: lastPet(), startled: false, opened: null, heading: null });

  const geometry = useMemo(() => makeAvatar(), []);
  const wavingArm = useMemo(() => makeWavingArm(), []);
  const bendArm = useMemo(() => makeArmBender(wavingArm), [wavingArm]);
  const maps = useMemo(() => makeAvatarTextures(), []);
  useEffect(
    () => () => {
      for (const g of Object.values(geometry)) g.dispose();
      wavingArm.dispose();
      for (const map of Object.values(maps)) map.dispose();
    },
    [geometry, wavingArm, maps],
  );

  useFrame((_, delta) => {
    // 탭을 떠났다 돌아오면 한 프레임이 길어져 벽을 뚫는다
    const dt = Math.min(delta, 0.05);
    const awake = wake(dt);
    if (awake) step(dt);
    const { head, armL, armR, legL, legR } = limbs.current;
    if (!root.current || !body.current || !face.current || !head || !armL || !armR || !legL || !legR || !shadow.current) return;
    const t = roomClock.now;
    root.current.position.set(player.x, 0, player.z);
    root.current.rotation.y = player.yaw;
    if (!awake) {
      const p = wakePose;
      root.current.position.set(p.x, p.y, p.z);
      root.current.rotation.x = p.pitch;
      body.current.scale.set(1 + p.squash * 0.6, 1 - p.squash, 1 + p.squash * 0.6);
      legL.rotation.x = legR.rotation.x = p.legs;
      armL.rotation.x = armR.rotation.x = p.arms;
      head.rotation.set(p.nod - 0.1 * (1 + p.pitch / (Math.PI / 2)), 0, 0);
      face.current.map = maps[p.mood];
      shadow.current.visible = p.y < 0.4 && p.x > -2.3;
      player.moving = false;
      player.focus = true;
      return;
    }
    root.current.rotation.x = 0;
    // 물건을 들여다볼 때는 캐릭터의 눈으로 보는 셈이라, 등이 화면을 가리지 않게 비켜 준다
    const talking = usePocketStore.getState().talk;
    root.current.visible = !talking || isAnimal(talking.id) || closeup.k < 0.3;
    body.current.scale.setScalar(1);
    shadow.current.visible = true;
    const swing = player.moving ? Math.sin(t * STRIDE) * 0.6 : 0;
    if (player.moving && passed(t - dt, t, Math.PI / STRIDE)) play(onRug() ? 'rug' : 'step');
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.8;
    const petting = t - lastPet();
    if (!player.moving && petting < PET_SECONDS && passed(petting - delta, petting, (Math.PI * 2) / PET_SPEED, 0.01)) play('stroke');
    const reach = !player.moving && petting < PET_SECONDS ? (raccoon.pettedAt === lastPet() ? REACH_FLOOR : REACH_BED) + Math.sin(petting * PET_SPEED) * 0.28 : swing * 0.8;
    armR.rotation.x += (reach - armR.rotation.x) * Math.min(1, delta * 18);
    body.current.position.y = player.moving ? Math.abs(Math.sin(t * STRIDE)) * 0.04 : 0;

    const mood = pickMood(t, before.current);
    feeling.shown = mood;
    face.current.map = maps[mood];
    const wave = waveArm();
    armR.rotation.z = wave.z;
    armR.scale.setScalar(wave.scale);
    armR.geometry = wave.lift ? wavingArm : geometry.armR;
    if (wave.lift) {
      armR.rotation.x = wave.x;
      bendArm(wave.bend, wave.twist);
    }
    player.focus = !player.moving && mood !== 'plain' && !feeling.company;
    // 눈웃음은 고개를 갸웃하고, 시큰둥은 고개를 떨군다. 인사할 때는 든 팔의 반대쪽으로 기울인다
    const ease = Math.min(1, delta * 10);
    head.rotation.z += ((wave.lift ? -0.1 : mood === 'smile' ? 0.12 : 0) - head.rotation.z) * ease;
    // 카메라가 위에서 내려다보므로 평소에는 얼굴을 살짝 든다
    head.rotation.x += ((mood === 'bored' ? -0.04 : -0.2) - head.rotation.x) * ease;
    head.position.y = pivots.head[1] + (player.moving ? 0 : Math.sin(t * 2.4) * 0.006);
    for (const kind of ['joy', 'startle'] as const) {
      const group = sparks.current[kind];
      if (!group) continue;
      group.visible = feeling.sparkling && (isGreeting() ? 'joy' : sparksOf[mood]) === kind;
      group.scale.setScalar(1 + Math.sin(t * 14) * 0.08);
    }
  });

  return (
    <>
      <group ref={root} scale={SIZE} userData={{ figure: true }}>
        <FootShade ref={shadow} size={0.86} y={0.026} opacity={0.6} />
        <group ref={body}>
          {parts.map((part) => (
            <mesh
              key={part}
              ref={(mesh) => {
                limbs.current[part] = mesh;
                if (part === 'head') sleeper.current = mesh;
              }}
              position={pivots[part]}
              geometry={geometry[part]}
            >
              <meshLambertMaterial ref={part === 'head' ? face : undefined} map={maps.plain} vertexColors side={DoubleSide} />
              {part === 'head' &&
                (['joy', 'startle'] as const).map((kind) => (
                  <Sparks
                    key={kind}
                    ref={(group) => {
                      sparks.current[kind] = group;
                    }}
                    at={[-0.2, 0.4, 0.1]}
                    color={pocketPalette.me[kind]}
                  />
                ))}
            </mesh>
          ))}
        </group>
      </group>
      <SleepBubbles head={sleeper} nose={AVATAR_NOSE} asleep={isAsleep} />
    </>
  );
}
