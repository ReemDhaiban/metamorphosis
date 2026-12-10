import { Bird, PenLine, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { refreshDevice, useDeviceStatus } from './lib/ai/device';
import { warmUpDevice } from './lib/ai/engine';
import { firebaseConfigured, getServices } from './lib/ai/firebase';
import { useBackLayer } from './lib/back';
import { addButterfly, useAppState, type ButterflyRecord } from './lib/store';
import type { WingDNA } from './lib/wings';
import { Butterfly } from './components/Butterfly';
import { ButterflySheet } from './components/ButterflySheet';
import { Flow } from './components/Flow';
import { Garden } from './components/Garden';
import { Hatch } from './components/Hatch';
import { Migration } from './components/Migration';
import { Onboarding } from './components/Onboarding';
import { SafetyScreen } from './components/SafetyScreen';
import { Settings } from './components/Settings';
import { ModelStatus } from './components/Status';

type View = 'garden' | 'flow' | 'safety';

/** The brand butterfly from the garden identity. */
const BRAND: WingDNA = { primary: '#4FC3F7', secondary: '#4FC3F7', pattern: 'veins', shape: 0, size: 1, seed: 8 };

export function App() {
  const { butterflies, onboarded } = useAppState();
  const [view, setView] = useState<View>('garden');
  const [opened, setOpened] = useState<ButterflyRecord | null>(null);
  const [hatching, setHatching] = useState<ButterflyRecord | null>(null);
  const [arrived, setArrived] = useState<string | null>(null);
  const [panel, setPanel] = useState<'migration' | 'settings' | null>(null);

  useEffect(() => {
    getServices();
    void refreshDevice();
  }, []);

  // Load Gemini Nano into memory as soon as it's ready, so the first thought is fast.
  const device = useDeviceStatus().state;
  useEffect(() => {
    if (device === 'available' && firebaseConfigured) void warmUpDevice();
  }, [device]);

  const finishHatch = useCallback(() => {
    setArrived(hatching?.id ?? null);
    setHatching(null);
    window.setTimeout(() => setArrived(null), 4000);
  }, [hatching]);

  // The back gesture closes an open sheet or the support screen instead of leaving the site.
  useBackLayer(opened !== null, () => {
    setOpened(null);
    return false;
  });
  useBackLayer(panel !== null, () => {
    setPanel(null);
    return false;
  });
  useBackLayer(view === 'safety', () => {
    setView('garden');
    return false;
  });

  const count = butterflies.length;

  return (
    <div className="app">
      <Garden butterflies={butterflies} newId={arrived} onOpen={setOpened} />

      <header className="topbar">
        <span className="brand">
          <Butterfly dna={BRAND} width={40} beat={0.55} />
          <span className="wordmark">Metamorphosis</span>
        </span>
        <ModelStatus />
      </header>

      <main className="garden-ui">
        {count === 0 && (
          <div className="empty">
            <h1 className="empty-title">Your garden is waiting</h1>
            <p>Every heavy thought you work through becomes a butterfly here.</p>
          </div>
        )}
        <div className="dock-wrap">
          {count > 0 && (
            <p className="count">
              {count === 1
                ? '1 thought has become a butterfly. Tap it to read it.'
                : `${count} thoughts have become butterflies. Tap one to read it.`}
            </p>
          )}
          <nav className="dock" aria-label="Main">
            <button type="button" className="dock-btn" onClick={() => setPanel('migration')}>
              <Bird size={20} aria-hidden="true" />
              <span>Migration</span>
            </button>
            <button type="button" className="btn btn-primary btn-large dock-main" onClick={() => setView('flow')}>
              <PenLine size={19} aria-hidden="true" /> Write a heavy thought
            </button>
            <button type="button" className="dock-btn" onClick={() => setPanel('settings')}>
              <SlidersHorizontal size={20} aria-hidden="true" />
              <span>Settings</span>
            </button>
          </nav>
        </div>
      </main>

      {view === 'flow' && (
        <Flow
          onClose={() => setView('garden')}
          onCrisis={() => setView('safety')}
          onDone={(b) => {
            addButterfly(b);
            setView('garden');
            setHatching(b);
          }}
        />
      )}
      {view === 'safety' && <SafetyScreen onBack={() => setView('garden')} />}
      {hatching && <Hatch b={hatching} onFinish={finishHatch} />}
      {opened && <ButterflySheet b={opened} onClose={() => setOpened(null)} />}
      {panel === 'migration' && <Migration onClose={() => setPanel(null)} />}
      {panel === 'settings' && <Settings onClose={() => setPanel(null)} />}
      {!onboarded && <Onboarding />}
    </div>
  );
}
