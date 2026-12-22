'use client';

import type { ReactNode } from 'react';
import { DoubleSide, Vector2, type Texture, type WebGLProgramParametersWithUniforms } from 'three';

type Vec3 = [number, number, number];

/** 꼭짓점을 맞출 격자. 렌더 해상도와 같게 두면 한 픽셀 단위로 덜컥거린다 */
export const snapGrid = { value: new Vector2(320, 240) };

/** PS1은 꼭짓점 좌표가 정수라 움직일 때 면이 떨린다. 그 버릇을 그대로 옮긴다 */
function snapVertices(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uSnap = snapGrid;
  shader.vertexShader = `uniform vec2 uSnap;\n${shader.vertexShader}`.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    vec2 snapHalf = uSnap * 0.5;
    gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapHalf + 0.5) / snapHalf * gl_Position.w;`,
  );
}

interface PsxProps {
  color?: string;
  map?: Texture;
  /** 스스로 빛나는 면(화면, 전구) */
  glow?: boolean;
  double?: boolean;
}

/** 이 씬의 모든 물건이 쓰는 재질. 각진 면, 꼭짓점 떨림 */
export function Psx({ color, map, glow = false, double = false }: PsxProps) {
  const side = double ? { side: DoubleSide } : {};
  if (glow) return <meshBasicMaterial color={color} map={map ?? null} onBeforeCompile={snapVertices} {...side} />;
  return <meshLambertMaterial color={color} map={map ?? null} flatShading onBeforeCompile={snapVertices} {...side} />;
}

interface BoxProps extends PsxProps {
  at: Vec3;
  size: Vec3;
  turn?: Vec3;
  children?: ReactNode;
}

/** 상자 하나. at은 상자의 중심이다 */
export function Box({ at, size, turn, children, ...material }: BoxProps) {
  return (
    <mesh position={at} rotation={turn}>
      <boxGeometry args={size} />
      <Psx {...material} />
      {children}
    </mesh>
  );
}
