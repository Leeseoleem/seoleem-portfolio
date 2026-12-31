import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { pocketPalette } from './palette';

type P = readonly [number, number];

/** 각이 보이는 물방울의 모서리 수와, 비치는 가운데의 크기 */
const SIDES = 8;
const CORE = 0.29;

/** 투명도가 다른 납작한 다각형들을 한 도형으로 모은다. 화면을 보고 떠 있으므로 두께는 없다 */
class Panes {
  private readonly position: number[] = [];
  private readonly color: number[] = [];

  add(color: Color, alpha: number, points: readonly P[], z = 0) {
    for (let i = 1; i < points.length - 1; i++) {
      for (const [x, y] of [points[0], points[i], points[i + 1]]) {
        this.position.push(x, y, z);
        this.color.push(color.r, color.g, color.b, alpha);
      }
    }
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 4));
    return geometry;
  }
}

const corner = (i: number, r: number): P => {
  const a = ((i + 0.5) / SIDES) * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
};

/** 잘 때 떠오르는 물방울. 지름이 1이고, 둘레의 면마다 비치는 정도가 다르다 */
export function makeDroplet() {
  const { body, deep, rim } = pocketPalette.bubble;
  const panes = new Panes();
  const [light, shade, shine] = [body, deep, rim].map((c) => new Color(c));
  panes.add(light, 0.16, Array.from({ length: SIDES }, (_, i) => corner(i, CORE)));
  for (let i = 0; i < SIDES; i++) {
    // 왼쪽 위가 밝고 오른쪽 아래로 갈수록 물빛이 짙다
    const facing = (1 + Math.cos(((i + 1) / SIDES) * Math.PI * 2 + Math.PI / 4)) / 2;
    panes.add(light.clone().lerp(shade, facing), 0.26 + facing * 0.3, [corner(i, CORE), corner(i, 0.5), corner(i + 1, 0.5), corner(i + 1, CORE)]);
  }
  panes.add(shine, 0.92, [[-0.31, 0.1], [-0.2, 0.08], [-0.07, 0.22], [-0.1, 0.33], [-0.23, 0.27]], 0.001);
  panes.add(shine, 0.45, [[0.16, -0.27], [0.27, -0.16], [0.24, -0.27]], 0.001);
  return panes.build();
}

/** 물방울이 톡 터지며 튀는 조각들 */
export function makeSplash() {
  const panes = new Panes();
  const color = new Color(pocketPalette.bubble.rim);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const at = (r: number, side: number): P => [Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side];
    panes.add(color, 0.85, [at(0.32, 0), at(0.41, 0.045), at(0.52, 0), at(0.41, -0.045)]);
  }
  return panes.build();
}
