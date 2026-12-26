import { Clay, egg } from './clay';
import { pocketPalette } from './palette';

const { light, shade } = pocketPalette.steam;

/** 뭉게뭉게한 김 한 덩이. 너비가 0.2쯤이다 */
export const makeSteam = () =>
  new Clay(
    [
      egg(shade, [0, -0.012, 0], [0.07, 0.046, 0.05], { melt: 0.012 }),
      egg(light, [-0.062, 0.002, 0.006], [0.042, 0.042, 0.042], { melt: 0.012 }),
      egg(light, [0.062, 0.006, -0.004], [0.046, 0.046, 0.044], { melt: 0.012 }),
      egg(light, [-0.008, 0.05, 0.004], [0.052, 0.05, 0.048], { melt: 0.012 }),
    ],
    false,
  ).build({ x: [-0.14, -0.085, -0.06, -0.032, 0.012, 0.045, 0.08, 0.14], y: [-0.1, -0.035, -0.008, 0.022, 0.05, 0.08, 0.14], z: [-0.1, -0.03, 0, 0.03, 0.1] });
