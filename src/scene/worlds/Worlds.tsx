import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Quaternion, SphereGeometry, Vector3, type ShaderMaterial } from 'three';
import { range, smooth } from '../../scroll/timeline';
import { frame, U, type Baked } from '../frame';
import { Stage } from '../Stage';
import { assignOrigins } from './fracture';
import { atmosphereMaterial, cloudMaterial, surfaceMaterial } from './materials';
import {
  burst,
  emberSpin,
  kernelSpin,
  R_EMBER,
  R_KERNEL,
  R_RUIN,
  ruinQuaternion,
  worldPositions,
} from './motion';

const Y = new Vector3(0, 1, 0);

/** Geometry, materials and per-frame uniforms for Kernel, Ember and Ruinworld. */
function build(baked: Baked) {
  const { tier } = baked;
  const { kernel, ember, ruin } = baked.shards;

  // Ruinworld is assembled from where the wreckage of the two planets really ends up.
  const handoff = 0.44;
  const k = new Vector3();
  const e = new Vector3();
  worldPositions(handoff, 0, k, e);
  const toEmber = e.clone().sub(k).normalize();
  const toKernel = toEmber.clone().negate();
  const qk = new Quaternion().setFromAxisAngle(Y, kernelSpin(handoff));
  const qe = new Quaternion().setFromAxisAngle(Y, emberSpin(handoff));
  const wreckage = [
    ...kernel.shards.map((s) =>
      burst(s.centre.clone().applyQuaternion(qk), s.rand, toEmber, k, R_KERNEL, handoff),
    ),
    ...ember.shards.map((s) =>
      burst(s.centre.clone().applyQuaternion(qe), s.rand, toKernel, e, R_EMBER, handoff),
    ),
  ];
  assignOrigins(ruin, wreckage, ruinQuaternion(handoff, new Quaternion()));

  const spinK = { value: new Quaternion() };
  const spinE = { value: new Quaternion() };
  const zero = { value: new Vector3() };
  const shell = new SphereGeometry(1, 96, 64);

  const mats = {
    kernel: surfaceMaterial({
      maps: baked.kernel,
      radius: R_KERNEL,
      glow: [2.9, 2.15, 1.25],
      air: '#4f9cff',
      cloud: [1, 0, 0, 0],
      cloudSpeed: 0.006,
      closeDetail: false,
      extra: {
        uSpin: spinK,
        uPos: U.uKernel,
        uOther: U.uEmber,
        uOtherRadius: { value: R_EMBER },
      },
    }),
    ember: surfaceMaterial({
      maps: baked.ember,
      radius: R_EMBER,
      glow: [4.2, 1.05, 0.16],
      air: '#ff8f4d',
      cloud: [0, 1, 0, 0],
      cloudSpeed: 0.009,
      closeDetail: false,
      extra: {
        uSpin: spinE,
        uPos: U.uEmber,
        uOther: U.uKernel,
        uOtherRadius: { value: R_KERNEL },
      },
    }),
    ruin: surfaceMaterial({
      maps: baked.ruin,
      radius: R_RUIN,
      glow: [1, 1, 1],
      air: '#86b4e8',
      cloud: [0, 0, 1, 0],
      cloudSpeed: 0.007,
      ruin: true,
      closeDetail: tier.closeDetail,
    }),
  };
  const clouds = {
    kernel: cloudMaterial({
      radius: R_KERNEL,
      mask: [1, 0, 0, 0],
      tint: '#f3f6fb',
      speed: 0.006,
      dark: 0.5,
      extra: { uPos: U.uKernel, uSpin: spinK },
    }),
    ember: cloudMaterial({
      radius: R_EMBER,
      mask: [0, 1, 0, 0],
      tint: '#d8a184',
      speed: 0.009,
      dark: 0.32,
      extra: { uPos: U.uEmber, uSpin: spinE },
    }),
    ruin: cloudMaterial({
      radius: R_RUIN * 1.012,
      mask: [0, 0, 1, 0],
      tint: '#e6e4e2',
      speed: 0.007,
      dark: 0.45,
      extra: { uPos: zero, uSpin: U.uRuinQ },
    }),
  };
  const air = {
    kernel: atmosphereMaterial({
      radius: R_KERNEL,
      colour: '#3f8cff',
      thickness: 0.17,
      extra: { uPos: U.uKernel },
    }),
    ember: atmosphereMaterial({
      radius: R_EMBER,
      colour: '#ff7d3a',
      thickness: 0.17,
      extra: { uPos: U.uEmber },
    }),
    ruin: atmosphereMaterial({
      radius: R_RUIN,
      colour: '#5486cf',
      thickness: 0.105,
      extra: { uPos: zero },
    }),
  };
  return { kernel, ember, ruin, spinK, spinE, shell, mats, clouds, air };
}

