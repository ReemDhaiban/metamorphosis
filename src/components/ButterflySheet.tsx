import { Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EMOTIONS } from '../lib/emotions';
import { removeButterfly, type ButterflyRecord } from '../lib/store';
import { TRAPS } from '../lib/traps';
import { Butterfly } from './Butterfly';
import { SourceBadge } from './Status';

const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function ButterflySheet({ b, onClose }: { b: ButterflyRecord; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onClose={onClose}>
      <button type="button" className="icon-btn sheet-close" onClick={() => ref.current?.close()} aria-label="Close">
        <X size={20} />
      </button>
      <div className="sheet-art">
        <Butterfly dna={b.dna} width={Math.round(170 * b.dna.size)} beat={1.2} />
      </div>
      <p className="muted small">
        {fmt.format(b.createdAt)}
        {b.sample ? ', sample butterfly' : ''}
      </p>
      <h2 id="sheet-title" className="balanced-text">
        {b.balanced}
      </h2>
      <div className="sheet-origin">
        <h3>It started as</h3>
        <p className="heavy-quote small-quote">{b.thought}</p>
      </div>
      <dl className="facts">
        <div>
          <dt>Thinking trap</dt>
          <dd>{TRAPS[b.trap].label}</dd>
        </div>
        <div>
          <dt>Feelings</dt>
          <dd>{b.emotions.length ? b.emotions.map((e) => EMOTIONS[e].label).join(', ') : 'None marked'}</dd>
        </div>
        <div>
          <dt>How true it felt</dt>
          <dd>
            {b.beliefBefore}% before, {b.beliefAfter}% after
          </dd>
        </div>
      </dl>
      {(b.sources.notice || b.sources.reframe) && (
        <div className="row gap wrap-row">
          {b.sources.notice && <SourceBadge source={b.sources.notice} verb="Noticed" />}
          {b.sources.reframe && <SourceBadge source={b.sources.reframe} verb="Suggested" />}
        </div>
      )}
      <div className="sheet-foot">
        {confirming ? (
          <div className="row gap wrap-row" role="group" aria-label="Confirm release">
            <span className="small">This removes it from this device for good.</span>
            <button
              type="button"
              className="btn btn-danger btn-small"
              onClick={() => {
                removeButterfly(b.id);
                ref.current?.close();
              }}
            >
              Release it
            </button>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" className="link danger-link" onClick={() => setConfirming(true)}>
            <Trash2 size={15} aria-hidden="true" /> Release this butterfly
          </button>
        )}
      </div>
    </dialog>
  );
}
