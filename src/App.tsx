import { PlainPortfolio } from './fallback/PlainPortfolio';
import { useStore } from './store';
import { Experience } from './ui/Experience';

export function App() {
  const view = useStore((s) => s.view);
  const reason = useStore((s) => s.plainReason);
  if (view === '3d') return <Experience />;
  return (
    <PlainPortfolio
      reason={reason}
      onOpen3d={() => {
        scrollTo(0, 0);
        useStore.getState().set({ view: '3d', plainReason: null });
      }}
    />
  );
}