export function Worlds({ baked }: { baked: Baked }) {
  const w = useMemo(() => build(baked), [baked]);

  useEffect(
    () => () => {
      [w.kernel, w.ember, w.ruin].forEach((f) => f.geometry.dispose());
      w.shell.dispose();
      [w.mats, w.clouds, w.air].forEach((set) =>
        Object.values(set as Record<string, ShaderMaterial>).forEach((m) => m.dispose()),
      );
    },
    [w],
  );

  useFrame(() => {
    const p = frame.p;
    w.spinK.value.setFromAxisAngle(Y, kernelSpin(p));
    w.spinE.value.setFromAxisAngle(Y, emberSpin(p));
    // Clouds and air are torn away before the crust opens, and return once Ruinworld seals.
    const torn = 1 - smooth(p, 0.285, 0.33);
    const born = smooth(p, 0.535, 0.605);
    for (const id of ['kernel', 'ember'] as const) {
      w.mats[id].uniforms.uCloudAmt.value = torn;
      w.clouds[id].uniforms.uAmt.value = torn;
      w.air[id].uniforms.uAmt.value = torn;
      w.air[id].uniforms.uRage.value = range(p, 0.19, 0.31) * 0.75;
    }
    w.mats.ruin.uniforms.uCloudAmt.value = born;
    w.clouds.ruin.uniforms.uAmt.value = born * (1 - 0.72 * U.uDive.value);
    // Seen from low altitude the air shell is very deep; thin it so the ground keeps its colour.
    w.air.ruin.uniforms.uAmt.value =
      born * (1 - (baked.tier.post ? 0.25 : 0.62) * U.uDive.value) * (baked.tier.post ? 1 : 0.8);
    w.air.ruin.uniforms.uRage.value = 1 - smooth(p, 0.545, 0.592);
    const cracked = p > 0.285;
    w.kernel.geometry.setDrawRange(0, cracked ? Infinity : w.kernel.crustCount);
    w.ember.geometry.setDrawRange(0, cracked ? Infinity : w.ember.crustCount);
    w.ruin.geometry.setDrawRange(0, p < 0.6 ? Infinity : w.ruin.crustCount);
  });

  return (
    <>
      <Stage from={-1} to={0.5}>
        <mesh geometry={w.kernel.geometry} material={w.mats.kernel} frustumCulled={false} />
        <mesh geometry={w.ember.geometry} material={w.mats.ember} frustumCulled={false} />
      </Stage>
      <Stage from={-1} to={0.332}>
        <mesh geometry={w.shell} material={w.clouds.kernel} frustumCulled={false} renderOrder={2} />
        <mesh geometry={w.shell} material={w.clouds.ember} frustumCulled={false} renderOrder={2} />
        <mesh geometry={w.shell} material={w.air.kernel} frustumCulled={false} renderOrder={3} />
        <mesh geometry={w.shell} material={w.air.ember} frustumCulled={false} renderOrder={3} />
      </Stage>
      <Stage from={0.41} to={2}>
        <mesh geometry={w.ruin.geometry} material={w.mats.ruin} frustumCulled={false} />
      </Stage>
      <Stage from={0.53} to={2}>
        <mesh geometry={w.shell} material={w.clouds.ruin} frustumCulled={false} renderOrder={2} />
        <mesh geometry={w.shell} material={w.air.ruin} frustumCulled={false} renderOrder={3} />
      </Stage>
    </>
  );
}
