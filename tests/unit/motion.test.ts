import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { regionProgress } from '../../src/scroll/timeline';
import { fracture } from '../../src/scene/worlds/fracture';
import {
  burst,
  R_EMBER,
  R_KERNEL,
  REGION_DIRS,
  regionAt,
  ruinQuaternion,
  worldPositions,
} from '../../src/scene/worlds/motion';
import { makePose, orbitPose } from '../../src/scene/camera/path';
import { pickTier } from '../../src/scene/quality';

const shard = fracture(12, 6, 5).shards[3];

const state = (p: number, portrait: number) => {
  const k = new Vector3();
  const e = new Vector3();
  worldPositions(p, portrait, k, e);
  const cam = orbitPose(p, portrait, makePose());
  const q = ruinQuaternion(p, new Quaternion());
  const b = burst(shard.centre, shard.rand, e.clone().sub(k).normalize(), k, R_KERNEL, p);
  return [...k, ...e, ...cam.position, cam.shiftX, cam.shiftY, ...q, ...b];
};

describe('collision motion', () => {
  it('is exactly the same scrubbing forwards and backwards', () => {
    const ps = Array.from({ length: 21 }, (_, i) => i / 20);
    const forward = ps.map((p) => state(p, 0));
    const backward = [...ps]
      .reverse()
      .map((p) => state(p, 0))
      .reverse();
    expect(backward).toEqual(forward);
  });

  it.each([0, 1])('never jumps between neighbouring scroll positions (portrait %i)', (portrait) => {
    let prev = state(0, portrait);
    let largest = 0;
    for (let i = 1; i <= 2000; i++) {
      const next = state(i / 2000, portrait);
      next.forEach((v, j) => (largest = Math.max(largest, Math.abs(v - prev[j]))));
      prev = next;
    }
    expect(largest).toBeLessThan(0.12);
  });

  it('makes first contact as the impact scene begins', () => {
    const gap = (p: number) => {
      const k = new Vector3();
      const e = new Vector3();
      worldPositions(p, 0, k, e);
      return k.distanceTo(e) - R_KERNEL - R_EMBER;
    };
    expect(gap(0.28)).toBeGreaterThan(0);
    expect(gap(0.31)).toBeLessThan(0);
  });

  it('faces each region to the camera in its slot', () => {
    REGION_DIRS.forEach((d, i) => {
      const v = d.clone().applyQuaternion(ruinQuaternion(regionProgress(i), new Quaternion()));
      expect(v.z).toBeGreaterThan(0.999);
      expect(regionAt(d).region).toBe(i);
    });
  });
});

describe('fracture', () => {
  const f = fracture(60, 20, 11);
  it('splits the sphere into the requested number of shards, all used', () => {
    expect(f.shards).toHaveLength(60);
    expect(new Set(f.shardOf).size).toBe(60);
  });
  it('is identical on every load', () => {
    const g = fracture(60, 20, 11);
    expect(g.geometry.getAttribute('position').array).toEqual(
      f.geometry.getAttribute('position').array,
    );
  });
  it('keeps the crust on the unit sphere, so the intact planet is round', () => {
    const p = f.geometry.getAttribute('position');
    const k = f.geometry.getAttribute('aKind');
    for (let i = 0; i < p.count; i++)
      if (k.getX(i) === 0) expect(Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).toBeCloseTo(1, 4);
  });
});

describe('quality tier', () => {
  const base = { cores: 8, memory: 8, coarsePointer: false, smallScreen: false };
  it('picks a level from the hardware', () => {
    expect(pickTier({ ...base, gpu: 'NVIDIA GeForce RTX 4060' })).toBe('high');
    expect(pickTier({ ...base, gpu: 'Intel(R) Iris(R) Xe Graphics' })).toBe('medium');
    expect(pickTier({ ...base, gpu: 'Google SwiftShader' })).toBe('low');
    expect(pickTier({ ...base, gpu: 'Mali-G57', coarsePointer: true })).toBe('low');
    expect(pickTier({ ...base, gpu: 'NVIDIA', cores: 4 })).toBe('low');
  });
});
