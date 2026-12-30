import gsap from 'gsap';
import { click } from '../audio/bus';
import { regions, type RegionId } from '../content';
import { pauseScroll, resumeScroll, scrollToProgress } from '../scroll/controller';
import { EXPLORE, regionProgress } from '../scroll/timeline';
import { live, useStore } from '../store';

const isRegion = (h: string): h is RegionId => regions.some((r) => r.id === h);
export const regionFromHash = (): RegionId | null => {
  const h = decodeURIComponent(location.hash.slice(1));
  return isRegion(h) ? h : null;
};

/** Dips the picture to black, swaps the scene, and comes back. Text is never covered. */
function cut(swap: () => void) {
  const veil = document.querySelector<HTMLElement>('.veil');
  if (!veil) return swap();
  gsap.killTweensOf(veil);
  gsap
    .timeline()
    .to(veil, { opacity: 1, duration: 0.2, ease: 'power1.out' })
    .add(swap)
    .to(veil, { opacity: 0, duration: 0.6, ease: 'power1.inOut' }, '+=0.06');
}

/** Opens a region without touching browser history. */
function show(id: RegionId) {
  const index = regions.findIndex((r) => r.id === id);
  const wasOpen = useStore.getState().open !== null;
  pauseScroll();
  live.lastInput = performance.now();
  live.diveIndex = index;
  useStore.getState().set({ menu: false });
  useStore.getState().openRegion(id);
  gsap.killTweensOf(live, 'dive');
  if (wasOpen) {
    gsap.to(live, { dive: 1, duration: 0.8 });
    return;
  }
  if (live.progress < EXPLORE.from + 0.02) {
    // Ruinworld doesn't exist yet at this scroll point: cut to it, leave the page where it is.
    cut(() => {
      live.override = regionProgress(index);
      live.dive = 0.45;
      gsap.to(live, { dive: 1, duration: 1.3, ease: 'power2.out' });
    });
  } else gsap.to(live, { dive: 1, duration: 1.5, ease: 'power2.inOut' });
}

function hide() {
  if (!useStore.getState().open) return;
  useStore.getState().openRegion(null);
  resumeScroll();
  live.lastInput = performance.now();
  gsap.killTweensOf(live, 'dive');
  if (live.override !== null)
    cut(() => {
      live.override = null;
      live.dive = 0;
    });
  else gsap.to(live, { dive: 0, duration: 1.2, ease: 'power2.inOut' });
}

export function openPanel(id: RegionId) {
  const open = useStore.getState().open;
  if (open === id) return;
  click();
  const url = `${location.pathname}${location.search}#${id}`;
  if (open) history.replaceState(history.state, '', url);
  else history.pushState({ panel: true }, '', url);
  show(id);
}

export function closePanel() {
  if (!useStore.getState().open) return;
  click();
  if (history.state?.panel) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    hide();
  }
}

export function skipToPortfolio() {
  click();
  useStore.getState().set({ menu: false });
  cut(() => {
    scrollToProgress(regionProgress(0), true);
    // The skip button disappears here, so hand keyboard focus to the regions once they show.
    let tries = 0;
    const move = () => {
      const el = document.querySelector<HTMLElement>('.explore');
      if (el && getComputedStyle(el).visibility === 'visible') el.focus({ preventScroll: true });
      else if (tries++ < 60) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  });
}

export function backToCover() {
  click();
  cut(() => scrollToProgress(0, true));
}

/** Back/forward buttons and hand-edited hashes. Returns a cleanup. */
export function listenToHistory() {
  const sync = () => {
    const id = regionFromHash();
    if (id) {
      if (useStore.getState().open !== id) show(id);
    } else hide();
  };
  addEventListener('popstate', sync);
  addEventListener('hashchange', sync);
  const first = regionFromHash();
  if (first) {
    // Arriving on a deep link: start the page at that region, so closing lands somewhere useful.
    scrollToProgress(regionProgress(regions.findIndex((r) => r.id === first)), true);
    live.dive = 0.6;
    show(first);
  }
  return () => {
    removeEventListener('popstate', sync);
    removeEventListener('hashchange', sync);
  };
}
