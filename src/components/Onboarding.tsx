import { useEffect, useState } from 'react';
import { prepareDevice, useDeviceStatus } from '../lib/ai/device';
import { firebaseConfigured } from '../lib/ai/firebase';
import { markOnboarded } from '../lib/store';
import type { WingDNA } from '../lib/wings';
import { Butterfly } from './Butterfly';

const HERO: WingDNA = { primary: '#4FC3F7', secondary: '#C8A6F7', pattern: 'dots', shape: 0, size: 1, seed: 21 };

export function Onboarding() {
  const { state } = useDeviceStatus();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setOpen(true), 300);
    return () => window.clearTimeout(t);
  }, []);

  const privateLine =
    !firebaseConfigured
      ? 'This copy runs in demo mode with simple built-in rules. Connect Firebase to use Gemini.'
      : state === 'available' || state === 'downloadable' || state === 'downloading'
        ? 'Your words are read by Gemini Nano, inside Chrome, on this device. They are not sent anywhere.'
        : 'This device cannot run the private model, so you decide each time whether a thought may go to the cloud.';

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-inner">
        <Butterfly dna={HERO} width={150} beat={0.9} className="onboarding-butterfly" />
        <h1 id="onboarding-title" className={`wordmark-hero${open ? ' is-open' : ''}`}>
          Metamorphosis
        </h1>
        <p className="onboarding-lede">
          Write a heavy thought. Test it with a few questions. Watch it become a butterfly.
        </p>
        <p className="muted">{privateLine}</p>
        <button
          type="button"
          className="btn btn-primary btn-large"
          onClick={() => {
            markOnboarded();
            // A click counts as the user activation Chrome needs to download the model.
            if (firebaseConfigured) void prepareDevice();
          }}
        >
          Begin
        </button>
        <p className="muted small">
          A self-help tool based on cognitive behavioural therapy. It is not therapy and not a substitute for
          professional care. <a href="/privacy.html">Privacy</a>
        </p>
      </div>
    </div>
  );
}
