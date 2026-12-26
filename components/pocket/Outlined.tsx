'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, BufferGeometry, Color, Mesh, MeshLambertMaterial, ShaderMaterial, type Group, type Object3D } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ThingId } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { roomClock } from '@/lib/pocket/runtime';
import { usePocketStore } from '@/stores/usePocketStore';

/** 테두리의 두께. 방의 치수와 같은 단위다 */
const WIDTH = 0.045;

/** 면마다 갈라진 꼭짓점을 자리로만 합친다. 그래야 부풀렸을 때 모서리가 벌어지지 않는다 */
function makeHull(source: BufferGeometry) {
  const bare = new BufferGeometry();
  bare.setAttribute('position', source.getAttribute('position').clone());
  if (source.index) bare.setIndex(source.index.clone());
  const hull = mergeVertices(bare, 0.0005);
  bare.dispose();
  hull.computeVertexNormals();
  return hull;
}

const makeMaterial = () =>
  new ShaderMaterial({
    side: BackSide,
    uniforms: { uColor: { value: new Color(pocketPalette.marker.outline) }, uWidth: { value: WIDTH } },
    // 상자는 크기를 scale로 주므로, 축마다 늘어난 비율을 뺀 방향으로 민다. 얇은 판에서도 두께가 고르다
    vertexShader: /* glsl */ `
      uniform float uWidth;
      void main() {
        mat3 turn = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
        vec4 place = modelMatrix * vec4(position, 1.0);
        place.xyz += normalize(turn * normal) * uWidth;
        vec4 seen = viewMatrix * place;
        gl_Position = projectionMatrix * seen;
        // 깊이만 뒤로 물린다. 손잡이나 글쇠처럼 물건 안쪽에 솟은 것에는 선이 생기지 않는다
        seen.z -= 0.07;
        vec4 behind = projectionMatrix * seen;
        gl_Position.z = behind.z / behind.w * gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });

/** 물건을 조금 부풀려 뒷면만 그린 껍데기. 물건의 도형마다 하나씩 붙인다 */
class Outline {
  private readonly material = makeMaterial();
  private readonly hulls = new Map<BufferGeometry, BufferGeometry>();
  private readonly shells: Mesh[] = [];

  constructor(root: Object3D) {
    const targets: Mesh[] = [];
    // 화면, 그늘, 표시처럼 빛을 받지 않는 것은 두르지 않는다
    root.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof MeshLambertMaterial) targets.push(o);
    });
    for (const mesh of targets) {
      const hull = this.hulls.get(mesh.geometry) ?? makeHull(mesh.geometry);
      this.hulls.set(mesh.geometry, hull);
      const shell = new Mesh(hull, this.material);
      shell.visible = false;
      mesh.add(shell);
      this.shells.push(shell);
    }
  }

  update(on: boolean, now: number) {
    for (const shell of this.shells) shell.visible = on;
    this.material.uniforms.uWidth.value = WIDTH * (1 + Math.sin(now * 5) * 0.18);
  }

  dispose() {
    for (const shell of this.shells) shell.removeFromParent();
    for (const hull of this.hulls.values()) hull.dispose();
    this.material.dispose();
  }
}

/** 앞에 서면 테두리가 켜지는 물건 */
export function Outlined({ id, children }: { id: ThingId; children: ReactNode }) {
  const root = useRef<Group>(null);
  const outline = useRef<Outline>(null);

  useEffect(() => {
    if (!root.current) return;
    const made = new Outline(root.current);
    outline.current = made;
    return () => {
      outline.current = null;
      made.dispose();
    };
  }, []);

  useFrame(() => outline.current?.update(usePocketStore.getState().near === id && !usePocketStore.getState().talk, roomClock.now));

  return <group ref={root}>{children}</group>;
}
