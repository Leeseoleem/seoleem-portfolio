import { create } from 'zustand';
import { findPath } from '@/lib/pocket/path';
import { findThing, type ThingId } from '@/lib/pocket/layout';
import { chihuahua, lens, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import type { TalkAct, TalkStep } from '@/lib/pocket/talks';
import type { ZoomTarget } from '@/stores/useDeskStore';

/** 말을 걸고 있는 상대. quick이면 묻지 않고 카메라만 다가간 뒤 바로 연다 */
interface Talking {
  id: ThingId;
  step: TalkStep;
  quick: boolean;
  /** 말을 걸 때 치와와가 화나 있었는지 */
  angry: boolean;
}

interface PocketState {
  /** 침대에서 내려왔는지. 메뉴와 조작은 이때부터 받는다 */
  arrived: boolean;
  /** 손이 닿는 것. 표시만 켜고, 눌러야 반응한다 */
  near: ThingId | null;
  opened: ZoomTarget | null;
  /** 도착하면 말을 걸기로 하고 걸어가는 중인 것 */
  heading: ThingId | null;
  /** 바로 가기로 불러서, 도착하면 묻지 않고 열 것인지 */
  hurried: boolean;
  /** 카메라가 다가가 있고 대화창이 떠 있는 동안의 상대 */
  talk: Talking | null;
  /** 확대하고 돌려 둔 화면을 처음으로 되돌린다 */
  resetView: () => void;
  setArrived: (arrived: boolean) => void;
  setNear: (near: ThingId | null) => void;
  /** 앞에 있으면 바로, 멀면 걸어간 뒤 말을 건다 */
  approach: (id: ThingId, quick?: boolean) => void;
  interact: (id: ThingId, quick?: boolean) => void;
  /** 대화창에서 고른 일을 한다 */
  choose: (act: TalkAct) => void;
  cancelWalk: () => void;
  open: (id: ZoomTarget) => void;
  close: () => void;
}

const isSurface = (id: ThingId): id is ZoomTarget => id !== 'raccoon' && id !== 'chihuahua';

export const usePocketStore = create<PocketState>((set, get) => ({
  arrived: false,
  near: null,
  opened: null,
  heading: null,
  hurried: false,
  talk: null,
  resetView: () => {
    Object.assign(lens, { zoom: 1, yaw: 0, pitch: 0 });
  },
  setArrived: (arrived) => set({ arrived }),
  setNear: (near) => set({ near }),
  approach: (id, quick = false) => {
    const thing = findThing(id);
    if (!thing) return;
    if (get().near === id) {
      get().interact(id, quick);
      return;
    }
    player.path = findPath([player.x, player.z], thing.stand);
    set({ heading: id, hurried: quick });
  },
  interact: (id, quick = false) => {
    player.path = [];
    const angry = id === 'chihuahua' && chihuahua.upset;
    if (id === 'raccoon') raccoon.tickets += 1;
    set({ talk: { id, step: 'start', quick, angry }, heading: null, hurried: false });
  },
  choose: (act) => {
    const { talk } = get();
    if (!talk) return;
    if (act === 'open') {
      if (isSurface(talk.id)) set({ opened: talk.id });
    } else if (act === 'close') {
      set({ talk: null });
    } else {
      // 티켓을 돌려주거나 치와와를 달래면 치와와도 화를 푼다. 너구리를 쓰다듬으면 계속 샘낸다
      raccoon.playing = act === 'pet' && talk.id === 'raccoon';
      if (act === 'pet') (talk.id === 'raccoon' ? raccoon : chihuahua).pettedAt = roomClock.now;
      set({ talk: { ...talk, step: act === 'pet' ? 'petted' : 'returned' } });
    }
  },
  cancelWalk: () => set({ heading: null, hurried: false }),
  open: (id) => set({ opened: id, heading: null }),
  close: () => set({ opened: null, talk: null }),
}));
