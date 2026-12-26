import { useEffect, type RefObject } from 'react';
import { MathUtils } from 'three';
import { lens, orbit, PITCH_RANGE, YAW_RANGE, ZOOM_MAX, ZOOM_MIN } from '@/lib/pocket/runtime';

/** 누른 채 이만큼(px) 넘게 움직이면 걷기가 아니라 시점 돌리기로 본다 */
const DRAG_START = 9;
/** 1px 끌 때 도는 각도(라디안) */
const TURN_SPEED = 0.006;
/** 휠을 이만큼(px) 굴리면 약 2.7배 커진다 */
const WHEEL_SPAN = 700;
/** 줄 단위로 알려 주는 휠의 한 줄 높이(px) */
const WHEEL_LINE = 16;

const zoomBy = (ratio: number) => {
  lens.zoom = MathUtils.clamp(lens.zoom * ratio, ZOOM_MIN, ZOOM_MAX);
};

/** 끈 방향으로 방이 따라 돈다 */
const turnBy = (dx: number, dy: number) => {
  lens.yaw = MathUtils.clamp(lens.yaw - dx * TURN_SPEED, ...YAW_RANGE);
  lens.pitch = MathUtils.clamp(lens.pitch + dy * TURN_SPEED, ...PITCH_RANGE);
};

/** 대화하느라 다가가 있을 때 돌린다. 벽에 막히는 범위는 카메라 쪽에서 정한다 */
const orbitBy = (dx: number, dy: number) => {
  orbit.yaw -= dx * TURN_SPEED;
  orbit.pitch += dy * TURN_SPEED;
};

/** room은 방 전체를 볼 때, closeup은 다가가 있을 때다. 다가가 있을 때는 돌리기만 된다 */
export type GestureMode = 'room' | 'closeup' | null;

/** 휠과 두 손가락으로 확대하고, 누른 채 끌어서 시점을 돌린다. 끌지 않고 떼면 onTap을 부른다 */
export function useRoomGestures(area: RefObject<HTMLElement | null>, mode: GestureMode, onTap: (x: number, y: number) => void) {
  useEffect(() => {
    const el = area.current;
    if (!el || !mode) return;
    const turn = mode === 'room' ? turnBy : orbitBy;
    const fingers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0 };
    let dragging = false;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (mode !== 'room') return;
      zoomBy(Math.exp((-e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : 1)) / WHEEL_SPAN));
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || fingers.size >= 2) return;
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 1) {
        start = { x: e.clientX, y: e.clientY };
        dragging = false;
      } else {
        // 두 손가락을 댔다면 하나를 떼도 걷기로 치지 않는다
        dragging = true;
      }
    };
    const onMove = (e: PointerEvent) => {
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const before = { ...finger };
      if (fingers.size === 1) {
        if (!dragging && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_START) return;
        dragging = true;
        turn(e.clientX - before.x, e.clientY - before.y);
      } else if (mode === 'room') {
        for (const [id, other] of fingers) {
          if (id === e.pointerId) continue;
          const gap = Math.hypot(before.x - other.x, before.y - other.y);
          if (gap > 1) zoomBy(Math.hypot(e.clientX - other.x, e.clientY - other.y) / gap);
        }
      }
      finger.x = e.clientX;
      finger.y = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (fingers.delete(e.pointerId) && !fingers.size && !dragging && mode === 'room') onTap(e.clientX, e.clientY);
    };
    const onCancel = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
    };
  }, [area, mode, onTap]);
}
