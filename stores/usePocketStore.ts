import { create } from 'zustand';
import { findPath } from '@/lib/pocket/path';
import { findSpot } from '@/lib/pocket/layout';
import { player } from '@/lib/pocket/runtime';
import type { ZoomTarget } from '@/stores/useDeskStore';

/** device: 기기를 밖에서 봄, room: 액정 안의 방. 오가는 중에도 가려는 쪽 값을 갖는다 */
export type PocketStage = 'device' | 'room';

interface PocketState {
  stage: PocketStage;
  /** 방에 완전히 들어왔는지. 메뉴와 조작은 이때부터 받는다 */
  arrived: boolean;
  near: ZoomTarget | null;
  opened: ZoomTarget | null;
  /** 도착하면 열기로 하고 걸어가는 중인 자리 */
  heading: ZoomTarget | null;
  enter: () => void;
  leave: () => void;
  setArrived: (arrived: boolean) => void;
  setNear: (near: ZoomTarget | null) => void;
  /** 그 자리까지 걸어간 뒤 연다 */
  walkTo: (id: ZoomTarget) => void;
  cancelWalk: () => void;
  open: (id: ZoomTarget) => void;
  close: () => void;
}

export const usePocketStore = create<PocketState>((set) => ({
  stage: 'device',
  arrived: false,
  near: null,
  opened: null,
  heading: null,
  enter: () => set({ stage: 'room' }),
  leave: () => {
    player.path = [];
    set({ stage: 'device', arrived: false, opened: null, heading: null });
  },
  setArrived: (arrived) => set({ arrived }),
  setNear: (near) => set({ near }),
  walkTo: (id) => {
    const spot = findSpot(id);
    if (!spot) return;
    player.path = findPath([player.x, player.z], spot.stand);
    set({ heading: id });
  },
  cancelWalk: () => set({ heading: null }),
  open: (id) => set({ opened: id, heading: null }),
  close: () => set({ opened: null }),
}));
