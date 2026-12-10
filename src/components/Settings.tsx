import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { prepareDevice, useDeviceStatus } from '../lib/ai/device';
import { firebaseConfigured } from '../lib/ai/firebase';
import { sampleGarden } from '../lib/sample';
import { eraseEverything, setPrivacyMode, setState, useAppState, type PrivacyMode } from '../lib/store';

const MODES: { id: PrivacyMode; title: string; text: string }[] = [
  {
    id: 'ask',
    title: 'Ask me first',
    text: 'If this device cannot run the private model, ask before a thought goes to the cloud.',
  },
  {
    id: 'private',
    title: 'Private only',
    text: 'Thoughts never leave this device. Without the private model, built-in questions are used instead of AI.',
  },
  {
    id: 'hybrid',
    title: 'Hybrid',
    text: 'Use the private model when it is ready, and Gemini in the cloud when it is not.',
  },
];

const DEVICE_TEXT = {
  checking: 'Checking…',
  unsupported: 'Not available in this browser. Gemini Nano runs in Chrome on desktop computers.',
  unavailable: 'This device cannot run Gemini Nano.',
  downloadable: 'Gemini Nano can be downloaded to this device.',
  downloading: 'Downloading Gemini Nano…',
  available: 'Gemini Nano is ready. Your thoughts are processed on this device.',
};

export function Settings({ onClose }: { onClose: () => void }) {
  const { privacyMode, butterflies } = useAppState();
  const { state, progress } = useDeviceStatus();
  const ref = useRef<HTMLDialogElement>(null);
  const [confirmErase, setConfirmErase] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="sheet settings" aria-labelledby="settings-title" onClose={onClose}>
      <button type="button" className="icon-btn sheet-close" onClick={() => ref.current?.close()} aria-label="Close">
        <X size={20} />
      </button>
      <h2 id="settings-title" className="stage-title light">
        Privacy and settings
      </h2>

      <section>
        <h3>Private model</h3>
        <p className="muted">
          {firebaseConfigured ? DEVICE_TEXT[state] : 'Demo mode: no Firebase project is connected, so only local rules run.'}
          {state === 'downloading' && progress != null ? ` ${Math.round(progress * 100)}%` : ''}
        </p>
        {firebaseConfigured && state === 'downloadable' && (
          <button type="button" className="btn btn-quiet" onClick={() => void prepareDevice()}>
            Download Gemini Nano
          </button>
        )}
      </section>

      <fieldset className="modes">
        <legend>When the private model is not available</legend>
        {MODES.map((m) => (
          <label key={m.id} className={`mode${privacyMode === m.id ? ' is-chosen' : ''}`}>
            <input type="radio" name="mode" checked={privacyMode === m.id} onChange={() => setPrivacyMode(m.id)} />
            <span className="mode-title">{m.title}</span>
            <span className="mode-text">{m.text}</span>
          </label>
        ))}
      </fieldset>

      <section>
        <h3>Your garden</h3>
        <p className="muted">
          {butterflies.length} {butterflies.length === 1 ? 'butterfly' : 'butterflies'}, stored only in this browser.
        </p>
        <div className="row gap wrap-row">
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => setState((s) => ({ ...s, butterflies: [...s.butterflies, ...sampleGarden()] }))}
          >
            Add sample butterflies
          </button>
          {confirmErase ? (
            <>
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() => {
                  eraseEverything();
                  setConfirmErase(false);
                }}
              >
                Erase everything
              </button>
              <button type="button" className="btn btn-quiet btn-small" onClick={() => setConfirmErase(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="link danger-link" onClick={() => setConfirmErase(true)}>
              Erase the whole garden
            </button>
          )}
        </div>
      </section>

      <p className="muted small">
        Metamorphosis is a self-help tool based on cognitive behavioural therapy. It is not therapy and not a
        substitute for professional care.{' '}
        <a href="/privacy.html" target="_blank" rel="noreferrer">
          Privacy
        </a>
      </p>
    </dialog>
  );
}
