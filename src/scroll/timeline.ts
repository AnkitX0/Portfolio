import { regions } from '../content';

/** Scene ranges on the single progress value, exactly as listed in the brief. */
export const SCENES = [
  { id: 'cover', label: 'Cover', from: 0, to: 0.12 },
  { id: 'incursion', label: 'Incursion', from: 0.12, to: 0.3 },
  { id: 'impact', label: 'Impact', from: 0.3, to: 0.4 },
  { id: 'forging', label: 'Forging', from: 0.4, to: 0.58 },
  { id: 'explore', label: 'Explore', from: 0.58, to: 0.9 },
  { id: 'finale', label: 'Finale', from: 0.9, to: 1 },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export const EXPLORE = { from: 0.58, to: 0.9 };
const SLOT = (EXPLORE.to - EXPLORE.from) / regions.length;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (p: number, a: number, b: number) => {
  const t = range(p, a, b);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function sceneAt(p: number): SceneId {
  for (const s of SCENES) if (p < s.to) return s.id;
  return 'finale';
}

/** Region faced at this progress, or -1 outside the explore scene. */
export function regionIndexAt(p: number): number {
  if (p < EXPLORE.from || p >= EXPLORE.to) return -1;
  return Math.min(regions.length - 1, Math.floor((p - EXPLORE.from) / SLOT));
}

/** Progress at the middle of a region's slot, where it squarely faces the camera. */
export const regionProgress = (i: number) => EXPLORE.from + SLOT * (i + 0.5);

/**
 * Fractional region position: 0 at the first region, 5 at the last. It holds still around each
 * region and eases between them.
 */
export function regionTurn(p: number): number {
  const x = Math.min(regions.length - 1, Math.max(0, (p - EXPLORE.from) / SLOT - 0.5));
  const i = Math.floor(x);
  return i + smooth(x - i, 0.24, 0.76);
}

/** Frame-rate independent light smoothing. It always settles on exactly `target`. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  const next = target + (current - target) * Math.exp(-lambda * dt);
  return Math.abs(next - target) < 1e-5 ? target : next;
}

/** 0..1 visibility of a caption over [in, full, hold end, out]. */
export function scrubWindow(p: number, [a, b, c, d]: [number, number, number, number]) {
  return smooth(p, a, b) * (1 - smooth(p, c, d));
}
