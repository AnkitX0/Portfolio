/**
 * The whole collision as pure functions of progress. The shaders in glsl.ts mirror
 * `burst`; keep the constants in step.
 */
import { Quaternion, Vector3 } from 'three';
import { EXPLORE, lerp, regionTurn, smooth, clamp01 } from '../../scroll/timeline';

export const R_KERNEL = 1;
export const R_EMBER = 0.94;
export const R_RUIN = 1.26;

/** Region centres as [latitude, longitude] in degrees, in content order. */
export const REGION_LATLON: [number, number][] = [
  [60, 0],
  [12, 42],
  [-13, 130],
  [-60, 178],
  [-11, 222],
  [14, 312],
];

export const latLonToDir = (lat: number, lon: number) => {
  const a = (lat * Math.PI) / 180;
  const o = (lon * Math.PI) / 180;
  return new Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o));
};

export const REGION_DIRS = REGION_LATLON.map(([a, o]) => latLonToDir(a, o));

/** Piecewise monotone cubic through [x, y] keys. No overshoot, so nothing pops or reverses. */
export function curve(keys: [number, number][]): (x: number) => number {
  const n = keys.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++)
    d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const m: number[] = [0];
  for (let i = 1; i < n - 1; i++)
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(0);
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const t = (x - keys[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * keys[i][1] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * keys[i + 1][1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Centre-to-centre distance. The surfaces touch at 1.94, near progress 0.3. */
const separation = curve([
  [0, 8.6],
  [0.12, 7.4],
  [0.22, 4.4],
  [0.3, 1.96],
  [0.335, 1.62],
  [0.4, 1.5],
]);

/** 1 on tall screens, 0 on wide ones. */
export const portraitness = (aspect: number) => 1 - smooth(aspect, 0.72, 1.15);

export function worldAxis(portrait: number, out: Vector3) {
  return out
    .set(lerp(1, 0.4, portrait), lerp(-0.1, -0.92, portrait), lerp(-0.12, 0, portrait))
    .normalize();
}

export function worldPositions(p: number, portrait: number, kernel: Vector3, ember: Vector3) {
  const axis = worldAxis(portrait, new Vector3());
  const d = separation(p) * lerp(1, 0.8, portrait * (1 - smooth(p, 0.1, 0.28)));
  kernel.copy(axis).multiplyScalar(-d * 0.5);
  ember.copy(axis).multiplyScalar(d * 0.5);
}

/** Planet self-rotation is scroll-driven until impact, so shards land in the same place. */
export const kernelSpin = (p: number) => -0.7 + p * 2.6;
export const emberSpin = (p: number) => 1.1 - p * 2.2;

const sunX = curve([
  [0, 0.86],
  [0.3, 0.72],
  [0.58, 0.78],
  [0.9, 0.78],
  [1, 0.92],
]);
const sunY = curve([
  [0, 0.36],
  [0.3, 0.42],
  [0.58, 0.42],
  [0.9, 0.42],
  [1, 0.3],
]);
const sunZ = curve([
  [0, -0.02],
  [0.14, 0.05],
  [0.3, 0.3],
  [0.58, 0.46],
  [0.9, 0.46],
  [1, 0.16],
]);
export const sunDirection = (p: number, out: Vector3) =>
  out.set(sunX(p), sunY(p), sunZ(p)).normalize();

const Y = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const qa = new Quaternion();
const qb = new Quaternion();

/** Rotation that brings a latitude/longitude to face +Z with north still up. */
export function faceQuaternion(lat: number, lon: number, out: Quaternion) {
  qa.setFromAxisAngle(X, (lat * Math.PI) / 180);
  qb.setFromAxisAngle(Y, (-lon * Math.PI) / 180);
  return out.multiplyQuaternions(qa, qb);
}

export function ruinQuaternion(p: number, out: Quaternion, yaw = 0, pitch = 0) {
  const t = regionTurn(p);
  const i = Math.min(REGION_LATLON.length - 2, Math.floor(t));
  const f = t - i;
  const [la, lo] = REGION_LATLON[i];
  const [lb, lob] = REGION_LATLON[i + 1];
  const spinIn = (1 - smooth(p, 0.4, EXPLORE.from + 0.015)) * 1.5;
  const lift = smooth(p, 0.9, 0.975);
  const lat = lerp(la, lb, f) * (1 - lift) + lift * -46;
  const lon = lerp(lo, lob, f) + lift * -26;
  return faceQuaternion(
    Math.max(-89, Math.min(89, lat + (pitch * 180) / Math.PI)),
    lon - ((yaw + spinIn) * 180) / Math.PI,
    out,
  );
}

/** Same formula as the vertex shader: where a planet shard has flown to. World space. */
export function burst(
  centre: Vector3,
  rand: [number, number, number, number],
  toOther: Vector3,
  planet: Vector3,
  radius: number,
  p: number,
): Vector3 {
  const delay = (1 - centre.dot(toOther)) * 0.5;
  const t0 = 0.325 + 0.022 * delay;
  const t = clamp01((p - t0) / (0.47 - t0));
  const e = 1 - Math.pow(1 - t, 2.6);
  const dir = centre
    .clone()
    .multiplyScalar(0.9)
    .addScaledVector(toOther, -0.35)
    .add(new Vector3(rand[0] - 0.5, (rand[1] - 0.5) * 0.7, rand[2] - 0.5).multiplyScalar(0.9))
    .normalize();
  if (rand[3] > 0.86) dir.add(new Vector3(0, 0, 1.3)).normalize();
  const speed = 1.5 + 2.6 * rand[3] * rand[3] + (rand[3] > 0.86 ? 3.2 : 0);
  return planet
    .clone()
    .addScaledVector(centre, radius * 0.86)
    .addScaledVector(dir, e * speed);
}

/** Region ownership with a gentle domain warp. Mirrors `regionWarp` in glsl.ts. */
export function regionWarp(v: Vector3, out: Vector3) {
  const { x, y, z } = v;
  const w = 0.085;
  const u = 0.034;
  return out
    .set(
      x + w * Math.sin(5.1 * y + 1.3) + w * Math.sin(4.3 * z + 4.1) + u * Math.sin(17 * y + 11 * z),
      y + w * Math.sin(4.7 * z + 2.2) + w * Math.sin(5.7 * x + 0.4) + u * Math.sin(16 * z + 13 * x),
      z + w * Math.sin(5.3 * x + 5.2) + w * Math.sin(4.9 * y + 3.3) + u * Math.sin(18 * x + 12 * y),
    )
    .normalize();
}

const tmp = new Vector3();
/** Owning region and distance to the nearest seam for a direction in planet space. */
export function regionAt(dir: Vector3): { region: number; seam: number } {
  regionWarp(dir, tmp);
  let best = -2;
  let second = -2;
  let region = 0;
  REGION_DIRS.forEach((s, i) => {
    const d = tmp.dot(s);
    if (d > best) {
      second = best;
      best = d;
      region = i;
    } else if (d > second) second = d;
  });
  return { region, seam: best - second };
}
