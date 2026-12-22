'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import { makeAvatar, makeAvatarTextures, pivots, type AvatarPart, type Mood } from '@/lib/pocket/avatar';
import { CUSHION_AT, canStand, nearestThing, WALK_SPEED } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { chihuahua, dive, heading, input, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { focusZ, poseAt, WAKE_SECONDS, waking, wakePose } from '@/lib/pocket/waking';
import { usePocketStore } from '@/stores/usePocketStore';
import { Sparks } from './Sparks';

/** a에서 b로 도는 가장 짧은 각도 */
const shortestTurn = (a: number, b: number) => MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI;

/** 방 안이 거의 보일 때부터 깨어난다 */
const WAKE_FROM = 0.86;

/** 처음 한 번, 침대에서 자다가 일어나 내려온다. 끝나면 true다 */
function wake(dt: number) {
  if (waking.done) return true;
  const inRoom = usePocketStore.getState().stage === 'room' && dive.t > WAKE_FROM;
  if (inRoom) waking.t = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? WAKE_SECONDS : waking.t + dt;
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
  if (store.arrived && !store.opened && (input.x || input.y)) {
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

  // 표정을 지을 때는 화면 쪽으로 돌아본다. 그 밖에는 걷던 쪽을 그대로 본다
  const showing = feeling.shown !== 'plain' && !store.opened;
  const petting = roomClock.now - chihuahua.pettedAt < PET_SECONDS;
  const target = player.moving ? Math.atan2(dx, dz) : petting ? Math.atan2(CUSHION_AT[0] - player.x, CUSHION_AT[2] - player.z) : showing ? heading.yaw : player.yaw;
  player.yaw += shortestTurn(player.yaw, target) * Math.min(1, dt * 12);

  if (store.heading && !player.path.length) {
    if (near === store.heading) store.interact(store.heading);
    else store.cancelWalk();
  }
}

/** 치와와를 쓰다듬는 시간(초). 이동안은 치와와 쪽을 보고 손을 뻗는다 */
const PET_SECONDS = 2.2;

type SparkKind = 'joy' | 'startle';

/** 상황이 바뀐 순간에 짓는 표정. 정한 시간이 지나면 평소 얼굴로 돌아온다 */
/** 방의 가구에 비해 캐릭터를 크게 세워 표정이 읽히게 한다 */
const SIZE = 1.4;

const feeling = { mood: 'plain' as Mood, until: 0, idleSince: 0, shown: 'plain' as Mood, greeted: false };
/** 이만큼 가만히 두면 시큰둥해진다(초) */
const BORED_AFTER = 9;

function feel(mood: Mood, now: number, seconds: number) {
  feeling.mood = mood;
  feeling.until = now + seconds;
}

/**
 * 지금 지을 표정을 고른다.
 * 목적지를 받으면 놀람, 너구리에게 티켓을 받으면 활짝 웃음, 방에 들어오거나 내용을 보고 나면 눈웃음, 오래 두면 시큰둥, 나머지는 기본이다.
 */
function pickMood(now: number, before: Snapshot): Mood {
  const { arrived, opened, heading: goal } = usePocketStore.getState();
  // 자고 일어나 처음 볼 때는 활짝, 나갔다 돌아왔을 때는 눈웃음으로 반긴다
  if (arrived && !before.arrived) {
    feel(feeling.greeted ? 'smile' : 'happy', now, 2.2);
    feeling.greeted = true;
  }
  if (goal && goal !== before.heading) feel('surprised', now, 0.55);
  if (raccoon.tickets !== before.tickets) feel('happy', now, 1.8);
  if (chihuahua.pettedAt !== before.pettedAt) feel('smile', now, PET_SECONDS);
  if (!opened && before.opened) feel('smile', now, 2.2);
  before.arrived = arrived;
  before.tickets = raccoon.tickets;
  before.pettedAt = chihuahua.pettedAt;
  before.opened = opened;
  before.heading = goal;

  if (player.moving || opened || !arrived) feeling.idleSince = now;
  if (now < feeling.until) return feeling.mood;
  return now - feeling.idleSince > BORED_AFTER ? 'bored' : 'plain';
}

type Snapshot = Pick<ReturnType<typeof usePocketStore.getState>, 'arrived' | 'opened' | 'heading'> & { tickets: number; pettedAt: number };

const sparksOf: Partial<Record<Mood, SparkKind>> = { happy: 'joy', surprised: 'startle' };
const parts = ['torso', 'armL', 'armR', 'legL', 'legR', 'head'] as const satisfies readonly AvatarPart[];

/** 방 안을 돌아다니는 캐릭터. 짧은 단발에 둥근 안경, 회색 후드티 차림이다 */
export function Player() {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const limbs = useRef<Partial<Record<AvatarPart, Mesh | null>>>({});
  const face = useRef<MeshLambertMaterial>(null);
  const sparks = useRef<Partial<Record<SparkKind, Group | null>>>({});
  const before = useRef<Snapshot>({ arrived: false, tickets: raccoon.tickets, pettedAt: chihuahua.pettedAt, opened: null, heading: null });

  const geometry = useMemo(() => makeAvatar(), []);
  const maps = useMemo(() => makeAvatarTextures(), []);
  useEffect(
    () => () => {
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(maps)) map.dispose();
    },
    [geometry, maps],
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
      // 이불 속에서는 다리가 삐져나오지 않게 감춘다
      legL.visible = legR.visible = p.pitch > -0.9;
      armL.rotation.x = armR.rotation.x = p.arms;
      head.rotation.set(p.nod - 0.1 * (1 + p.pitch / (Math.PI / 2)), 0, 0);
      face.current.map = maps[p.mood];
      shadow.current.visible = p.y < 0.4 && p.x > -2.3;
      player.moving = false;
      player.focus = true;
      return;
    }
    root.current.rotation.x = 0;
    body.current.scale.setScalar(1);
    legL.visible = legR.visible = shadow.current.visible = true;
    const swing = player.moving ? Math.sin(t * 11) * 0.6 : 0;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.8;
    const reach = !player.moving && t - chihuahua.pettedAt < PET_SECONDS ? -1.75 + Math.sin(t * 9) * 0.28 : swing * 0.8;
    armR.rotation.x += (reach - armR.rotation.x) * Math.min(1, delta * 18);
    body.current.position.y = player.moving ? Math.abs(Math.sin(t * 11)) * 0.04 : 0;

    const mood = pickMood(t, before.current);
    feeling.shown = mood;
    face.current.map = maps[mood];
    player.focus = !player.moving && mood !== 'plain';
    // 눈웃음은 고개를 갸웃하고, 시큰둥은 고개를 떨군다
    const ease = Math.min(1, delta * 10);
    head.rotation.z += ((mood === 'smile' ? 0.12 : 0) - head.rotation.z) * ease;
    // 카메라가 위에서 내려다보므로 평소에는 얼굴을 살짝 든다
    head.rotation.x += ((mood === 'bored' ? -0.04 : -0.2) - head.rotation.x) * ease;
    head.position.y = pivots.head[1] + (player.moving ? 0 : Math.sin(t * 2.4) * 0.006);
    for (const kind of ['joy', 'startle'] as const) {
      const group = sparks.current[kind];
      if (!group) continue;
      group.visible = sparksOf[mood] === kind;
      group.scale.setScalar(1 + Math.sin(t * 14) * 0.08);
    }
  });

  return (
    <group ref={root} scale={SIZE}>
      <mesh ref={shadow} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.27, 10]} />
        <meshBasicMaterial color={pocketPalette.shadow} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {parts.map((part) => (
          <mesh
            key={part}
            ref={(mesh) => {
              limbs.current[part] = mesh;
            }}
            position={pivots[part]}
            geometry={geometry[part]}
          >
            <meshLambertMaterial ref={part === 'head' ? face : undefined} map={maps.plain} vertexColors flatShading side={DoubleSide} />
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
  );
}
