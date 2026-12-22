'use client';

import { useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Box3, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { ErrorScreen } from '@/components/desk/ErrorScreen';
import { useWindowStore } from '@/components/desk/surfaces/window-state';
import { getSound } from '@/lib/desk/sound';
import { useIsMobile } from '@/lib/desk/use-mobile';
import { RESUME } from '@/lib/desk/xp-apps';
import { findSpot, spots } from '@/lib/pocket/layout';
import { findPath } from '@/lib/pocket/path';
import { input, player, roomCamera } from '@/lib/pocket/runtime';
import { useIsTouch } from '@/lib/pocket/use-touch';
import { useDeskStore } from '@/stores/useDeskStore';
import { usePocketStore } from '@/stores/usePocketStore';
import { GamePad } from './GamePad';
import { MenuIcon } from './MenuIcon';
import { PocketPanel } from './PocketPanel';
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

const spotBoxes = spots.map((s) => ({ id: s.id, box: new Box3().setFromCenterAndSize(new Vector3(...s.center), new Vector3(...s.size)) }));
const floor = new Plane(new Vector3(0, 1, 0), 0);

/** 화면을 누른 자리가 물건이면 그 앞으로, 바닥이면 그곳으로 걷는다 */
function walkToPointer(clientX: number, clientY: number) {
  const ndc = new Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2);
  const raycaster = new Raycaster();
  raycaster.setFromCamera(ndc, roomCamera);
  const hits = spotBoxes
    .map(({ id, box }) => ({ id, point: raycaster.ray.intersectBox(box, new Vector3()) }))
    .filter((hit) => hit.point !== null)
    .sort((a, b) => raycaster.ray.origin.distanceTo(a.point ?? floor.normal) - raycaster.ray.origin.distanceTo(b.point ?? floor.normal));
  const store = usePocketStore.getState();
  if (hits.length) {
    store.walkTo(hits[0].id);
    return;
  }
  const ground = raycaster.ray.intersectPlane(floor, new Vector3());
  if (!ground) return;
  store.cancelWalk();
  player.path = findPath([player.x, player.z], [ground.x, ground.z]);
}

/** 다마고치 기기에서 액정 속 방으로 들어가 캐릭터를 움직이며 둘러보는 포트폴리오 */
export function PocketExperience() {
  const { stage, arrived, near, opened, enter, leave, walkTo, open, close } = usePocketStore();
  const crashed = useDeskStore((s) => s.crashed);
  const mobile = useIsMobile();
  const touch = useIsTouch();
  const held = useRef(new Set<string>());

  const press = useCallback((action: () => void) => {
    getSound().play('click');
    action();
  }, []);

  useEffect(() => {
    const sound = getSound();
    sound.prefetch();
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // 가져온 화면들은 3D 책상의 스토어로 말한다. 폰이 "모니터로"라고 하면 컴퓨터를 열고, 컴퓨터를 끄면 기기 밖으로 나간다
  useEffect(
    () =>
      useDeskStore.subscribe((s) => {
        if (s.phase === 'off') {
          useWindowStore.getState().closeAll();
          s.restart();
          leave();
        } else if (s.zoomed) {
          const target = s.zoomed;
          s.restart();
          open(target);
        }
      }),
    [leave, open],
  );

  // 휴대폰에서는 모니터 바탕화면이 손톱만 해서 누르기 어렵다. 프로젝트 목록을 바로 띄운다
  useEffect(() => {
    if (opened !== 'monitor' || !mobile) return;
    const windows = useWindowStore.getState();
    if (!windows.wins.length) windows.open('projects');
  }, [opened, mobile]);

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
    if (!arrived || opened) {
      release();
      if (!opened) return;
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
        keys.add(e.code);
        apply();
      } else if ((e.code === 'Space' || e.code === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
        const here = usePocketStore.getState().near;
        if (!here) return;
        e.preventDefault();
        press(() => open(here));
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
  }, [arrived, opened, close, open, press]);

  const nearSpot = near ? findSpot(near) : undefined;
  const inRoom = stage === 'room' && arrived;

  return (
    <main className="pk">
      <div
        className={`pk__canvas${stage === 'device' ? ' is-device' : ''}`}
        aria-hidden="true"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // 기기는 어디를 눌러도 켜진다. 같은 일을 하는 단추가 따로 있어 키보드로도 들어갈 수 있다
          if (stage === 'device') press(enter);
          else if (inRoom && !opened) walkToPointer(e.clientX, e.clientY);
        }}
      >
        <PocketCanvas />
      </div>

      {stage === 'device' && (
        <div className="pk-intro">
          <header>
            <h1>seoleem</h1>
            <p>Frontend Developer</p>
          </header>
          <div className="pk-intro__actions">
            <button type="button" className="pk-btn pk-btn--main" onClick={() => press(enter)}>
              방에 들어가기
            </button>
            <a className="pk-btn" href={RESUME.href} download={RESUME.filename}>
              이력서 받기
            </a>
          </div>
        </div>
      )}

      {inRoom && !opened && (
        <>
          {!touch && (
            <button type="button" className="pk-btn pk-exit" onClick={() => press(leave)}>
              나가기
            </button>
          )}
          <div className={`pk-hud${touch ? ' pk-hud--touch' : ''}`}>
            {nearSpot ? (
              <div className="pk-talk" role="status">
                <span className="pk-talk__name">{nearSpot.label}</span>
                <p>{nearSpot.line}</p>
                {!touch && (
                  <button type="button" className="pk-btn pk-btn--main" onClick={() => press(() => open(nearSpot.id))}>
                    보기
                  </button>
                )}
              </div>
            ) : (
              <p className="pk-tip">{touch ? '십자 키로 걷고, 물건 앞에서 A를 누릅니다' : '방향키나 WASD로 걷고, 바닥을 눌러도 됩니다'}</p>
            )}
            <nav className="pk-menu" aria-label="바로 가기">
              {spots.map((s) => (
                <button key={s.id} type="button" className={`pk-menu__item pk-menu__item--${s.id}`} onClick={() => press(() => walkTo(s.id))} aria-current={near === s.id}>
                  <span className={`pk-menu__icon pk-menu__icon--${s.id}`}>
                    <MenuIcon id={s.id} />
                  </span>
                  {s.label}
                </button>
              ))}
            </nav>
            {touch && <GamePad target={nearSpot?.label} onOpen={() => nearSpot && press(() => open(nearSpot.id))} onLeave={() => press(leave)} />}
          </div>
        </>
      )}

      {opened && <PocketPanel key={opened} id={opened} onClose={() => press(close)} />}
      {crashed && <ErrorScreen code="webgl" />}
    </main>
  );
}
