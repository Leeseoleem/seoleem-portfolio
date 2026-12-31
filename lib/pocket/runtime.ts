import { PerspectiveCamera } from 'three';
import { PLAYER_START, type Point } from './layout';

/** 프레임마다 바뀌는 값. 리액트 상태로 두면 매 프레임 다시 그리게 되므로 여기 둔다 */
export const player = {
  x: PLAYER_START[0],
  z: PLAYER_START[1],
  yaw: 0,
  moving: false,
  /** 멈춰서 표정을 짓는 중. 카메라가 조금 다가간다 */
  focus: false,
  path: [] as Point[],
};

/**
 * 씬이 흐른 시간(초). 움직임은 모두 이것으로 잰다.
 * R3F의 clock은 frameloop가 바뀔 때마다 0으로 돌아가므로, 내용을 보고 닫으면 시간이 거꾸로 흐른다.
 */
export const roomClock = { now: 0 };

/** 너구리가 티켓을 준 횟수와, 그 뒤로 아직 함께 놀고 있는지(치와와가 이것을 보고 샘낸다), 쓰다듬은 때와 횟수, 귀찮아하기 시작한 때, 자고 있는지 */
export const raccoon = { tickets: 0, playing: false, pettedAt: -100, pets: 0, annoyedAt: -100, asleep: true };

/** 치와와를 쓰다듬은 때(아직이면 아주 먼 과거)와 횟수, 너무 기뻐 날뛰기 시작한 때, 달래 주다가 기분이 다 풀린 때, 지금 화나거나 삐져 있는지, 자고 있는지 */
export const chihuahua = { pettedAt: -100, pets: 0, thrilledAt: -100, grudge: 0, soothedAt: -100, relievedAt: -100, upset: false, asleep: true };
/** 이만큼 쓰다듬으면 너구리는 ANNOYED_SECONDS 동안 몸을 말고 상대해 주지 않고, 치와와는 기뻐서 날뛴다 */
export const PETS_MAX = 10;
export const ANNOYED_SECONDS = 30;

/** 자다 깬 동물이 놀라는 시간과, 깨어 있던 동물이 다가온 캐릭터를 보고 웃는 시간(초) */
export const STARTLED_SECONDS = 1.2;
export const GREET_SECONDS = 3;
/** 마지막으로 다가오거나 말을 건 뒤 이만큼 지나면 동물이 졸기 시작한다(초) */
export const QUIET_SECONDS = 60;

/** 사용자가 맞춘 화면. 배율과, 기본 시점에서 옆으로(yaw), 위로(pitch) 돌린 각도다 */
export const lens = { zoom: 1, yaw: 0, pitch: 0 };
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 3;
/** 돌릴 수 있는 범위. 뒤쪽과 왼쪽 벽의 바깥이 보이기 전에 멈춘다 */
export const YAW_RANGE = [-0.32, 1.05] as const;
export const PITCH_RANGE = [-0.32, 0.62] as const;

/** 물건 앞으로 다가간 정도. 0이면 방 전체, 1이면 물건을 비춘다 */
export const closeup = { k: 0 };

/** 다가간 채로 사용자가 돌린 각도. 새로 말을 걸 때마다 0에서 시작한다 */
export const orbit = { yaw: 0, pitch: 0 };

/** 화난 치와와를 비출 때인지. 침대가 화면에 들어오지 않는 좁은 화면에서만 카메라가 따른다 */
export const glance = { on: false };

/** 누르고 있는 이동 키. -1, 0, 1 */
export const input = { x: 0, y: 0 };

/** 방을 찍는 카메라. 화면을 눌렀을 때 바닥 위치를 구하는 쪽도 같은 것을 쓴다 */
export const roomCamera = new PerspectiveCamera(32, 1, 1, 60);

/** 방 카메라가 처음 바라보는 방향(y축) */
export const CAMERA_YAW = 0.36;

/** 지금 방 카메라가 실제로 바라보는 방향(y축). 이동 키와 돌아보는 얼굴을 화면 기준으로 맞출 때 쓴다 */
export const heading = { yaw: CAMERA_YAW };

/** 삐진 치와와가 풀릴 때까지 쓰다듬어야 하는 횟수. chihuahua.grudge가 남은 횟수다 */
export const GRUDGE = 3;
