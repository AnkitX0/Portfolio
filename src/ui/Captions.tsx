import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { captions, contact, regions, secret, site } from '../content';
import { regionProgress, scrubWindow } from '../scroll/timeline';
import { allVisited, live, useStore } from '../store';
import { openPanel } from './navigation';
import { scrollToProgress } from '../scroll/controller';

/** [fade in from, fully in, fully out begins, gone] on the progress line. */
const WINDOWS: Record<string, [number, number, number, number]> = {
  cover: [-1, -0.5, 0.045, 0.1],
  incursion: [0.13, 0.165, 0.25, 0.285],
  impact: [0.335, 0.348, 0.378, 0.4],
  forging: [0.44, 0.47, 0.54, 0.572],
  explore: [0.575, 0.592, 0.895, 0.912],
  finale: [0.935, 0.965, 2, 3],
};

/**
 * On-screen words for each scene. They are real HTML; opacity follows progress directly, so
 * scrolling back rewinds them with the planets.
 */
export function Captions() {
  const root = useRef<HTMLDivElement>(null);
  const focus = useStore((s) => s.focus);
  const ready = useStore((s) => s.ready);
  const visited = useStore((s) => s.visited);
  const found = allVisited(visited);
  // Outside the explore scene keep the nearest region mounted so nothing flashes while fading.
  const shown = focus >= 0 ? focus : live.progress > 0.75 ? regions.length - 1 : 0;

  useEffect(() => {
    const els = [...root.current!.querySelectorAll<HTMLElement>('[data-window]')].map((el) => ({
      el,
      w: WINDOWS[el.dataset.window!],
      last: -1,
    }));
    const tick = () => {
      // While a panel is open the words fade but stay in place, so focus can return to them.
      const { open } = useStore.getState();
      root.current?.toggleAttribute('data-hushed', open !== null);
      for (const e of els) {
        const v = scrubWindow(live.progress, e.w);
        if (
          Math.abs(v - e.last) < 0.002 &&
          !(v === 0 && e.last !== 0) &&
          !(v === 1 && e.last !== 1)
        )
          continue;
        e.last = v;
        e.el.style.opacity = v.toFixed(3);
        e.el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const region = regions[shown];
  return (
    <div className="captions" ref={root}>
      <section className="cover" data-window="cover" aria-labelledby="name">
        <p className="issue">{site.issue}</p>
        <h1 id="name" aria-label={site.name}>
          {site.name.split(' ').map((w) => (
            <span key={w} className="mask" aria-hidden="true">
              <span>{w}</span>
            </span>
          ))}
        </h1>
        <div className="cover-foot">
          <p className="role">{site.role}</p>
          <p className="cue" role="status">
            {ready ? 'Scroll to begin' : 'Preparing two worlds…'}
          </p>
        </div>
      </section>

      <p className="world-label" id="label-kernel" data-window="cover" aria-hidden="true">
        <strong>{captions.kernel.name}</strong>
        {captions.kernel.line}
      </p>
      <p className="world-label" id="label-ember" data-window="cover" aria-hidden="true">
        <strong>{captions.ember.name}</strong>
        {captions.ember.line}
      </p>

      <h2 className="line" data-window="incursion">
        {captions.incursion}
      </h2>
      <h2 className="line loud" data-window="impact">
        {captions.impact}
      </h2>
      <h2 className="line" data-window="forging">
        {captions.forging}
      </h2>

      <section
        className="explore"
        tabIndex={-1}
        data-window="explore"
        aria-label="Explore Ruinworld"
        style={{ '--accent': region.accent } as React.CSSProperties}
      >
        <div className="region-caption" key={region.id}>
          <h2>{region.place}</h2>
          <p className="region-title">{region.title}</p>
          <p className="region-line">{region.line}</p>
          <button type="button" className="button" onClick={() => openPanel(region.id)}>
            {region.action}
          </button>
        </div>
        <nav className="rail" aria-label="Regions of Ruinworld">
          {regions.map((r, i) => (
            <button
              type="button"
              key={r.id}
              aria-current={i === shown ? 'true' : undefined}
              data-visited={visited.includes(r.id) || undefined}
              style={{ '--accent': r.accent } as React.CSSProperties}
              onClick={() => openPanel(r.id)}
              onKeyUp={(e) => {
                // Tabbing onto a region turns the planet to match. Focus alone doesn't, because
                // closing a panel also restores focus here and must not move the page.
                if (e.key === 'Tab' && !useStore.getState().open)
                  scrollToProgress(regionProgress(i));
              }}
              onPointerEnter={(e) =>
                e.pointerType === 'mouse' && useStore.getState().set({ hover: i })
              }
              onPointerLeave={() => useStore.getState().set({ hover: -1 })}
            >
              {r.title}
              {visited.includes(r.id) && <span className="visually-hidden"> (visited)</span>}
            </button>
          ))}
        </nav>
      </section>

      <section className="finale" data-window="finale" aria-labelledby="finale-title">
        <h2 id="finale-title">{captions.finale}</h2>
        <p>{contact.clientLine}</p>
        <a className="email" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
        <ul>
          {contact.links.map((l) => (
            <li key={l.label}>
              <a href={l.url} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </li>
          ))}
          <li>
            <button type="button" className="text-button" onClick={() => openPanel('contact')}>
              Resume and contact
            </button>
          </li>
        </ul>
        {found && (
          <p className="secret" role="status">
            <strong>{secret.title}</strong> {secret.message}
          </p>
        )}
      </section>
    </div>
  );
}
