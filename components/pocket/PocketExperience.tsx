'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import dynamic from 'next/dynamic';
import { Box3, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { ErrorScreen } from '@/components/desk/ErrorScreen';
import { useWindowStore } from '@/components/desk/surfaces/window-state';
import { useIsMobile } from '@/lib/desk/use-mobile';
import { RESUME } from '@/lib/desk/xp-apps';
import { isAnimal } from '@/lib/pocket/closeups';
import { findThing, spots, things } from '@/lib/pocket/layout';
import { findPath } from '@/lib/pocket/path';
import { input, player, roomCamera } from '@/lib/pocket/runtime';
import { WAKE_SECONDS, waking } from '@/lib/pocket/waking';
import { loadSounds, play, unlockSound, useSoundOn, type SfxName } from '@/lib/pocket/sfx';
import { useIsTouch } from '@/lib/pocket/use-touch';
import { useDeskStore } from '@/stores/useDeskStore';
import { greet } from '@/lib/pocket/wave';
import { usePocketStore } from '@/stores/usePocketStore';
import { talkOf } from '@/lib/pocket/talks';
import { GamePad } from './GamePad';
import { MenuIcon, Tile } from './MenuIcon';
import { PocketPanel } from './PocketPanel';
import { PocketPhone } from './PocketPhone';
import { Portrait } from './Portrait';
import { TalkBox } from './TalkBox';
import { useRoomGestures } from './use-room-gestures';
import './pocket.css';

// three와 WebGL은 브라우저에서만 돈다
const PocketCanvas = dynamic(() => import('./PocketCanvas').then((m) => m.PocketCanvas), { ssr: false });

/** 이동 키. 한글 자판에서도 되도록 글자가 아니라 자리(code)로 본다 */
const MOVE_KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

/** 물건은 카메라가 다가가고 이만큼 지나 바로 연다(ms) */
const OPEN_DELAY = 650;

/** 앞에 있는 것에 반응하는 키 */
const ACT_KEYS = ['Space', 'Enter', 'KeyE'];

/** 물건마다 열리는 소리가 다르다 */
const openSounds: Partial<Record<string, SfxName>> = { monitor: 'monitor', notebook: 'page', docs: 'docs', phone: 'letter' };

/** 단추와 링크를 누르면 어디서든 같은 소리가 난다 */
function pressSound(e: MouseEvent<HTMLElement>) {
  if (e.target instanceof Element && e.target.closest('button, a')) play('press');
}

const thingBoxes = things.map((s) => ({ id: s.id, box: new Box3().setFromCenterAndSize(new Vector3(...s.center), new Vector3(...s.size)) }));
const floor = new Plane(new Vector3(0, 1, 0), 0);

/** 주인공을 눌렀는지 볼 때 쓰는 상자. 넓은 머리와 좁은 몸을 따로 재서 옆의 바닥까지 걸리지 않게 한다. 발밑을 기준으로 한 [반너비, 아래, 위]다 */
const playerBoxes = [
  [0.4, 0.88, 1.68],
  [0.24, 0, 0.88],
] as const;

/** 화면을 누른 자리가 주인공이면 인사하고, 물건이면 반응하고(멀면 걸어간 뒤에), 바닥이면 그곳으로 걷는다 */
function walkToPointer(clientX: number, clientY: number) {
  const ndc = new Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2);
  const raycaster = new Raycaster();
  raycaster.setFromCamera(ndc, roomCamera);
  const hits = thingBoxes
    .map(({ id, box }) => ({ id, point: raycaster.ray.intersectBox(box, new Vector3()) }))
    .filter((hit) => hit.point !== null)
    .sort((a, b) => raycaster.ray.origin.distanceTo(a.point ?? floor.normal) - raycaster.ray.origin.distanceTo(b.point ?? floor.normal));
  const store = usePocketStore.getState();
  const { origin } = raycaster.ray;
  const me = playerBoxes
    .map(([half, low, high]) => new Box3(new Vector3(player.x - half, low, player.z - half), new Vector3(player.x + half, high, player.z + half)))
    .map((box) => raycaster.ray.intersectBox(box, new Vector3()))
    .filter((point) => point !== null);
  const thingAt = hits[0]?.point ? origin.distanceTo(hits[0].point) : Infinity;
  if (me.some((point) => origin.distanceTo(point) < thingAt)) {
    store.cancelWalk();
    player.path = [];
    greet();
    return;
  }
  if (hits.length) {
    store.approach(hits[0].id);
    return;
  }
  const ground = raycaster.ray.intersectPlane(floor, new Vector3());
  if (!ground) return;
  store.cancelWalk();
  player.path = findPath([player.x, player.z], [ground.x, ground.z]);
}

