import { links } from '@/lib/desk/links';
import type { AnimalId } from './layout';

/** 고른 뒤에 할 일. 티켓 돌려주기, 쓰다듬기, 대화 끝내기 */
export type TalkAct = 'giveBack' | 'pet' | 'close';

export interface Choice {
  label: string;
  act: TalkAct;
  /** 있으면 단추 대신 새 탭으로 여는 링크로 그린다 */
  href?: string;
}

export interface Talk {
  name: string;
  line: string;
  /** 마지막 것은 언제나 그만두는 쪽이다. Esc와 B가 이것을 고른다 */
  choices: readonly Choice[];
}

/** start는 말을 건 직후, returned는 티켓을 돌려준 뒤, petted는 쓰다듬은 뒤다 */
export type TalkStep = 'start' | 'returned' | 'petted';

const starts: Record<AnimalId, Talk> = {
  raccoon: {
    name: '너구리',
    line: '너구리가 GitHub행 티켓을 보여 준다.\n어떻게 할까?',
    choices: [{ label: 'GitHub로 이동', act: 'close', href: links.github }, { label: '쓰다듬기', act: 'pet' }, { label: '돌려주기', act: 'giveBack' }],
  },
  chihuahua: { name: '치와와', line: '치와와가 꼬리를 살랑거리며 올려다본다.\n어떻게 할까?', choices: [{ label: '쓰다듬기', act: 'pet' }, { label: '그냥 두기', act: 'close' }] },
};

const jealous: Talk = { ...starts.chihuahua, line: '너구리하고만 놀아서 단단히 화났다.\n어떻게 할까?', choices: [{ label: '쓰다듬어 달래기', act: 'pet' }, { label: '그냥 두기', act: 'close' }] };

const returned: Talk = { name: '너구리', line: '티켓을 돌려주었다.\n너구리가 입에 쏙 집어넣는다.', choices: [{ label: '쓰다듬기', act: 'pet' }, { label: '인사하기', act: 'close' }] };

const petted: Record<AnimalId, Talk> = {
  raccoon: { name: '너구리', line: '너구리가 머리를 비비적거린다.\n기분이 좋아 보인다.', choices: [{ label: '더 쓰다듬기', act: 'pet' }, { label: '그만하기', act: 'close' }] },
  chihuahua: { name: '치와와', line: '치와와가 기분 좋은 듯 눈을 꼭 감는다.', choices: [{ label: '더 쓰다듬기', act: 'pet' }, { label: '그만하기', act: 'close' }] },
};

export function talkOf(id: AnimalId, step: TalkStep, angry: boolean): Talk {
  if (step === 'returned') return returned;
  if (step === 'petted') return petted[id];
  return id === 'chihuahua' && angry ? jealous : starts[id];
}
