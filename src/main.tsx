import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { hasWebGL2, startView } from './startView';
import { useStore } from './store';

useStore.getState().set(
  startView({
    param: new URLSearchParams(location.search).get('view'),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    webgl: hasWebGL2(),
  }),
);

const root = document.getElementById('root')!;
const wasAt = location.hash;
createRoot(root).render(<App />);

// The browser looked for the anchor before React drew the plain page. Web fonts and images then
// change the layout, so hold the anchor until it settles or the visitor takes over.
if (useStore.getState().view === 'plain' && wasAt) {
  const jump = () => document.getElementById(wasAt.slice(1))?.scrollIntoView();
  const watch = new ResizeObserver(jump);
  watch.observe(root);
  const release = () => watch.disconnect();
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const)
    addEventListener(type, release, { once: true, passive: true });
  setTimeout(release, 4000);
}
