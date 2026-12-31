'use client';

import { BoxGeometry, DoubleSide, Float32BufferAttribute, type Texture } from 'three';

export type Vec3 = [number, number, number];

interface SoftProps {
  color?: string;
  map?: Texture;
  /** 스스로 빛나는 면(화면, 전구) */
  glow?: boolean;
  double?: boolean;
  /** 면마다 각이 보이게 한다. 방 안의 물건은 캐릭터와 맞추려고 모두 켠다 */
  flat?: boolean;
  /** 도형에 넣어 둔 면별 농담을 색에 곱한다 */
  toned?: boolean;
}

/** 이 씬의 물건이 쓰는 재질 */
export function Soft({ color, map, glow = false, double = false, flat = false, toned = false }: SoftProps) {
  const side = double ? { side: DoubleSide } : {};
  if (glow) return <meshBasicMaterial color={color} map={map ?? null} vertexColors={toned} {...side} />;
  return <meshLambertMaterial color={color} map={map ?? null} flatShading={flat} vertexColors={toned} {...side} />;
}

/** 면의 순서는 BoxGeometry를 따른다. +x, -x, +y, -y, +z, -z */
const FACE_TONES = [0.86, 0.8, 1.06, 0.7, 0.97, 0.84] as const;
/** 한 면을 둘로 나눠 한쪽만 살짝 어둡게 한다. 넓은 면이 한 색으로 밋밋해지지 않는다 */
const HALF_TONES = [0.93, 1.02] as const;

/** 크기가 1인 상자. 모든 상자가 함께 쓰고 크기는 mesh의 scale로 준다 */
function makeTonedBox() {
  const geometry = new BoxGeometry(1, 1, 1, 2, 1, 2).toNonIndexed();
  const { count } = geometry.attributes.position;
  const perFace = [2, 2, 4, 4, 2, 2].map((quads) => quads * 6);
  const colors: number[] = [];
  let face = 0;
  let used = 0;
  for (let i = 0; i < count; i += 6) {
    if (used === perFace[face]) {
      face += 1;
      used = 0;
    }
    const tone = FACE_TONES[face] * HALF_TONES[(used / 6) % 2];
    for (let k = 0; k < 6; k++) colors.push(tone, tone, tone);
    used += 6;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

const tonedBox = makeTonedBox();

interface BoxProps extends Pick<SoftProps, 'color' | 'glow'> {
  at: Vec3;
  size: Vec3;
  turn?: Vec3;
}

/** 상자 하나. at은 상자의 중심이다 */
export function Box({ at, size, turn, color, glow }: BoxProps) {
  return (
    <mesh position={at} rotation={turn} scale={size} geometry={tonedBox} dispose={null}>
      <Soft color={color} glow={glow} flat toned={!glow} />
    </mesh>
  );
}
