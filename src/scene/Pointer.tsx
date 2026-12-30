import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import { regions } from '../content';
import { click } from '../audio/bus';
import { live, useStore } from '../store';
import { openPanel } from '../ui/navigation';
import { frame, U } from './frame';
import { regionAt, R_RUIN } from './worlds/motion';

/** Small characters register a bounding sphere here instead of using mesh raycasts. */
export const targets = {
  glitch: { position: new Vector3(), radius: 0, poke: 0 },
  astronaut: { position: new Vector3(), radius: 0, poke: 0 },
};

/** Mouse and touch on the canvas: hover, drag to spin, click to dive. */
export function Pointer() {
  const el = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);
  const t = useMemo(
    () => ({
      ray: new Raycaster(),
      ndc: new Vector2(),
      hit: new Vector3(),
      q: new Quaternion(),
      over: false,
      dirty: false,
    }),
    [],
  );

  useEffect(() => {
    let down: { x: number; y: number; moved: boolean; id: number; time: number } | null = null;

    let dragged = false;

    const toNdc = (e: PointerEvent) => {
      live.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      live.pointer.y = 1 - (e.clientY / innerHeight) * 2;
      live.pointer.active = e.pointerType === 'mouse';
      live.lastInput = performance.now();
      t.over = e.target === el;
      t.dirty = true;
    };

    const pick = (x: number, y: number) => {
      t.ray.setFromCamera(t.ndc.set(x, y), camera);
      for (const id of ['glitch', 'astronaut'] as const) {
        const c = targets[id];
        if (c.radius > 0 && t.ray.ray.distanceToPoint(c.position) < c.radius) return id;
      }
      if (frame.p < 0.58 || useStore.getState().open) return -1;
      const { origin, direction } = t.ray.ray;
      const b = origin.dot(direction);
      const disc = b * b - (origin.lengthSq() - R_RUIN * R_RUIN);
      if (disc < 0) return -1;
      t.hit
        .copy(direction)
        .multiplyScalar(-b - Math.sqrt(disc))
        .add(origin)
        .normalize();
      t.hit.applyQuaternion(t.q.copy(U.uRuinQ.value).invert());
      return regionAt(t.hit).region;
    };

    const hover = () => {
      const st = useStore.getState();
      const hit = t.over && !(down && down.moved) ? pick(live.pointer.x, live.pointer.y) : -1;
      if (hit === 'astronaut') targets.astronaut.poke = performance.now();
      const region = typeof hit === 'number' ? hit : -1;
      if (st.hover !== region) st.set({ hover: region });
      el.style.cursor = hit !== -1 ? 'pointer' : down?.moved ? 'grabbing' : '';
    };

    const onMove = (e: PointerEvent) => {
      const dx = down ? e.clientX - down.x : 0;
      const dy = down ? e.clientY - down.y : 0;
      toNdc(e);
      if (down && e.pointerId === down.id) {
        if (!down.moved && Math.hypot(dx, dy) > 7) down.moved = true;
        if (down.moved && frame.p >= 0.56 && !useStore.getState().open) {
          const now = performance.now();
          const dt = Math.max(0.008, (now - down.time) / 1000);
          const yaw = (dx / innerHeight) * 3.4;
          const pitch = e.pointerType === 'mouse' ? (-dy / innerHeight) * 2.4 : 0;
          live.spin.dragging = true;
          live.spin.yaw += yaw;
          live.spin.pitch += pitch;
          live.spin.vyaw = live.spin.vyaw * 0.6 + (yaw / dt) * 0.4;
          live.spin.vpitch = live.spin.vpitch * 0.6 + (pitch / dt) * 0.4;
          down.x = e.clientX;
          down.y = e.clientY;
          down.time = now;
        }
      }
      if (e.pointerType === 'mouse') hover();
    };
    const onDown = (e: PointerEvent) => {
      if (e.target !== el || e.button !== 0) return;
      toNdc(e);
      down = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, time: performance.now() };
      live.spin.vyaw = 0;
      live.spin.vpitch = 0;
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      dragged = down.moved || e.type !== 'pointerup';
      if (down.moved && performance.now() - down.time > 90) {
        live.spin.vyaw = 0;
        live.spin.vpitch = 0;
      }
      down = null;
      live.spin.dragging = false;
    };
    // Acts on click, not pointerup: on touch screens the browser's click arrives afterwards and
    // would land on the panel's backdrop and close it again.
    const onClick = () => {
      if (dragged) return;
      const hit = pick(live.pointer.x, live.pointer.y);
      if (hit === -1) return;
      click();
      if (typeof hit === 'number') openPanel(regions[hit].id);
      else targets[hit].poke = performance.now();
    };
    const onLeave = () => {
      live.pointer.active = false;
      t.over = false;
      if (useStore.getState().hover >= 0) useStore.getState().set({ hover: -1 });
    };

    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onDown, { passive: true });
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    el.addEventListener('click', onClick);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      el.removeEventListener('click', onClick);
      document.removeEventListener('pointerleave', onLeave);
      live.spin.dragging = false;
      el.style.cursor = '';
    };
  }, [el, camera, t]);

  // Leaving the planet behind clears any stale highlight.
  useFrame(() => {
    if (frame.p < 0.58 && useStore.getState().hover >= 0) useStore.getState().set({ hover: -1 });
  });
  return null;
}