/** 침대에서 일어난 캐릭터를 움직여 방을 둘러보는 포트폴리오 */
export function PocketExperience() {
  const { arrived, near, talk, opened, resetView, approach, interact, choose, open, close } = usePocketStore();
  const crashed = useDeskStore((s) => s.crashed);
  const mobile = useIsMobile();
  const touch = useIsTouch();
  const [soundOn, setSoundOn] = useSoundOn();
  const [phone, setPhone] = useState(false);
  const held = useRef(new Set<string>());
  const area = useRef<HTMLDivElement>(null);
  useRoomGestures(area, !arrived || opened || phone ? null : talk ? 'closeup' : 'room', walkToPointer);

  // 켜면 켜졌다는 것을 소리로 알린다
  const toggleSound = () => {
    setSoundOn(!soundOn);
    if (!soundOn) play('joy');
  };

  // 폰을 보는 동안에는 걷던 길도 멈춘다
  const openPhone = () => {
    player.path = [];
    usePocketStore.getState().cancelWalk();
    setPhone(true);
  };
  const closePhone = useCallback(() => setPhone(false), []);

  // 무엇을 열고 닫든 여기서 한 번만 소리를 낸다
  const showing = opened ?? (phone ? 'me' : null);
  const shownBefore = useRef(showing);
  useEffect(() => {
    if (showing === shownBefore.current) return;
    shownBefore.current = showing;
    play(showing ? (openSounds[showing] ?? 'open') : 'close');
  }, [showing]);

  // 손이 닿는 것이 생기면 안내와 함께 작게 알린다
  useEffect(() => {
    if (near && arrived && !usePocketStore.getState().talk) play('near');
  }, [near, arrived]);

  useEffect(() => {
    // 방을 그리는 데 쓰는 파일이 먼저다. 소리는 조금 뒤에 받는다
    const later = window.setTimeout(loadSounds, 1500);
    // 휴대폰은 손가락을 뗄 때에야 제스처로 쳐 준다
    const gestures = ['pointerdown', 'pointerup', 'keydown'] as const;
    for (const gesture of gestures) window.addEventListener(gesture, unlockSound, { passive: true });
    return () => {
      window.clearTimeout(later);
      for (const gesture of gestures) window.removeEventListener(gesture, unlockSound);
    };
  }, []);

  // 일어나는 장면은 아무 데나 누르면 건너뛴다.
  useEffect(() => {
    if (arrived) return;
    const skip = () => {
      waking.t = WAKE_SECONDS;
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [arrived]);

  // 물건은 묻지 않고 한 번에 연다. 대화창은 동물에게만 띄운다
  useEffect(() => {
    if (!talk || opened || isAnimal(talk.id)) return;
    const target = talk.id;
    const timer = window.setTimeout(() => open(target), OPEN_DELAY);
    return () => window.clearTimeout(timer);
  }, [talk, opened, open]);

  // 가져온 화면들은 3D 책상의 스토어로 말한다. 폰이 "모니터로"라고 하면 컴퓨터를 열고, 컴퓨터를 끄면 방으로 돌아온다
  useEffect(
    () =>
      useDeskStore.subscribe((s) => {
        if (s.phase === 'off') {
          useWindowStore.getState().closeAll();
          s.restart();
          close();
        } else if (s.zoomed) {
          const target = s.zoomed;
          s.restart();
          open(target);
        }
      }),
    [close, open],
  );

  // 휴대폰에서는 모니터 바탕화면이 손톱만 해서 누르기 어렵다. 프로젝트 목록을 바로 띄운다
  useEffect(() => {
    if (opened !== 'monitor' || !mobile) return;
    const windows = useWindowStore.getState();
    if (!windows.wins.length) windows.open('projects');
  }, [opened, mobile]);

  // 휴대폰에서는 프로젝트 창이 화면을 다 덮는다. 창을 닫으면 빈 바탕화면을 거치지 않고 보던 곳(방이나 폰)으로 돌아온다
  useEffect(() => {
    if (opened !== 'monitor' || !mobile) return;
    return useWindowStore.subscribe((s) => {
      if (!s.wins.length) close();
    });
  }, [opened, mobile, close]);

  useEffect(() => {
    const keys = held.current;
    const apply = () => {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        x += MOVE_KEYS[code][0];
        y += MOVE_KEYS[code][1];
      }
      input.x = Math.sign(x);
      input.y = Math.sign(y);
    };
    const release = () => {
      keys.clear();
      apply();
    };
    if (!arrived || opened || talk || phone) {
      release();
      // 폰은 안에서 연 앱부터 닫아야 해서 Esc를 스스로 듣는다
      if (!opened || opened === 'phone') return;
      const onEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') close();
      };
      window.addEventListener('keydown', onEscape);
      return () => window.removeEventListener('keydown', onEscape);
    }
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MOVE_KEYS) {
        e.preventDefault();
        // 메뉴를 누른 뒤 걸어 나오면, 반응하는 키가 그 단추를 다시 누르지 않게 놓아 준다
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
        keys.add(e.code);
        apply();
      } else if (ACT_KEYS.includes(e.code) && !e.repeat && (e.code === 'KeyE' || !(e.target instanceof HTMLButtonElement))) {
        const here = usePocketStore.getState().near;
        if (!here) return;
        e.preventDefault();
        play('press');
        interact(here);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (keys.delete(e.code)) apply();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', release);
    return () => {
      release();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
    };
  }, [arrived, opened, talk, phone, close, interact]);

  const endTalk = useCallback(() => choose('close'), [choose]);
  const nearThing = near ? findThing(near) : undefined;

  return (
    // 링크 단추와 그림이 마우스를 따라 끌려 나오지 않게 한다
    <main className="pk" onClickCapture={pressSound} onDragStart={(e) => e.preventDefault()}>
      <div
        ref={area}
        className="pk__canvas"
        aria-hidden="true"
        // 대화 중에 시점을 돌려도 선택지에 놓인 커서를 잃지 않게 한다
        onMouseDown={(e) => talk && e.preventDefault()}
      >
        <PocketCanvas />
      </div>

      {!opened && !talk && !phone && (
        <header className={`pk-title${touch ? ' pk-title--touch' : ''}`}>
          <h1 className="pk-sr">seoleem, Frontend Developer</h1>
          <button type="button" className="pk-me" onClick={openPhone} aria-label="seoleem 소개 열기">
            <span className="pk-me__icon">
              <Portrait />
            </span>
            <span className="pk-me__name">
              seoleem
              <small>Frontend Developer</small>
            </span>
          </button>
          <div className="pk-title__side">
            <button type="button" className="pk-btn pk-btn--round" onClick={toggleSound} aria-label="효과음" aria-pressed={soundOn} title={soundOn ? '소리 끄기' : '소리 켜기'}>
              <MenuIcon id={soundOn ? 'sound' : 'mute'} />
            </button>
            <a className="pk-btn" href={RESUME.href} download={RESUME.filename}>
              <MenuIcon id="download" />
              이력서 받기
            </a>
          </div>
        </header>
      )}

      {talk && !opened && isAnimal(talk.id) && <TalkBox key={`${talk.id}-${talk.step}-${talk.petLine ?? ''}`} talk={talkOf(talk.id, talk.step, talk.grudge, talk.petLine)} onChoose={(choice) => choose(choice.act)} onClose={endTalk} />}

      {arrived && !opened && !talk && !phone && (
        <>
          <div className={`pk-hud${touch ? ' pk-hud--touch' : ''}`}>
            <p className={`pk-tip${nearThing ? ' pk-tip--on' : ''}`} role="status">
              {nearThing ? (
                <>
                  <kbd className="pk-tip__key">{touch ? 'A' : 'Space'}</kbd>
                  {nearThing.label} {nearThing.action}
                </>
              ) : touch ? (
                '십자 키로 걸어 보세요'
              ) : (
                <>
                  {['W', 'A', 'S', 'D'].map((key) => (
                    <kbd key={key} className="pk-cap">
                      {key}
                    </kbd>
                  ))}
                  <span>키로 걸어 보세요</span>
                </>
              )}
            </p>
            <nav className="pk-menu" aria-label="바로 가기">
              {spots.map((s) => (
                <button key={s.id} type="button" className={`pk-menu__item pk-tone--${s.id}`} onClick={() => approach(s.id)} aria-current={near === s.id}>
                  <Tile id={s.id} />
                  {s.label}
                </button>
              ))}
            </nav>
            {touch && <GamePad target={nearThing} onAct={() => near && interact(near)} onReset={resetView} />}
          </div>
        </>
      )}

      {(opened === 'phone' || (phone && !opened)) && (
        <PocketPhone
          key={opened ?? 'me'}
          touch={touch}
          start={opened === 'phone' ? 'contact' : undefined}
          onClose={opened === 'phone' ? close : closePhone}
          onOpen={(target, project) => {
            const windows = useWindowStore.getState();
            if (project) {
              windows.closeAll();
              windows.open(project);
            }
            open(target);
          }}
        />
      )}

      {opened && opened !== 'phone' && <PocketPanel key={opened} id={opened} onClose={close} />}
      {crashed && <ErrorScreen code="webgl" />}
    </main>
  );
}
