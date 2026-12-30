import { Vector3 } from 'three';
import { lerp } from '../../scroll/timeline';
import { curve } from '../worlds/motion';

export const FOV = 35;

export interface Pose {
  position: Vector3;
  target: Vector3;
  shiftX: number;
  shiftY: number;
}

const wide = {
  dist: curve([
    [0, 13],
    [0.12, 12],
    [0.29, 6.9],
    [0.34, 6.6],
    [0.42, 9.4],
    [0.5, 8.6],
    [0.6, 6.5],
    [0.9, 6.5],
    [1, 9.6],
  ]),
  yaw: curve([
    [0, -0.05],
    [0.12, 0.03],
    [0.3, 0.22],
    [0.42, 0.1],
    [0.58, 0],
    [0.9, 0],
    [1, -0.12],
  ]),
  pitch: curve([
    [0, 0.04],
    [0.3, 0.1],
    [0.36, 0.16],
    [0.46, 0.34],
    [0.6, 0.06],
    [0.9, 0.06],
    [1, 0.1],
  ]),
  shiftX: curve([
    [0, 0],
    [0.55, 0],
    [0.62, 0.19],
    [0.9, 0.19],
    [1, 0.2],
  ]),
  shiftY: curve([
    [0, -0.1],
    [0.12, -0.02],
    [0.24, 0.05],
    [0.36, 0.05],
    [0.55, 0.05],
    [0.62, 0],
    [1, 0],
  ]),
};
const tall = {
  dist: curve([
    [0, 16],
    [0.12, 14.8],
    [0.29, 8.6],
    [0.34, 8.4],
    [0.42, 13],
    [0.5, 12.6],
    [0.6, 10.6],
    [0.9, 10.6],
    [1, 13.5],
  ]),
  yaw: wide.yaw,
  pitch: wide.pitch,
  shiftX: curve([
    [0, 0],
    [1, 0],
  ]),
  shiftY: curve([
    [0, 0],
    [0.2, 0.05],
    [0.55, 0.06],
    [0.62, 0.17],
    [0.9, 0.17],
    [1, 0.2],
  ]),
};

/** Camera on the scroll path. Pure function of progress and screen shape. */
export function orbitPose(p: number, portrait: number, out: Pose): Pose {
  const g = (k: keyof typeof wide) => lerp(wide[k](p), tall[k](p), portrait);
  const d = g('dist');
  const yaw = g('yaw');
  const pitch = g('pitch');
  out.position.set(
    Math.sin(yaw) * Math.cos(pitch) * d,
    Math.sin(pitch) * d,
    Math.cos(yaw) * Math.cos(pitch) * d,
  );
  out.target.set(0, 0, 0);
  out.shiftX = g('shiftX');
  out.shiftY = g('shiftY');
  return out;
}

/** Low pass over the open region, looking toward the horizon, clear of the panel. */
export function divePose(portrait: number, out: Pose): Pose {
  out.position.set(
    lerp(0.12, 0, portrait),
    lerp(-0.98, -1.25, portrait),
    lerp(1.86, 2.1, portrait),
  );
  out.target.set(0, 0.1, 1.24);
  out.shiftX = lerp(-0.23, 0, portrait);
  out.shiftY = lerp(0.02, 0.36, portrait);
  return out;
}

export const makePose = (): Pose => ({
  position: new Vector3(),
  target: new Vector3(),
  shiftX: 0,
  shiftY: 0,
});
