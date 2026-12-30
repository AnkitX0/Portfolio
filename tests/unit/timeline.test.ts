import { describe, expect, it } from 'vitest';
import { regions } from '../../src/content';
import {
  damp,
  regionIndexAt,
  regionProgress,
  regionTurn,
  sceneAt,
  SCENES,
  scrubWindow,
} from '../../src/scroll/timeline';

const steps = Array.from({ length: 1001 }, (_, i) => i / 1000);

describe('timeline', () => {
  it('covers 0..1 without gaps, in the ranges the brief lists', () => {
    expect(SCENES[0].from).toBe(0);
    expect(SCENES.at(-1)!.to).toBe(1);
    SCENES.slice(1).forEach((s, i) => expect(s.from).toBe(SCENES[i].to));
    expect(SCENES.map((s) => s.to)).toEqual([0.12, 0.3, 0.4, 0.58, 0.9, 1]);
    expect(sceneAt(0)).toBe('cover');
    expect(sceneAt(1)).toBe('finale');
  });

  it('gives every region its own slot and faces it at the middle', () => {
    regions.forEach((_, i) => {
      expect(regionIndexAt(regionProgress(i))).toBe(i);
      expect(regionTurn(regionProgress(i))).toBeCloseTo(i, 6);
    });
    expect(regionIndexAt(0.5)).toBe(-1);
    expect(regionIndexAt(0.95)).toBe(-1);
  });

  it('turns the planet forward only, without jumps', () => {
    for (let i = 1; i < steps.length; i++) {
      const d = regionTurn(steps[i]) - regionTurn(steps[i - 1]);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(0.08);
    }
  });

  it('smoothing settles on exactly the scroll position from both directions', () => {
    for (const from of [0, 1]) {
      let p = from;
      for (let i = 0; i < 400; i++) p = damp(p, 0.437, 10, 1 / 60);
      expect(p).toBe(0.437);
    }
  });

  it('caption windows open and close fully', () => {
    const w: [number, number, number, number] = [0.1, 0.2, 0.3, 0.4];
    expect(scrubWindow(0.05, w)).toBe(0);
    expect(scrubWindow(0.25, w)).toBe(1);
    expect(scrubWindow(0.45, w)).toBe(0);
  });
});
