'use client';

import { useEffect, useRef, type PointerEvent } from 'react';
import { input, player } from '@/lib/pocket/runtime';
import { usePocketStore } from '@/stores/usePocketStore';

/** 가운데에서 이만큼은 눌러도 움직이지 않는다. 지름에 대한 비율이다 */
const DEAD_ZONE = 0.12;
/** 한 축이 다른 축의 이 비율을 넘으면 대각선으로 본다 */
const DIAGONAL = 0.42;

/** 십자 키. 손가락을 떼지 않고 미끄러뜨려 방향을 바꿀 수 있게 네 단추가 아니라 판 하나로 받는다 */
function CrossKey() {
  const pad = useRef<HTMLDivElement>(null);
  const finger = useRef<number | null>(null);

  const steer = (x: number, y: number) => {
    input.x = x;
    input.y = y;
    if (!pad.current) return;
    pad.current.dataset.x = String(x);
    pad.current.dataset.y = String(y);
  };
  useEffect(
    () => () => {
      input.x = 0;
      input.y = 0;
    },
    [],
  );

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - box.left) / box.width - 0.5;
    const dy = 0.5 - (e.clientY - box.top) / box.height;
    if (Math.hypot(dx, dy) < DEAD_ZONE) steer(0, 0);
    else steer(Math.abs(dx) > Math.abs(dy) * DIAGONAL ? Math.sign(dx) : 0, Math.abs(dy) > Math.abs(dx) * DIAGONAL ? Math.sign(dy) : 0);
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current !== e.pointerId) return;
    finger.current = null;
    steer(0, 0);
  };

  return (
    <div
      ref={pad}
      className="pk-cross"
      role="group"
      aria-label="이동 십자 키"
      onPointerDown={(e) => {
        if (finger.current !== null) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        // 바닥을 눌러 걷던 길은 그만둔다
        player.path = [];
        usePocketStore.getState().cancelWalk();
        point(e);
      }}
      onPointerMove={(e) => {
        if (finger.current === e.pointerId) point(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="pk-cross__bar pk-cross__bar--h" />
      <span className="pk-cross__bar pk-cross__bar--v" />
      {(['up', 'down', 'left', 'right'] as const).map((way) => (
        <span key={way} className={`pk-cross__way pk-cross__way--${way}`} />
      ))}
    </div>
  );
}

interface GamePadProps {
  /** 지금 손이 닿는 것. 없으면 A가 꺼진다 */
  target?: { label: string; action: string };
  onAct: () => void;
  /** 확대하고 돌려 둔 화면을 되돌린다 */
  onReset: () => void;
}

/** 휴대폰에서 쓰는 게임기 조작부. 왼손으로 걷고 오른손으로 반응한다 */
export function GamePad({ target, onAct, onReset }: GamePadProps) {
  return (
    <>
      <CrossKey />
      <div className="pk-ab">
        <button type="button" className="pk-key pk-key--b" onClick={onReset} aria-label="처음 시점으로">
          <span className="pk-key__cap">B</span>
          <span className="pk-key__label">처음 시점</span>
        </button>
        <button type="button" className="pk-key pk-key--a" onClick={onAct} disabled={!target} aria-label={target ? `${target.label} ${target.action}` : '보기'}>
          <span className="pk-key__cap">A</span>
          <span className="pk-key__label">{target?.action ?? '보기'}</span>
        </button>
      </div>
    </>
  );
}
