import { Quaternion, Vector2, Vector3, type CubeTexture, type Data3DTexture } from 'three';
import type { Tier } from './quality';
import type { Fractured } from './worlds/fracture';

/** Uniform objects shared by reference across every material, updated once per frame. */
export const U = {
  uP: { value: 0 },
  uTime: { value: 0 },
  uSun: { value: new Vector3(1, 0, 0) },
  uKernel: { value: new Vector3() },
  uEmber: { value: new Vector3() },
  uAxis: { value: new Vector3(1, 0, 0) },
  uRuinQ: { value: new Quaternion() },
  uPointer: { value: new Vector2(9, 9) },
  uDoom: { value: 0 },
  uDpr: { value: 1 },
  uHeight: { value: 900 },
  uFocus: { value: -1 },
  uFocusAmt: { value: 0 },
  uDive: { value: 0 },
  uLift: { value: [0, 0, 0, 0, 0, 0] },
  uNoise: { value: null as Data3DTexture | null },
  uCloud: { value: null as CubeTexture | null },
};

/** Derived state other components read in the same frame. */
export const frame = {
  p: 0,
  dt: 0,
  time: 0,
  portrait: 0,
  /** Horizontal shift of the picture, as a fraction of the viewport. */
  shiftX: 0,
  shiftY: 0,
};

export interface Baked {
  tier: Tier;
  kernel: [CubeTexture, CubeTexture];
  ember: [CubeTexture, CubeTexture];
  ruin: [CubeTexture, CubeTexture];
  cloud: CubeTexture;
  sky: CubeTexture;
  shards: { kernel: Fractured; ember: Fractured; ruin: Fractured };
}
