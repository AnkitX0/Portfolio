import { regions, site } from '../content';
import type { PlainReason } from '../store';
import { ResumeAction, sectionFor } from '../ui/sections';

const NOTICE: Record<Exclude<PlainReason, 'chosen'>, string> = {
  'reduced-motion':
    'Your device asks for less motion, so this is the still version. Nothing is missing.',
  'no-webgl': 'This browser can’t draw the 3D version, so here is the full portfolio as a page.',
  'context-lost': 'The 3D view stopped responding, so here is the full portfolio as a page.',
};

/** The complete portfolio as an ordinary page. Also prerendered into index.html. */
export function PlainPortfolio({
  reason,
  onOpen3d,
}: {
  reason?: PlainReason | null;
  onOpen3d?: () => void;
}) {
  return (
    <div className="plain">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="plain-header">
        <a className="wordmark" href="#top">
          {site.name}
        </a>
        <nav aria-label="Sections">
          {regions.map((r) => (
            <a key={r.id} href={`#${r.id}`}>
              {r.title}
            </a>
          ))}
        </nav>
      </header>
      {reason && reason !== 'chosen' && (
        <p className="notice" role="status">
          {NOTICE[reason]}
        </p>
      )}
      <main id="main" tabIndex={-1}>
        <section className="plain-hero" id="top" aria-labelledby="plain-name">
          <h1 id="plain-name">{site.name}</h1>
          <p className="role">{site.role}</p>
          <p className="target">{site.target}</p>
          <div className="row">
            <a className="button" href="#projects">
              See projects
            </a>
            <ResumeAction className="button quiet" />
            {onOpen3d && reason !== 'no-webgl' && (
              <button type="button" className="button quiet" onClick={onOpen3d}>
                Open the 3D version
              </button>
            )}
          </div>
        </section>
        {regions.map((r) => {
          const Content = sectionFor[r.id];
          return (
            <section
              key={r.id}
              id={r.id}
              className="plain-section"
              aria-labelledby={`${r.id}-title`}
              style={{ '--accent': r.accent } as React.CSSProperties}
            >
              <h2 id={`${r.id}-title`}>{r.title}</h2>
              <div className="plain-body">
                <Content />
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
