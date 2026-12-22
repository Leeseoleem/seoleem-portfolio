import { create } from 'zustand';
import { findPath } from '@/lib/pocket/path';
import { findThing, type ThingId } from '@/lib/pocket/layout';
import { links } from '@/lib/desk/links';
import { chihuahua, lens, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import type { ZoomTarget } from '@/stores/useDeskStore';

/** device: 기기를 밖에서 봄, room: 액정 안의 방. 오가는 중에도 가려는 쪽 값을 갖는다 */
export type PocketStage = 'device' | 'room';

interface PocketState {
  stage: PocketStage;
  /** 방에 완전히 들어왔는지. 메뉴와 조작은 이때부터 받는다 */
  arrived: boolean;
  /** 손이 닿는 것. 테두리만 켜고, 눌러야 반응한다 */
  near: ThingId | null;
  opened: ZoomTarget | null;
  /** 도착하면 반응하기로 하고 걸어가는 중인 것 */
  heading: ThingId | null;
  /** 너구리가 티켓을 물고 있는지. 한 번 더 누르면 티켓에 적힌 곳으로 간다 */
  ticket: boolean;
  enter: () => void;
  leave: () => void;
  setArrived: (arrived: boolean) => void;
  setNear: (near: ThingId | null) => void;
  dropTicket: () => void;
  /** 앞에 있으면 바로, 멀면 걸어간 뒤 반응하게 한다 */
  approach: (id: ThingId) => void;
  /** 물건은 열고, 너구리에게는 티켓을 받고, 치와와는 쓰다듬는다 */
  interact: (id: ThingId) => void;
  cancelWalk: () => void;
  open: (id: ZoomTarget) => void;
  close: () => void;
}

export const usePocketStore = create<PocketState>((set, get) => ({
  stage: 'device',
  arrived: false,
  near: null,
  opened: null,
  heading: null,
  ticket: false,
  enter: () => set({ stage: 'room' }),
  leave: () => {
    player.path = [];
    Object.assign(lens, { zoom: 1, yaw: 0, pitch: 0 });
    set({ stage: 'device', arrived: false, opened: null, heading: null });
  },
  setArrived: (arrived) => set({ arrived }),
  setNear: (near) => set({ near }),
  dropTicket: () => set({ ticket: false }),
  approach: (id) => {
    const thing = findThing(id);
    if (!thing) return;
    if (get().near === id) {
      get().interact(id);
      return;
    }
    player.path = findPath([player.x, player.z], thing.stand);
    set({ heading: id });
  },
  interact: (id) => {
    player.path = [];
    if (id === 'raccoon') {
      if (get().ticket) window.open(links.github, '_blank', 'noopener,noreferrer');
      else raccoon.tickets += 1;
      set({ heading: null, ticket: true });
    } else if (id === 'chihuahua') {
      chihuahua.pettedAt = roomClock.now;
      set({ heading: null });
    } else {
      set({ opened: id, heading: null });
    }
  },
  cancelWalk: () => set({ heading: null }),
  open: (id) => set({ opened: id, heading: null }),
  close: () => set({ opened: null }),
}));
