'use client';

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { DocumentSheets } from '@/components/desk/surfaces/DocumentSheets';
import { MonitorScreen } from '@/components/desk/surfaces/MonitorScreen';
import { NotebookPages } from '@/components/desk/surfaces/NotebookPages';
import { SCREEN_H, SCREEN_W } from '@/components/desk/surfaces/window-state';
import { DOC_SHEET_PX } from '@/lib/desk/layout';
import { findThing } from '@/lib/pocket/layout';
import type { ZoomTarget } from '@/stores/useDeskStore';
import { MenuIcon, Tile } from './MenuIcon';

/** 물건 테두리를 두르고 여는 화면. 핸드폰은 PocketPhone이 맡는다 */
type PanelId = Exclude<ZoomTarget, 'phone'>;

/** 자리마다 얹을 화면과 그 화면의 기준 크기. 화면은 3D 책상에서 쓰던 것을 그대로 가져온다 */
const surfaces: Record<PanelId, { size: readonly [number, number]; body: ReactNode }> = {
  monitor: { size: [SCREEN_W, SCREEN_H], body: <MonitorScreen /> },
  notebook: { size: [720, 940], body: <NotebookPages /> },
  docs: { size: DOC_SHEET_PX, body: <DocumentSheets /> },
};

/** 창틀과 화면 가장자리에 남기는 자리(px). 공책의 인덱스 탭이 옆으로 튀어나온다 */
const MARGIN_X = 44;
const MARGIN_Y = 120;
/** 물건 테두리 두께. pocket.css의 --pk-rim과 같다 */
const RIM = 12;
/** 작은 화면을 지나치게 늘리지 않는다 */
const MAX_SCALE = 1.25;

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

export function PocketPanel({ id, onClose }: { id: PanelId; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const { size, body } = surfaces[id];
  const [w, h] = size;
  const scale = useSyncExternalStore(
    subscribe,
    () => Math.min(MAX_SCALE, (window.innerWidth - MARGIN_X) / w, (window.innerHeight - MARGIN_Y) / h),
    () => 1,
  );

  useEffect(() => {
    const before = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  const label = findThing(id)?.label ?? '';
  return (
    <div className="pk-panel" role="dialog" aria-modal="true" aria-label={label}>
      <section className="pk-panel__frame" style={{ width: w * scale + RIM * 2 }}>
        <header className="pk-panel__bar">
          <h2>
            <Tile id={id} />
            {label}
          </h2>
          <button ref={closeButton} type="button" className="pk-btn pk-btn--small" onClick={onClose}>
            <MenuIcon id="close" />
            방으로
          </button>
        </header>
        <div className={`pk-panel__view pk-panel__view--${id}`} style={{ height: h * scale + RIM * 2 }}>
          <div className="pk-panel__surface" style={{ width: w, height: h, transform: `scale(${scale})` }}>
            {body}
          </div>
        </div>
      </section>
    </div>
  );
}
