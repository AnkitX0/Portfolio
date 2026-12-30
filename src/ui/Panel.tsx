import { useEffect, useRef, useState } from 'react';
import { regions, type RegionId } from '../content';
import { useStore } from '../store';
import { Dialog } from './Dialog';
import { closePanel, openPanel } from './navigation';
import { sectionFor } from './sections';

export function Panel() {
  const open = useStore((s) => s.open);
  // Keeps the last content on screen while the panel slides out.
  const [last, setLast] = useState<RegionId>('about');
  if (open && open !== last) setLast(open);
  const body = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const i = regions.findIndex((r) => r.id === last);
  const region = regions[i];
  const Content = sectionFor[region.id];
  const prev = regions[(i + regions.length - 1) % regions.length];
  const next = regions[(i + 1) % regions.length];

  useEffect(() => {
    if (!open) return;
    body.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <Dialog
      open={open !== null}
      onClose={closePanel}
      label={`${region.title}, ${region.place}`}
      className="panel"
      style={{ '--accent': region.accent } as React.CSSProperties}
    >
      <div className="panel-inner">
        <header>
          <div>
            <p className="place">{region.place}</p>
            <h2 ref={title} tabIndex={-1}>
              {region.title}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={closePanel}>
            <span className="visually-hidden">Close {region.title}</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4l12 12M16 4L4 16" />
            </svg>
          </button>
        </header>
        {/* Focusable so that sections without links can still be scrolled from the keyboard. */}
        <div
          className="panel-body"
          ref={body}
          role="region"
          aria-label={`${region.title} content`}
          tabIndex={0}
          data-lenis-prevent
          key={region.id}
        >
          <Content />
        </div>
        <footer>
          <button type="button" onClick={() => openPanel(prev.id)}>
            <span aria-hidden="true">←</span> {prev.title}
          </button>
          <button type="button" onClick={() => openPanel(next.id)}>
            {next.title} <span aria-hidden="true">→</span>
          </button>
        </footer>
      </div>
    </Dialog>
  );
}
