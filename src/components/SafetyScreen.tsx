import { ExternalLink } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { remoteString } from '../lib/ai/firebase';

/**
 * Shown instead of any AI step when a thought mentions suicide or self-harm.
 * The thought is not saved and is not sent anywhere.
 */
export function SafetyScreen({ onBack }: { onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const helplines = remoteString('support_url');

  return (
    <div className="safety" role="dialog" aria-modal="true" aria-labelledby="safety-title">
      <div className="safety-inner">
        <h1 id="safety-title" tabIndex={-1} ref={heading}>
          You deserve support right now
        </h1>
        <p className="safety-lede">
          What you wrote sounds like you might be thinking about ending your life or hurting yourself. This app can't
          help with that, but people can, today.
        </p>
        <ul className="safety-list">
          <li>If you might act on these thoughts, call your local emergency number now.</li>
          <li>
            Talk to a trained listener for free. Find a helpline in your country at{' '}
            <a href={helplines} target="_blank" rel="noreferrer">
              findahelpline.com
            </a>
            .
          </li>
          <li>
            In Saudi Arabia, call <a href="tel:937">937</a> at any hour, or the psychological consultation line{' '}
            <a href="tel:920033360">920033360</a> (Sunday to Thursday, 9 am to 3 pm).
          </li>
          <li>
            In the US, call or text <a href="tel:988">988</a>.
          </li>
          <li>Tell someone you trust how you are feeling, even with one message.</li>
        </ul>
        <div className="row gap wrap-row">
          <a className="btn btn-primary" href={helplines} target="_blank" rel="noreferrer">
            Find a helpline <ExternalLink size={16} aria-hidden="true" />
          </a>
          <button type="button" className="btn btn-quiet" onClick={onBack}>
            Back to the garden
          </button>
        </div>
        <p className="muted small">What you wrote was not saved or sent anywhere.</p>
      </div>
    </div>
  );
}
