import { Cloud, Cpu } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { setPrivacyMode } from '../lib/store';
import type { CloudConsent } from '../lib/ai/types';

/**
 * Shown when Gemini Nano is not available on this device and a thought would
 * otherwise go to the cloud. The person decides; nothing is sent before.
 */
export function ConsentDialog({ onAnswer }: { onAnswer: (c: CloudConsent) => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="consent"
      aria-labelledby="consent-title"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer('local');
      }}
    >
      <h2 id="consent-title">This device can't think privately</h2>
      <p>
        Gemini Nano, the model that runs inside Chrome, isn't available here. To get AI help with this thought, it
        would be sent to Google's Gemini in the cloud. Metamorphosis doesn't keep a copy, but Google may use it to
        improve its services and people at Google may review it. Leave out names and details you want to keep private.
      </p>
      <p>
        <a href="/privacy.html" target="_blank" rel="noreferrer">
          How your words are handled
        </a>
      </p>
      <p>Without the cloud, you can still work through it with simple built-in questions.</p>
      <div className="consent-actions">
        <button type="button" className="btn btn-primary" onClick={() => onAnswer('cloud')}>
          <Cloud size={17} aria-hidden="true" /> Use the cloud for this thought
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => onAnswer('local')}>
          <Cpu size={17} aria-hidden="true" /> Keep it on this device
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            setPrivacyMode('hybrid');
            onAnswer('cloud');
          }}
        >
          Always use the cloud when this device can't
        </button>
      </div>
    </dialog>
  );
}
