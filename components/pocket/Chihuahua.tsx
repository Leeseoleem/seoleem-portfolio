'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh, type MeshLambertMaterial } from 'three';
import {
  chihuahuaPivots,
  makeChihuahuaBody,
  makeChihuahuaEar,
  makeChihuahuaFaces,
  makeChihuahuaHead,
  makeChihuahuaTail,
  makeChihuahuaTongue,
  makeCushion,
} from '@/lib/pocket/chihuahua';
import { CUSHION_AT } from '@/lib/pocket/layout';
import { pocketPalette } from '@/lib/pocket/palette';
import { CAMERA_YAW, raccoon, roomClock } from '@/lib/pocket/runtime';
import { Sparks } from './Sparks';

const SIZE = 1.02;
/** 화낼 때 너구리 쪽으로 트는 각도. 얼굴이 화면에서 사라지지 않을 만큼만 돈다 */
const GLARE = 0.6;
/** 짖는 간격과, 처음에 크게 짖는 시간(초) */
const BARK_EVERY = 0.55;
const BARK_SECONDS = 5;

/** 침대 위 방석에 앉은 치와와. 캐릭터가 너구리와 어울리면 샘이 나서 짖고, 그 뒤로도 노려본다 */
export function Chihuahua() {
  const dog = useRef<Group>(null);
  const head = useRef<Mesh>(null);
  const face = useRef<MeshLambertMaterial>(null);
  const earL = useRef<Mesh>(null);
  const earR = useRef<Mesh>(null);
  const tongue = useRef<Mesh>(null);
  const tail = useRef<Mesh>(null);
  const anger = useRef<Group>(null);
  const since = useRef(-1);

  const geometry = useMemo(
    () => ({
      head: makeChihuahuaHead(),
      earL: makeChihuahuaEar(1),
      earR: makeChihuahuaEar(-1),
      tongue: makeChihuahuaTongue(),
      body: makeChihuahuaBody(),
      tail: makeChihuahuaTail(),
      cushion: makeCushion(),
    }),
    [],
  );
  const faces = useMemo(() => makeChihuahuaFaces(), []);
  useEffect(
    () => () => {
      for (const g of Object.values(geometry)) g.dispose();
      for (const map of Object.values(faces)) map.dispose();
    },
    [geometry, faces],
  );

  useFrame((_, delta) => {
    if (!dog.current || !head.current || !face.current || !earL.current || !earR.current || !tongue.current || !tail.current || !anger.current) return;
    const t = roomClock.now;
    const angry = raccoon.awake;
    if (!angry) since.current = -1;
    else if (since.current < 0) since.current = t;
    const age = t - since.current;
    const barking = angry && age < BARK_SECONDS;
    // 짖을 때마다 짧게 튀어 오른다
    const beat = barking ? Math.max(0, Math.sin(((age % BARK_EVERY) / BARK_EVERY) * Math.PI * 2)) : 0;
    const ease = Math.min(1, delta * 9);

    face.current.map = angry ? faces.angry : faces.calm;
    tongue.current.visible = !angry;
    tongue.current.rotation.x = Math.sin(t * 5) * 0.08;
    anger.current.visible = barking;
    anger.current.scale.setScalar(0.9 + beat * 0.25);

    dog.current.position.y = 0.11 + beat * 0.07;
    dog.current.rotation.y += (CAMERA_YAW + (angry ? GLARE : 0) - dog.current.rotation.y) * ease;
    head.current.rotation.x += ((angry ? -0.06 - beat * 0.16 : -0.14 + Math.sin(t * 1.6) * 0.03) - head.current.rotation.x) * Math.min(1, delta * 20);
    head.current.rotation.z += ((angry ? 0 : Math.sin(t * 0.7) * 0.1) - head.current.rotation.z) * ease;
    const fold = angry ? 0.5 : Math.max(0, Math.sin(t * 2.3) - 0.92) * 3;
    earL.current.rotation.z += (-fold - earL.current.rotation.z) * ease;
    earR.current.rotation.z += (fold - earR.current.rotation.z) * ease;
    tail.current.rotation.z = angry ? 0 : Math.sin(t * 7) * 0.45;
  });

  const material = <meshLambertMaterial map={faces.calm} vertexColors flatShading side={DoubleSide} />;
  return (
    <group position={[...CUSHION_AT]} scale={SIZE}>
      <mesh geometry={geometry.cushion} rotation={[0, CAMERA_YAW, 0]}>
        {material}
      </mesh>
      <group ref={dog} position={[0, 0.11, 0.06]} rotation={[0, CAMERA_YAW, 0]}>
        <mesh geometry={geometry.body}>{material}</mesh>
        <mesh ref={tail} geometry={geometry.tail} position={chihuahuaPivots.tail}>
          {material}
        </mesh>
        <mesh ref={head} geometry={geometry.head} position={chihuahuaPivots.head}>
          <meshLambertMaterial ref={face} map={faces.calm} vertexColors flatShading side={DoubleSide} />
          <mesh ref={earL} geometry={geometry.earL} position={chihuahuaPivots.earL}>
            {material}
          </mesh>
          <mesh ref={earR} geometry={geometry.earR} position={chihuahuaPivots.earR}>
            {material}
          </mesh>
          <mesh ref={tongue} geometry={geometry.tongue} position={chihuahuaPivots.tongue}>
            {material}
          </mesh>
          <Sparks ref={anger} at={[-0.25, 0.52, 0.1]} color={pocketPalette.chihuahua.anger} />
        </mesh>
      </group>
    </group>
  );
}
