import { links } from '@/lib/desk/links';
import type { AnimalId } from './layout';
import { GRUDGE } from './runtime';

/** 고른 뒤에 할 일. 너구리의 입 확인하기, 티켓 돌려주기, 쓰다듬기, 대화 끝내기 */
export type TalkAct = 'look' | 'giveBack' | 'pet' | 'close';

export interface Choice {
  label: string;
  act: TalkAct;
  /** 있으면 단추 대신 새 탭으로 여는 링크로 그린다 */
  href?: string;
}

export interface Talk {
  name: string;
  line: string;
  /** 마지막 것은 언제나 그만두는 쪽이다. Esc가 이것을 고른다. 비어 있으면 대사만 보여 주고 저절로 끝난다 */
  choices: readonly Choice[];
}

/** start는 말을 건 직후, ticket은 너구리의 입에서 티켓이 나온 뒤, returned는 티켓을 돌려준 뒤, petted는 쓰다듬은 뒤, soothing은 삐진 치와와를 달래는 중, soothed는 다 풀린 순간이다. enough는 너무 많이 쓰다듬은 순간, busy는 그 뒤로 아직 진정하지 않았을 때다 */
export type TalkStep = 'start' | 'ticket' | 'returned' | 'petted' | 'soothing' | 'soothed' | 'enough' | 'busy';

const starts: Record<AnimalId, Talk> = {
  raccoon: {
    name: '너구리',
    line: '너구리가 무언가 우물거리고 있다.\n어떻게 할까?',
    choices: [{ label: '입을 확인한다', act: 'look' }, { label: '쓰다듬기', act: 'pet' }, { label: '그냥 두기', act: 'close' }],
  },
  chihuahua: { name: '치와와', line: '치와와가 꼬리를 살랑거리며 올려다본다.\n어떻게 할까?', choices: [{ label: '쓰다듬기', act: 'pet' }, { label: '그냥 두기', act: 'close' }] },
};

const jealous: Talk = { ...starts.chihuahua, line: '치와와가 등을 돌려 버렸다…\n어떻게 할까?', choices: [{ label: '쓰다듬어 달래기', act: 'pet' }, { label: '그냥 두기', act: 'close' }] };

/** 달래다 말고 떠났다가 돌아왔을 때 */
const halfSoothed: Talk = { ...jealous, line: '아직 덜 풀린 것 같다…\n어떻게 할까?' };

const soothing: Omit<Talk, 'line'> = { name: '치와와', choices: [{ label: '더 달래기', act: 'pet' }, { label: '그만하기', act: 'close' }] };

const ticket: Talk = {
  name: '너구리',
  line: '입에서 GitHub행 티켓이 나왔다!\n어떻게 할까?',
  choices: [{ label: 'GitHub로 이동', act: 'close', href: links.github }, { label: '돌려주기', act: 'giveBack' }],
};

const returned: Talk = { name: '너구리', line: '티켓을 돌려주었다.\n너구리가 입에 쏙 집어넣는다.', choices: [{ label: '쓰다듬기', act: 'pet' }, { label: '인사하기', act: 'close' }] };

const petted: Record<AnimalId, Omit<Talk, 'line'>> = {
  raccoon: { name: '너구리', choices: [{ label: '더 쓰다듬기', act: 'pet' }, { label: '그만하기', act: 'close' }] },
  chihuahua: { name: '치와와', choices: [{ label: '더 쓰다듬기', act: 'pet' }, { label: '그만하기', act: 'close' }] },
};

