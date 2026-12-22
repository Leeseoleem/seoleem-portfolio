'use client';

import type { ReactNode } from 'react';
import { DoubleSide, type Texture } from 'three';

type Vec3 = [number, number, number];

interface SoftProps {
  color?: string;
  map?: Texture;
  /** 스스로 빛나는 면(화면, 전구) */
  glow?: boolean;
  double?: boolean;
}

/** 이 씬의 모든 물건이 쓰는 재질. 면은 적지만 음영은 매끈하게 잇는다 */
export function Soft({ color, map, glow = false, double = false }: SoftProps) {
  const side = double ? { side: DoubleSide } : {};
  if (glow) return <meshBasicMaterial color={color} map={map ?? null} {...side} />;
  return <meshLambertMaterial color={color} map={map ?? null} {...side} />;
}

interface BoxProps extends SoftProps {
  at: Vec3;
  size: Vec3;
  turn?: Vec3;
  children?: ReactNode;
}

/** 상자 하나. at은 상자의 중심이다. 모서리를 굴리지 않는다. 옛날 게임의 가구는 면 여섯이 전부였다 */
export function Box({ at, size, turn, children, ...material }: BoxProps) {
  return (
    <mesh position={at} rotation={turn}>
      <boxGeometry args={size} />
      <Soft {...material} />
      {children}
    </mesh>
  );
}

/** 찌그러뜨린 공. 윤곽은 각지고 음영만 부드럽다. 몸, 머리처럼 말랑한 덩어리에 쓴다 */
export function Blob({ at, size, turn, ...material }: Omit<BoxProps, 'children'>) {
  return (
    <mesh position={at} rotation={turn} scale={[size[0] / 2, size[1] / 2, size[2] / 2]}>
      <sphereGeometry args={[1, 8, 5]} />
      <Soft {...material} />
    </mesh>
  );
}
