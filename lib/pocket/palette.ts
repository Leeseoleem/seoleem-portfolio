// 포켓(다마고치 + 둥근 방) 씬에서 쓰는 모든 색. 컴포넌트 안에서 색상 리터럴을 쓰지 않는다.
// UI(DOM) 쪽 토큰은 components/pocket/pocket.css의 --pk-* 변수다.

export const pocketPalette = {
  device: {
    background: '#fbeccb',
    confetti: ['#f7c9b6', '#fff8e4', '#bfe0d2'],
    shell: '#6fb4ea',
    shellDark: '#4b8fd0',
    ring: '#ffd670',
    bezel: '#fff6e2',
    bezelInner: '#5b6370',
    chain: '#b9b3a4',
    buttonA: '#f58b78',
    buttonB: '#ffd05f',
    buttonC: '#86cf86',
  },
  room: {
    // 방 바깥의 잔디. 무늬 없는 단색이다
    void: '#b5dca4',
    base: '#a67a58',
    wallTrim: '#fff5df',
    wallPanel: '#f3dfba',
    sunPatch: '#ffdf9a',
    rug: '#f2927f',
    rugInner: '#ffe0a0',
    glass: '#c4ecff',
    curtain: '#ffb98a',
  },
  furniture: {
    wood: '#d39a63',
    woodDark: '#a56d42',
    woodLight: '#eabd84',
    crt: '#f1e8d0',
    crtDark: '#c9bd9f',
    metal: '#a3c6d8',
    metalDark: '#7fa5ba',
    paper: '#f6f0df',
    ink: '#3a3a48',
    sheet: '#8fbdea',
    pillow: '#f1ead8',
    leaf: '#78bd6a',
    pot: '#e8956b',
    chair: '#7aa7dc',
    phone: '#22242c',
    bookA: '#f08a78',
    bookB: '#ffd27a',
    bookC: '#86c7ae',
    bookD: '#aa9bdb',
  },
  me: {
    skin: '#ffd9ba',
    hair: '#5a413a',
    top: '#ffcf6b',
    bottom: '#6a83b8',
    shoes: '#f1ead8',
    eye: '#33272a',
    glint: '#ffffff',
    mouth: '#b8655a',
    cheek: '#ffb09e',
    pocket: '#f3b94c',
  },
  cat: { fur: '#c3c8d2', dark: '#9aa0ad', belly: '#e8e4da', pink: '#e2808c', eye: '#2a2c30' },
  marker: { idle: '#ffd94f', near: '#ff8f70', glow: '#40300a' },
  shadow: '#2a1c16',
  light: { sun: '#fff0d2', sky: '#cfe0ff', ground: '#e8c4a0', screen: '#8fc4ff', lamp: '#ffb27a' },
} as const;

/** 2D 캔버스 텍스처용 색 */
export const pocketTexture = {
  floor: { base: '#e2b27c', alt: '#dba872', seam: '#c08d5b' },
  wall: { base: '#c4e6da', stripe: '#b9dfd2', dot: '#e4f6ee' },
  screen: { sky: '#4a90e8', cloud: '#f4f8ff', hill: '#58a83c', hillDark: '#3f8a30', bar: '#245edb', start: '#3fa63d', icon: '#ffe28a' },
  easel: { paper: '#f6f0df', a: '#e8553a', b: '#2f6fe0', c: '#f2b83a', line: '#3a3a48' },
  phone: { bg: '#e9ebee', card: '#24262b', a: '#3182f6', b: '#e8553a', c: '#f2b83a' },
  poster: { bg: '#7d86c9', sun: '#f2784b', line: '#f7d046' },
} as const;

/** 액정 네 단계. 어두운 쪽부터 */
export const lcdShades = ['#26301f', '#55663d', '#87985f', '#b4c08c'] as const;