/** 쓰다듬을 때마다 하나씩 뽑아 보여 준다 */
const petLines: Record<AnimalId, readonly string[]> = {
  raccoon: [
    '너구리가 머리를 비비적거린다.\n기분이 좋아 보인다.',
    '너구리의 털은 생각보다 복슬복슬하다.',
    '손에 너구리 털이 잔뜩 붙었다!',
    '너구리의 온기로 손이 따뜻해졌다…',
    '통통한 볼이 말랑말랑하다.',
    '너구리의 꼬리가 손목을 살랑 스쳤다.',
    '너구리가 못 이기는 척 가만히 있어 준다.',
    '너구리가 우물거리던 입을 잠깐 멈췄다.',
    '너구리의 눈이 스르르 감긴다…',
  ],
  chihuahua: [
    '치와와가 기분 좋은 듯 눈을 꼭 감는다.',
    '치와와의 보드라움이 느껴진다.',
    '손에 털이 잔뜩 붙었다!',
    '치와와의 온기로 손이 따뜻해졌다…',
    '치와와가 손바닥에 머리를 콩 들이민다.',
    '치와와의 꼬리가 보이지 않을 만큼 빨라졌다!',
    '치와와가 손등을 낼름 핥았다.',
    '귀 뒤를 긁어 주니 치와와가 녹아내린다…',
    '치와와에게서 고소한 냄새가 난다.',
  ],
};

/** 삐진 치와와를 달래는 동안의 대사. 차례로 조금 풀림, 적당히 풀림, 거의 다 풀림이다 */
const sootheLines: readonly (readonly string[])[] = [
  ['슬그머니 돌아앉는다.', '힐끔 이쪽을 돌아본다.', '곁눈질로 손을 살핀다.', '돌아보긴 했지만 아직 뾰로통하다…', '이쪽을 보며 콧방귀를 뀐다. 흥!'],
  ['꼬리 끝이 슬쩍 흔들렸다.', '꼬리가 살랑, 움직인 것 같다.', '표정은 뚱한데 꼬리가 흔들린다.', '참으려 해도 꼬리가 움찔거린다.', '손 냄새를 킁킁, 꼬리를 살랑.'],
  ['제자리에서 폴짝폴짝 뛴다!', '꼬리를 흔들며 뛰어오른다!', '방석 위에서 통통 튄다!', '신이 나서 폴짝거린다!', '못 참고 폴짝 뛰어오른다!'],
];

const bags = new Map<readonly string[], string[]>();

/** 대사를 무작위로 뽑는다. 한 바퀴를 다 보기 전에는 같은 것이 나오지 않고, 바로 앞의 것도 피한다 */
function draw(lines: readonly string[], last?: string) {
  const left = bags.get(lines);
  const bag = left?.length ? left : [...lines];
  const fresh = bag.filter((line) => line !== last);
  const line = fresh[Math.floor(Math.random() * fresh.length)];
  bags.set(lines, bag.filter((other) => other !== line));
  return line;
}

export const drawPetLine = (id: AnimalId, last?: string) => draw(petLines[id], last);

/** 다 달랜 순간 덧붙는 말 */
const SOOTHED = '기분이 풀린 것 같다.';

/** left는 이번에 쓰다듬고 나서 더 달래야 하는 횟수다 */
export const drawSootheLine = (left: number) => {
  const line = draw(sootheLines[sootheLines.length - 1 - left]);
  return left ? line : `${line}\n${SOOTHED}`;
};

const enough: Record<AnimalId, Talk> = {
  raccoon: { name: '너구리', line: '너구리가 귀찮다는 듯 몸을 둥글게 말아 버린다…\n나중에 다시 오자.', choices: [] },
  chihuahua: { name: '치와와', line: '치와와가 기뻐서 주체하지 못한다!!!', choices: [] },
};

const busy: Record<AnimalId, Talk> = {
  raccoon: { name: '너구리', line: '너구리가 여전히 귀찮아 보인다…', choices: [] },
  chihuahua: { name: '치와와', line: '치와와가 흥분을 주체하지 못하는 듯하다…', choices: [] },
};

/** grudge는 말을 걸 때 치와와를 더 달래야 하던 횟수다 */
export function talkOf(id: AnimalId, step: TalkStep, grudge: number, petLine = ''): Talk {
  if (step === 'ticket') return ticket;
  if (step === 'returned') return returned;
  if (step === 'petted') return { ...petted[id], line: petLine };
  if (step === 'soothing') return { ...soothing, line: petLine };
  if (step === 'soothed') return { name: '치와와', line: petLine, choices: [] };
  if (step === 'enough') return enough[id];
  if (step === 'busy') return busy[id];
  if (id === 'chihuahua' && grudge > 0) return grudge < GRUDGE ? halfSoothed : jealous;
  return starts[id];
}
