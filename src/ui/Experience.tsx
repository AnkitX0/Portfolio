import gsap from 'gsap';
import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { contact, regions, resume, site } from '../content';
import { startScroll } from '../scroll/controller';
import { live, useStore } from '../store';
import { Captions } from './Captions';
import { Menu, openMenu, toggleSound } from './Menu';
import { backToCover, listenToHistory, openPanel, skipToPortfolio } from './navigation';
import { Panel } from './Panel';

const Scene = lazy(() => import('../scene/Scene'));

/** If the 3D chunk fails to load or the scene throws, the visitor still gets the portfolio. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    useStore.getState().set({ view: 'plain', plainReason: 'context-lost', open: null });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function HoverLabel() {
  const hover = useStore((s) => s.hover);
  const open = useStore((s) => s.open);
  const ref = useRef<HTMLParagraphElement>(null);
  const on = hover >= 0 && !open;
  useEffect(() => {
    if (!on) return;
    const move = () => {
      const x = ((live.pointer.x + 1) / 2) * innerWidth;
      const y = ((1 - live.pointer.y) / 2) * innerHeight;
      if (ref.current) ref.current.style.transform = `translate(${x + 18}px, ${y + 14}px)`;
    };
    gsap.ticker.add(move);
    return () => gsap.ticker.remove(move);
  }, [on]);
  const r = regions[Math.max(0, hover)];
  return (
    <p
      ref={ref}
      className="hover-label"
      data-on={on || undefined}
      aria-hidden="true"
      style={{ '--accent': r.accent } as React.CSSProperties}
    >
      <strong>{r.title}</strong> {r.place}
    </p>
  );
}

function ProgressLine() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tick = () => {
      if (ref.current) ref.current.style.transform = `scaleX(${live.progress})`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  return (
    <div className="progress-line" aria-hidden="true">
      <div ref={ref} />
    </div>
  );
}

function Header() {
  const sound = useStore((s) => s.sound);
  return (
    <header className="hud-header">
      <button type="button" className="wordmark" onClick={backToCover}>
        {site.name}
        <span className="visually-hidden">, back to the cover</span>
      </button>
      <div className="hud-actions">
        <button type="button" className="text-button" onClick={() => openPanel('projects')}>
          Projects
        </button>
        {resume.file ? (
          <a className="text-button" href={import.meta.env.BASE_URL + resume.file} download>
            Resume
          </a>
        ) : (
          <button
            type="button"
            className="text-button wide-only"
            onClick={() => openPanel('contact')}
          >
            Resume
          </button>
        )}
        <a
          className="text-button wide-only"
          href={contact.links[0].url}
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
        <button
          type="button"
          className="text-button wide-only"
          aria-pressed={sound}
          onClick={toggleSound}
        >
          Sound {sound ? 'on' : 'off'}
        </button>
        <button type="button" className="text-button menu-button" onClick={openMenu}>
          Menu
        </button>
      </div>
    </header>
  );
}

function SkipButton() {
  const scene = useStore((s) => s.scene);
  const past = scene === 'explore' || scene === 'finale';
  return (
    <button type="button" className="button skip" hidden={past} onClick={skipToPortfolio}>
      Skip to portfolio
    </button>
  );
}

export function Experience() {
  const track = useRef<HTMLDivElement>(null);
  const ready = useStore((s) => s.ready);
  const open = useStore((s) => s.open);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    live.freeze = params.has('freeze');
    live.lastInput = performance.now();
    const stop = startScroll(track.current!);
    const unlisten = listenToHistory();
    return () => {
      unlisten();
      stop();
      gsap.killTweensOf(live);
      live.dive = 0;
      live.override = null;
      useStore.getState().set({ ready: false, open: null, menu: false, hover: -1 });
    };
  }, []);

  return (
    <div className="experience" data-ready={ready || undefined} data-open={open ?? undefined}>
      <div className="stage">
        <SceneBoundary>
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </SceneBoundary>
        <div className="veil" />
      </div>
      <div className="hud">
        <Header />
        <main>
          <Captions />
        </main>
        <SkipButton />
        <ProgressLine />
      </div>
      <HoverLabel />
      <Panel />
      <Menu />
      <div className="track" ref={track} aria-hidden="true" />
    </div>
  );
}
