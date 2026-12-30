import { contact, regions, resume } from '../content';
import { setSound } from '../audio/bus';
import { pauseScroll, resumeScroll } from '../scroll/controller';
import { useStore } from '../store';
import { Dialog } from './Dialog';
import { openPanel, skipToPortfolio } from './navigation';
import { ResumeAction } from './sections';

export function toggleSound() {
  const next = !useStore.getState().sound;
  useStore.getState().set({ sound: next });
  void setSound(next);
}

export function Menu() {
  const open = useStore((s) => s.menu);
  const sound = useStore((s) => s.sound);
  const visited = useStore((s) => s.visited);
  const set = useStore((s) => s.set);
  const close = () => {
    set({ menu: false });
    if (!useStore.getState().open) resumeScroll();
  };
  return (
    <Dialog open={open} onClose={close} label="Menu" className="menu">
      <div className="menu-inner" data-lenis-prevent>
        <button type="button" className="icon-button" onClick={close}>
          <span className="visually-hidden">Close menu</span>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
        <nav aria-label="All sections">
          <ul>
            {regions.map((r) => (
              <li key={r.id} style={{ '--accent': r.accent } as React.CSSProperties}>
                <button type="button" onClick={() => openPanel(r.id)}>
                  <strong>{r.title}</strong>
                  <span>
                    {r.place}
                    {visited.includes(r.id) && ' · visited'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="menu-more">
          <button
            type="button"
            className="text-button"
            onClick={() => {
              resumeScroll();
              skipToPortfolio();
            }}
          >
            Skip to portfolio
          </button>
          <ResumeAction className="text-button" />
          {!resume.file && <p className="hint">{resume.missingNote}</p>}
          <a className="text-button" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
          <button type="button" className="text-button" aria-pressed={sound} onClick={toggleSound}>
            Sound: {sound ? 'on' : 'off'}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => set({ menu: false, view: 'plain', plainReason: 'chosen' })}
          >
            Read as a plain page
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function openMenu() {
  pauseScroll();
  useStore.getState().set({ menu: true });
}
