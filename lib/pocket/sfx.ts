import { useSyncExternalStore } from 'react';
import { player } from './runtime';

/**
 * 방의 효과음. 파일은 public/sounds/room에 있다.
 * 단추음과 울림, 쓰다듬는 소리, 너구리의 소리는 직접 합성했고, 발소리와 치와와, 종이, 천 소리는 CC0 녹음을 다듬었다(public/sounds/room/README.md).
 * 브라우저는 첫 제스처 전에 소리를 막는다. 그 전에 난 소리는 뒤늦게 몰아 내지 않고 버린다.
 */

interface Sound {
  /** 파일이 여럿이면 번갈아 난다. 같은 소리가 되풀이되는 느낌을 던다 */
  files: string[];
  gain: number;
  /** 날 때마다 높낮이가 달라지는 폭. 0.05면 위아래로 5%다 */
  vary?: number;
  /** 파일을 적힌 차례대로 낸다. 낮은 소리와 높은 소리가 번갈아 나야 할 때 쓴다 */
  inTurn?: boolean;
  /** 한 번 난 뒤 이만큼은 다시 나지 않는다(ms) */
  rest?: number;
}

const numbered = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}-${i + 1}`);

const sounds = {
  // 단추와 대화창
  press: { files: ['press'], gain: 0.34, vary: 0.03, rest: 40 },
  tick: { files: ['tick'], gain: 0.3, vary: 0.02 },
  blip: { files: ['blip'], gain: 0.09, vary: 0.14 },
  near: { files: ['near'], gain: 0.2, rest: 250 },
  swoop: { files: ['swoop'], gain: 0.2, vary: 0.06 },
  open: { files: ['open'], gain: 0.42 },
  close: { files: ['close'], gain: 0.36 },
  monitor: { files: ['monitor'], gain: 0.42 },
  docs: { files: ['docs'], gain: 0.42 },
  letter: { files: ['letter'], gain: 0.42 },
  page: { files: numbered('page', 3), gain: 0.4, vary: 0.05, rest: 90 },
  shutdown: { files: ['shutdown'], gain: 0.42 },
  // 주인공
  // 홀수는 낮고 짝수는 높다. 두 발이 번갈아 도각도각 울린다
  step: { files: numbered('step', 6), gain: 0.18, vary: 0.02, inTurn: true },
  rug: { files: numbered('rug', 5), gain: 0.28, vary: 0.06 },
  stroke: { files: numbered('stroke', 3), gain: 0.24, vary: 0.08 },
  startle: { files: ['startle'], gain: 0.4 },
  hello: { files: ['hello'], gain: 0.42 },
  joy: { files: numbered('joy', 3), gain: 0.34 },
  soothe: { files: ['soothe'], gain: 0.34 },
  ticket: { files: ['ticket'], gain: 0.34 },
  // 동물
  bubble: { files: ['bubble'], gain: 0.14, vary: 0.3 },
  gasp: { files: ['gasp'], gain: 0.24, vary: 0.05, rest: 600 },
  raccoon: { files: numbered('raccoon', 2), gain: 0.18, vary: 0.05, rest: 2500 },
  munch: { files: ['munch'], gain: 0.16, vary: 0.14 },
  huff: { files: ['huff'], gain: 0.36 },
  curl: { files: ['curl'], gain: 0.34, vary: 0.06 },
  bark: { files: numbered('bark', 3), gain: 0.28, vary: 0.05 },
  growl: { files: numbered('growl', 3), gain: 0.22, vary: 0.05 },
  yip: { files: ['yip'], gain: 0.26, vary: 0.06, rest: 900 },
  sniff: { files: ['sniff'], gain: 0.16, vary: 0.08, rest: 6000 },
  thrill: { files: ['thrill'], gain: 0.3 },
  patter: { files: ['patter'], gain: 0.2, vary: 0.1 },
  plop: { files: ['plop'], gain: 0.34 },
  pant: { files: ['pant'], gain: 0.22, vary: 0.07 },
} as const satisfies Record<string, Sound>;

export type SfxName = keyof typeof sounds;

interface PlayOptions {
  /** 소리의 원래 크기에 곱한다 */
  gain?: number;
  /** 이만큼 뒤에 난다(초) */
  delay?: number;
}

/** 책상 때부터 쓰던 이름. 꺼 둔 사람은 계속 꺼진 채로 둔다 */
const STORAGE_KEY = 'seoleem-sound';
/** 파일을 바꾸면 올린다. 브라우저에 남은 옛 파일을 쓰지 않게 한다 */
const VERSION = '5';
/** 소리가 처음 열리는 순간에 누른 단추음은 이만큼까지 기다려 준다(ms) */
const LATE = 400;
/** 이 거리까지는 제 크기로 들리고, 멀어질수록 작아져 FAR에서 FAINT가 된다 */
const CLOSE_BY = 1.2;
const FAR = 5;
const FAINT = 0.25;

let context: AudioContext | null = null;
let output: AudioNode | null = null;
let enabled: boolean | null = null;
const encoded = new Map<string, Promise<ArrayBuffer | null>>();
const buffers = new Map<string, AudioBuffer>();
const lastAt = new Map<SfxName, number>();
const lastFile = new Map<SfxName, number>();
const listeners = new Set<() => void>();

function isOn() {
  if (enabled === null) {
    try {
      enabled = window.localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

function setSoundOn(on: boolean) {
  enabled = on;
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // 저장하지 못해도 이번 방문 동안에는 그대로 동작한다
  }
  for (const notify of listeners) notify();
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

/** 소리가 켜져 있는지와 켜고 끄는 함수 */
export function useSoundOn() {
  return [useSyncExternalStore(subscribe, isOn, () => true), setSoundOn] as const;
}

/** 파일을 미리 받는다. 여러 번 불러도 한 번만 받는다 */
export function loadSounds() {
  for (const { files } of Object.values(sounds)) {
    for (const file of files) {
      if (encoded.has(file)) continue;
      encoded.set(
        file,
        fetch(`/sounds/room/${file}.mp3?v=${VERSION}`)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .catch(() => null),
      );
    }
  }
}

function decode(ctx: AudioContext) {
  for (const [file, data] of encoded) {
    data
      .then((bytes) => (bytes ? ctx.decodeAudioData(bytes) : null))
      .then((buffer) => {
        if (buffer) buffers.set(file, buffer);
      })
      // 풀지 못한 소리는 없는 셈 친다
      .catch(() => undefined);
  }
}

/** 소리를 연다. 사용자의 제스처 안에서 불러야 한다 */
export function unlockSound() {
  if (!context) {
    if (typeof window.AudioContext === 'undefined') return;
    context = new AudioContext();
    // 여러 소리가 겹쳐도 찢어지지 않게 눌러 준다
    const press = context.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 6;
    press.connect(context.destination);
    output = press;
    loadSounds();
    decode(context);
  }
  if (context.state !== 'running') context.resume().catch(() => undefined);
}

/** 같은 파일이 두 번 이어 나지 않게 고른다 */
function pickFile(name: SfxName, { files, inTurn }: Sound) {
  const before = lastFile.get(name) ?? -1;
  const index = files.length === 1 ? 0 : inTurn ? (before + 1) % files.length : (before + 1 + Math.floor(Math.random() * (files.length - (before < 0 ? 0 : 1)))) % files.length;
  lastFile.set(name, index);
  return files[index];
}

export function play(name: SfxName, { gain = 1, delay = 0 }: PlayOptions = {}) {
  if (!context || !output || !isOn()) return;
  const now = performance.now();
  if (context.state !== 'running') {
    context
      .resume()
      .then(() => {
        if (performance.now() - now < LATE) play(name, { gain, delay });
      })
      .catch(() => undefined);
    return;
  }
  const sound: Sound = sounds[name];
  if (now - (lastAt.get(name) ?? -Infinity) < (sound.rest ?? 0)) return;
  const buffer = buffers.get(pickFile(name, sound));
  if (!buffer) return;
  lastAt.set(name, now);
  const source = context.createBufferSource();
  const volume = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 1 + (Math.random() * 2 - 1) * (sound.vary ?? 0);
  volume.gain.value = sound.gain * gain;
  source.connect(volume).connect(output);
  source.start(context.currentTime + delay);
}

/** 방 안의 [x, z]에서 나는 소리. 캐릭터에게서 멀수록 작게 들린다 */
export function playAt(name: SfxName, x: number, z: number, options: PlayOptions = {}) {
  const away = Math.min(1, Math.max(0, (Math.hypot(player.x - x, player.z - z) - CLOSE_BY) / (FAR - CLOSE_BY)));
  play(name, { ...options, gain: (options.gain ?? 1) * (1 - away * (1 - FAINT)) });
}

/** before와 now 사이에 every초마다 돌아오는 때(offset만큼 늦은)를 지났는지. 되풀이되는 움직임에 소리를 맞출 때 쓴다 */
export const passed = (before: number, now: number, every: number, offset = 0) => Math.floor((now - offset) / every) !== Math.floor((before - offset) / every);
