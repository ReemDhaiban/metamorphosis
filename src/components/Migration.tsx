import { ChevronDown, LoaderCircle, Send, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { migrationLetter } from '../lib/ai/engine';
import { addLetter, useAppState } from '../lib/store';
import { buildPayload, describePayload } from '../lib/summary';
import { SourceBadge, useOnline } from './Status';

const fmt = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });

/**
 * The weekly migration: the only time anything leaves the device on purpose,
 * and it is only counts. The exact payload is shown before it is sent.
 */
export function Migration({ onClose }: { onClose: () => void }) {
  const { butterflies, letters } = useAppState();
  const ref = useRef<HTMLDialogElement>(null);
  const payload = useMemo(() => buildPayload(butterflies), [butterflies]);
  const lines = describePayload(payload);
  const [busy, setBusy] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const online = useOnline();
  const latest = letters[0];

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function send() {
    setBusy(true);
    try {
      const r = await migrationLetter(payload);
      addLetter({ ...r.data, createdAt: Date.now(), source: r.source, payload });
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="sheet migration" aria-labelledby="migration-title" onClose={onClose}>
      <button type="button" className="icon-btn sheet-close" onClick={() => ref.current?.close()} aria-label="Close">
        <X size={20} />
      </button>
      <h2 id="migration-title" className="stage-title light">
        Weekly migration
      </h2>
      <p>
        Once a week your butterflies migrate. Only the pattern travels: counts and numbers, never your words. A letter
        comes back.
      </p>

      <section className="payload" aria-labelledby="payload-title">
        <h3 id="payload-title">Everything that leaves this device</h3>
        <ul>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <button type="button" className="link" aria-expanded={showRaw} onClick={() => setShowRaw(!showRaw)}>
          <ChevronDown size={15} aria-hidden="true" className={showRaw ? 'flip' : ''} /> {showRaw ? 'Hide' : 'Show'} the exact data
        </button>
        {showRaw && <pre className="raw">{JSON.stringify(payload, null, 2)}</pre>}
      </section>

      <button type="button" className="btn btn-primary btn-wide" onClick={send} disabled={busy}>
        {busy ? (
          <>
            <LoaderCircle size={18} className="spin" aria-hidden="true" /> Writing your letter
          </>
        ) : (
          <>
            <Send size={17} aria-hidden="true" /> {online ? 'Send the pattern' : 'Write the letter on this device'}
          </>
        )}
      </button>
      {!online && <p className="muted small center">You're offline, so the letter will be written by the private model.</p>}

      {latest && (
        <article className="letter" aria-labelledby="letter-title">
          <p className="muted small">{fmt.format(latest.createdAt)}</p>
          <h3 id="letter-title">{latest.title}</h3>
          <p>{latest.letter}</p>
          <p className="try">
            <strong>Try this week:</strong> {latest.tryThis}
          </p>
          <SourceBadge source={latest.source} verb="Written" />
        </article>
      )}
    </dialog>
  );
}
