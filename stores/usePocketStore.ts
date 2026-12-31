import { create } from 'zustand';
import { FRENZY_SECONDS } from '@/lib/pocket/frenzy';
import { findPath } from '@/lib/pocket/path';
import { findThing, type ThingId } from '@/lib/pocket/layout';
import { play } from '@/lib/pocket/sfx';
import { ANNOYED_SECONDS, chihuahua, lens, orbit, PETS_MAX, player, raccoon, roomClock } from '@/lib/pocket/runtime';
import { drawPetLine, drawSootheLine, type TalkAct, type TalkStep } from '@/lib/pocket/talks';
import type { ZoomTarget } from '@/stores/useDeskStore';

/** 눌러서 반응하는 중인 상대. 동물이면 대화창이 뜨고, 물건이면 카메라가 다가간 뒤 바로 열린다 */
interface Talking {
  id: ThingId;
  step: TalkStep;
  /** 말을 걸 때 치와와를 더 달래야 하던 횟수. 0이면 삐지지 않았다 */
  grudge: number;
  /** 방금 쓰다듬고 나온 대사 */
  petLine?: string;
}

interface PocketState {
  /** 침대에서 내려왔는지. 메뉴와 조작은 이때부터 받는다 */
  arrived: boolean;
  /** 손이 닿는 것. 표시만 켜고, 눌러야 반응한다 */
  near: ThingId | null;
  opened: ZoomTarget | null;
  /** 도착하면 반응하기로 하고 걸어가는 중인 것 */
  heading: ThingId | null;
  /** 카메라가 다가가 있는 동안의 상대 */
  talk: Talking | null;
  /** 확대하고 돌려 둔 화면을 처음으로 되돌린다 */
  resetView: () => void;
  setArrived: (arrived: boolean) => void;
  setNear: (near: ThingId | null) => void;
  /** 앞에 있으면 바로, 멀면 걸어간 뒤 반응한다 */
  approach: (id: ThingId) => void;
  interact: (id: ThingId) => void;
  /** 대화창에서 고른 일을 한다 */
  choose: (act: TalkAct) => void;
  cancelWalk: () => void;
  open: (id: ZoomTarget) => void;
  close: () => void;
}

export const usePocketStore = create<PocketState>((set, get) => ({
  arrived: false,
  near: null,
  opened: null,
  heading: null,
  talk: null,
  resetView: () => {
    Object.assign(lens, { zoom: 1, yaw: 0, pitch: 0 });
  },
  setArrived: (arrived) => set({ arrived }),
  setNear: (near) => set({ near }),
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
    const now = roomClock.now;
    const busy = (id === 'raccoon' && now - raccoon.annoyedAt < ANNOYED_SECONDS) || (id === 'chihuahua' && now - chihuahua.thrilledAt < FRENZY_SECONDS);
    if (id === 'raccoon' && !busy) raccoon.playing = true;
    // 화난 치와와에게 말을 걸면 짖기를 그치고 토라져 돌아앉는다
    if (id === 'chihuahua') raccoon.playing = false;
    Object.assign(orbit, { yaw: 0, pitch: 0 });
    play('swoop');
    set({ talk: { id, step: busy ? 'busy' : 'start', grudge: id === 'chihuahua' ? chihuahua.grudge : 0 }, heading: null });
  },
  choose: (act) => {
    const { talk } = get();
    if (!talk) return;
    if (act === 'close') {
      set({ talk: null });
    } else {
      // 티켓을 돌려주거나 치와와를 쓰다듬으면 치와와도 짖기를 그친다. 너구리와 더 놀면 계속 샘낸다
      raccoon.playing = act !== 'giveBack' && talk.id === 'raccoon';
      if (act === 'look') {
        raccoon.tickets += 1;
        play('ticket', { delay: 0.12 });
      }
      if (act === 'giveBack') play('raccoon', { delay: 0.1 });
      if (act === 'pet' && talk.id === 'chihuahua' && chihuahua.grudge > 0) {
        // 삐졌을 때는 여러 번 달래야 풀린다. 마지막에야 하트가 뜨고 폴짝폴짝 뛴다
        chihuahua.grudge -= 1;
        chihuahua.soothedAt = roomClock.now;
        if (!chihuahua.grudge) chihuahua.pettedAt = chihuahua.relievedAt = roomClock.now;
        play(chihuahua.grudge ? 'soothe' : 'joy', { delay: 0.25 });
        set({ talk: { ...talk, step: chihuahua.grudge ? 'soothing' : 'soothed', petLine: drawSootheLine(chihuahua.grudge) } });
        return;
      }
      if (act === 'pet') {
        const animal = talk.id === 'raccoon' ? raccoon : chihuahua;
        animal.pets += 1;
        if (animal.pets >= PETS_MAX) {
          animal.pets = 0;
          if (talk.id === 'raccoon') {
            raccoon.annoyedAt = roomClock.now;
            raccoon.playing = false;
            // 떠 있던 하트를 바로 거둔다
            raccoon.pettedAt = -100;
            play('huff');
            play('curl', { delay: 0.2 });
          } else {
            chihuahua.pettedAt = chihuahua.thrilledAt = roomClock.now;
            play('thrill');
          }
          set({ talk: { ...talk, step: 'enough' } });
          return;
        }
        animal.pettedAt = roomClock.now;
        play('joy', { delay: 0.25 });
        if (animal.pets % 3 === 1) play(talk.id === 'raccoon' ? 'raccoon' : 'yip', { delay: 0.6, gain: 0.7 });
        set({ talk: { ...talk, step: 'petted', petLine: drawPetLine(talk.id === 'raccoon' ? 'raccoon' : 'chihuahua', talk.petLine) } });
        return;
      }
      set({ talk: { ...talk, step: act === 'look' ? 'ticket' : 'returned' } });
    }
  },
  cancelWalk: () => set({ heading: null }),
  open: (id) => set({ opened: id, heading: null }),
  close: () => set({ opened: null, talk: null }),
}));
