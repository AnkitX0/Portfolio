import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { boom } from '../audio/bus';
import { live } from '../store';
import { damp } from './timeline';

let lenis: Lenis | null = null;
let trigger: ScrollTrigger | null = null;

/** Links native page scroll to `live.target`. The page always scrolls; nothing is pinned. */
export function startScroll(track: HTMLElement): () => void {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const previous = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  live.target = live.progress = 0;

  lenis = new Lenis({ lerp: 0.14, wheelMultiplier: 0.9, autoRaf: false });
  trigger = ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (s) => (live.target = s.progress),
    onRefresh: (s) => (live.target = s.progress),
  });
  lenis.on('scroll', ScrollTrigger.update);

  let last = 0;
  const tick = (time: number) => {
    lenis?.raf(time * 1000);
    // The smoothing is stable for any step, so slow devices catch up instead of lagging behind.
    const dt = Math.min(0.25, last ? time - last : 0.016);
    last = time;
    const before = live.progress;
    live.progress = damp(before, live.target, 10, dt);
    if (live.override === null && (before - 0.338) * (live.progress - 0.338) < 0) boom();
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  const input = () => (live.lastInput = performance.now());
  const inputs = ['wheel', 'keydown', 'touchstart'] as const;
  inputs.forEach((n) => addEventListener(n, input, { passive: true }));

  return () => {
    gsap.ticker.remove(tick);
    inputs.forEach((n) => removeEventListener(n, input));
    trigger?.kill();
    trigger = null;
    lenis?.destroy();
    lenis = null;
    history.scrollRestoration = previous;
  };
}

/** Moves the page to a progress value. `cut` arrives at once, without playing what is between. */
export function scrollToProgress(p: number, cut = false) {
  if (!trigger || !lenis) return;
  const y = trigger.start + (trigger.end - trigger.start) * p;
  live.lastInput = performance.now();
  if (cut) {
    lenis.scrollTo(y, { immediate: true, force: true });
    ScrollTrigger.update();
    live.target = live.progress = p;
  } else lenis.scrollTo(y, { duration: 1.1 });
}

export const pauseScroll = () => lenis?.stop();
export const resumeScroll = () => lenis?.start();
