// 포켓(다마고치 + PS1 방) 씬에서 쓰는 모든 색. 컴포넌트 안에서 색상 리터럴을 쓰지 않는다.
// UI(DOM) 쪽 토큰은 components/pocket/pocket.css의 --pk-* 변수다.

export const pocketPalette = {
  device: {
    background: '#f1e3bf',
    confetti: ['#e6d3a6', '#f7efd8', '#ecc98a'],
    shell: '#2f6fe0',
    shellDark: '#1c47a9',
    ring: '#f2b83a',
    bezel: '#f4ecd6',
    bezelInner: '#2b2f3a',
    chain: '#b9b3a4',
    buttonA: '#e8553a',
    buttonB: '#f2b83a',
    buttonC: '#5cb253',
  },
  room: {
    // 방 바깥은 액정 바탕색이다. 방이 기기 안에 떠 있다는 것을 색으로 남겨 둔다
    void: '#a9b586',
    base: '#5a4638',
    voidDot: '#9ba876',
    wallTrim: '#e9dcc0',
    wallPanel: '#5f8580',
    sunPatch: '#ffdf9a',
    rug: '#c8503c',
    rugInner: '#e9b45a',
    glass: '#8fc7ea',
    curtain: '#d98a4e',
  },
  furniture: {
    wood: '#a86f42',
    woodDark: '#74482c',
    woodLight: '#cf9a62',
    crt: '#d8cdae',
    crtDark: '#a3987b',
    metal: '#7f95a6',
    metalDark: '#566878',
    paper: '#f6f0df',
    ink: '#3a3a48',
    sheet: '#5a86c4',
    pillow: '#f1ead8',
    leaf: '#4f8a45',
    pot: '#c06a3e',
    chair: '#3c5f9e',
    phone: '#22242c',
    bookA: '#c8503c',
    bookB: '#e9b45a',
    bookC: '#4f8a74',
    bookD: '#6a5a9e',
  },
  me: {
    skin: '#f0c39c',
    hair: '#3a2a26',
    top: '#e9b45a',
    bottom: '#39476e',
    shoes: '#f1ead8',
    eye: '#231a18',
    cheek: '#e8957c',
    pocket: '#cf9c3e',
  },
  cat: { fur: '#9a9fa8', dark: '#6b7078', belly: '#e8e4da', pink: '#e2808c', eye: '#2a2c30' },
  marker: { idle: '#f7d046', near: '#ff7a4d' },
  shadow: '#2a1c16',
  light: { sun: '#fff0d2', sky: '#cfe0ff', ground: '#a87a58', screen: '#8fc4ff' },
} as const;

/** 2D 캔버스 텍스처용 색 */
export const pocketTexture = {
  floor: { base: '#b98556', alt: '#ad7a4d', seam: '#7d5333' },
  wall: { base: '#8fb0a6', stripe: '#84a59b', dot: '#a3c0b2' },
  screen: { sky: '#4a90e8', cloud: '#f4f8ff', hill: '#58a83c', hillDark: '#3f8a30', bar: '#245edb', start: '#3fa63d', icon: '#ffe28a' },
  easel: { paper: '#f6f0df', a: '#e8553a', b: '#2f6fe0', c: '#f2b83a', line: '#3a3a48' },
  phone: { bg: '#e9ebee', card: '#24262b', a: '#3182f6', b: '#e8553a', c: '#f2b83a' },
  poster: { bg: '#2c2f58', sun: '#f2784b', line: '#f7d046' },
} as const;

/** 액정 네 단계. 어두운 쪽부터 */
export const lcdShades = ['#26301f', '#55663d', '#87985f', '#b4c08c'] as const;
