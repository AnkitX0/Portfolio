import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import {
  clamp01,
  damp,
  lerp,
  regionProgress,
  regionIndexAt,
  sceneAt,
  smooth,
} from '../scroll/timeline';
import { live, useStore } from '../store';
import { divePose, makePose, orbitPose } from './camera/path';
import { frame, U } from './frame';
import {
  portraitness,
  ruinQuaternion,
  sunDirection,
  worldAxis,
  worldPositions,
} from './worlds/motion';

/**
 * Runs first every frame: turns progress, pointer and dive state into camera, light and shared
 * uniforms. Nothing here sets React state except when the scene or focused region changes.
 */
export function Director() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const v = useMemo(
    () => ({
      orbit: makePose(),
      dive: makePose(),
      target: new Vector3(),
      q: new Quaternion(),
      want: new Quaternion(),
      diving: false,
      px: 0,
      py: 0,
    }),
    [],
  );

  useEffect(() => {
    document.documentElement.dataset.portrait = String(
      portraitness(size.width / size.height) > 0.5,
    );
  }, [size]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    frame.dt = dt;
    if (!live.freeze) frame.time += dt;
    const p = live.override ?? live.progress;
    frame.p = p;
    const portrait = (frame.portrait = portraitness(size.width / size.height));

    // Shared uniforms.
    U.uP.value = p;
    U.uTime.value = frame.time;
    U.uDpr.value = gl.getPixelRatio();
    U.uHeight.value = size.height;
    sunDirection(p, U.uSun.value);
    worldPositions(p, portrait, U.uKernel.value, U.uEmber.value);
    worldAxis(portrait, U.uAxis.value);
    U.uDoom.value = smooth(p, 0.13, 0.3) * (1 - smooth(p, 0.4, 0.56));
    if (live.pointer.active) U.uPointer.value.set(live.pointer.x, live.pointer.y);
    else U.uPointer.value.set(9, 9);

    // Drag with inertia; it eases home when the visitor scrolls on.
    const spin = live.spin;
    if (!spin.dragging) {
      spin.yaw += spin.vyaw * dt;
      spin.pitch += spin.vpitch * dt;
      const drag = Math.exp(-2.2 * dt);
      spin.vyaw *= drag;
      spin.vpitch *= drag;
      const moving = Math.abs(live.target - live.progress);
      const home = Math.exp(-(moving > 1e-4 ? 5 : 0) * dt);
      spin.yaw *= home;
      spin.pitch *= home;
    }
    spin.pitch = Math.max(-1.1, Math.min(1.1, spin.pitch));
    ruinQuaternion(p, U.uRuinQ.value, spin.yaw, spin.pitch);

    // Dive.
    const dive = live.dive * live.dive * (3 - 2 * live.dive);
    if (dive > 0) {
      ruinQuaternion(regionProgress(live.diveIndex), v.want);
      if (v.diving) v.q.slerp(v.want, 1 - Math.exp(-3.5 * dt));
      else v.q.copy(v.want);
      U.uRuinQ.value.slerp(v.q, dive);
    }
    v.diving = dive > 0;
    U.uDive.value = dive;

    orbitPose(p, portrait, v.orbit);
    divePose(portrait, v.dive);
    const px = live.pointer.active && !live.freeze ? live.pointer.x : 0;
    const py = live.pointer.active && !live.freeze ? live.pointer.y : 0;
    v.px = lerp(v.px, px, 1 - Math.exp(-3 * dt));
    v.py = lerp(v.py, py, 1 - Math.exp(-3 * dt));
    const idle = live.freeze ? 0 : 1;
    const len = v.orbit.position.length() * 0.022;
    camera.position.copy(v.orbit.position);
    camera.position.x += v.px * len + Math.sin(frame.time * 0.11) * len * 0.35 * idle;
    camera.position.y += v.py * len * 0.7 + Math.sin(frame.time * 0.083 + 1) * len * 0.25 * idle;
    // Shake is a function of progress, so it rewinds too.
    const shake = smooth(p, 0.3, 0.335) * (1 - smooth(p, 0.35, 0.41)) * 0.07;
    camera.position.x += Math.sin(p * 1900) * shake;
    camera.position.y += Math.sin(p * 2370 + 1) * shake;
    camera.position.lerp(
      v.target.copy(v.dive.position).add({ x: v.px * 0.05, y: 0, z: v.py * 0.03 } as Vector3),
      dive,
    );
    v.target.lerpVectors(v.orbit.target, v.dive.target, dive);
    camera.lookAt(v.target);

    frame.shiftX = lerp(v.orbit.shiftX, v.dive.shiftX, dive);
    frame.shiftY = lerp(v.orbit.shiftY, v.dive.shiftY, dive);
    camera.setViewOffset(
      size.width,
      size.height,
      -frame.shiftX * size.width,
      frame.shiftY * size.height,
      size.width,
      size.height,
    );
    camera.updateMatrixWorld();

    // World names hang under their planets as real HTML.
    if (p < 0.11)
      for (const [id, at, r] of [
        ['label-kernel', U.uKernel.value, 1.2],
        ['label-ember', U.uEmber.value, 1.14],
      ] as const) {
        const el = document.getElementById(id);
        v.target.copy(at);
        v.target.y -= r;
        v.target.project(camera);
        if (el)
          el.style.transform = `translate(-50%, 0) translate(${((v.target.x + 1) / 2) * size.width}px, ${((1 - v.target.y) / 2) * size.height}px)`;
      }

    // Highlighted region. Fades take real time, so they finish at once when clocks are frozen.
    const fade = live.freeze ? 1e3 : dt;
    const st = useStore.getState();
    const scene = sceneAt(live.progress);
    const focus = regionIndexAt(live.progress);
    if (scene !== st.scene || focus !== st.focus)
      // Leaving the regions also drops any highlight left by a control that is now hidden.
      st.set(scene === 'explore' ? { scene, focus } : { scene, focus, hover: -1 });
    const show = st.open ? -1 : st.hover >= 0 ? st.hover : focus;
    const amount = show >= 0 ? 1 : 0;
    if (show >= 0) U.uFocus.value = show;
    U.uFocusAmt.value = damp(U.uFocusAmt.value, amount, 6, fade);
    U.uLift.value.forEach((l, i, all) => {
      all[i] = damp(l, clamp01(st.hover === i ? 1 : focus === i && !st.open ? 0.45 : 0), 7, fade);
    });
  }, -100);

  return null;
}
