import { ArrowLeft, LoaderCircle, RefreshCw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getDeviceState } from '../lib/ai/device';
import { balancedThought, cocoonQuestions, noticeTraps, rulesAnalysis } from '../lib/ai/engine';
import { firebaseConfigured, remoteNumber } from '../lib/ai/firebase';
import { useBackLayer } from '../lib/back';
import {
  ConsentNeededError,
  type Analysis,
  type CloudConsent,
  type Result,
  type Source,
} from '../lib/ai/types';
import { EMOTION_IDS, EMOTIONS, type EmotionId } from '../lib/emotions';
import { looksLikeCrisis } from '../lib/heuristics';
import { newId, useAppState, type ButterflyRecord } from '../lib/store';
import { TRAP_IDS, TRAPS, type TrapId } from '../lib/traps';
import { makeDNA } from '../lib/wings';
import { Butterfly } from './Butterfly';
import { ConsentDialog } from './ConsentDialog';
import { ButterflyMark, CaterpillarMark, CocoonMark } from './StageIcons';
import { SourceBadge } from './Status';
import { ThoughtEditor } from './ThoughtEditor';

type Stage = 'caterpillar' | 'cocoon' | 'butterfly';

/** The thought being written is kept for this tab only, so closing the flow by mistake doesn't lose it. */
const DRAFT_KEY = 'metamorphosis.draft';

function readDraft(): { thought: string; situation: string } {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    if (d && typeof d.thought === 'string') return { thought: d.thought, situation: String(d.situation ?? '') };
  } catch {
    // storage blocked: start empty
  }
  return { thought: '', situation: '' };
}

function writeDraft(thought: string, situation: string) {
  try {
    if (thought.trim() || situation.trim()) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ thought, situation }));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // storage blocked: nothing to keep
  }
}

const STAGES: { id: Stage; label: string; Mark: typeof CaterpillarMark }[] = [
  { id: 'caterpillar', label: 'Caterpillar', Mark: CaterpillarMark },
  { id: 'cocoon', label: 'Cocoon', Mark: CocoonMark },
  { id: 'butterfly', label: 'Butterfly', Mark: ButterflyMark },
];

function StageTrack({ stage }: { stage: Stage }) {
  const at = STAGES.findIndex((s) => s.id === stage);
  return (
    <ol className="stage-track" aria-label="Stages">
      {STAGES.map((s, i) => (
        <li
          key={s.id}
          className={i === at ? 'is-current' : i < at ? 'is-done' : ''}
          aria-current={i === at ? 'step' : undefined}
        >
          <s.Mark size={20} />
          <span>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Belief({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="belief">
      <label htmlFor={id}>{label}</label>
      <div className="belief-row">
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ '--fill': `${value}%` } as React.CSSProperties}
        />
        <output htmlFor={id}>{value}%</output>
      </div>
    </div>
  );
}

function CrisisNotice({ onSupport }: { onSupport: () => void }) {
  return (
    <div className="crisis-notice" role="alert">
      <p>It sounds like you might be in a lot of pain right now. You deserve support from a person, not an app.</p>
      <button type="button" className="btn btn-primary" onClick={onSupport}>
        See support options
      </button>
    </div>
  );
}

interface Props {
  onClose: () => void;
  onDone: (b: ButterflyRecord) => void;
  onCrisis: () => void;
}

export function Flow({ onClose, onDone, onCrisis }: Props) {
  const { butterflies } = useAppState();
  const [stage, setStage] = useState<Stage>('caterpillar');
  const [thought, setThought] = useState(() => readDraft().thought);
  const [situation, setSituation] = useState(() => readDraft().situation);
  const [modelNotice, setModelNotice] = useState<(Result<Analysis> & { forText: string }) | null>(null);
  const [trap, setTrap] = useState<TrapId | null>(null);
  const [showAllTraps, setShowAllTraps] = useState(false);
  const [emotions, setEmotions] = useState<EmotionId[] | null>(null);
  const [beliefBefore, setBeliefBefore] = useState(70);
  const [questions, setQuestions] = useState<Result<string[]> | null>(null);
  const [answers, setAnswers] = useState(['', '', '']);
  const [balanced, setBalanced] = useState('');
  const [balancedSource, setBalancedSource] = useState<Source | null>(null);
  const [beliefAfter, setBeliefAfter] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askConsent, setAskConsent] = useState<null | (() => void)>(null);
  const consent = useRef<CloudConsent>('unasked');
  const latest = useRef(thought);
  latest.current = thought;

  useEffect(() => writeDraft(thought, situation), [thought, situation]);

  // The back gesture steps back one stage, and closes the flow from the first one.
  useBackLayer(true, () => {
    if (askConsent) {
      setAskConsent(null);
      return true;
    }
    if (stage !== 'caterpillar') {
      setStage(stage === 'butterfly' ? 'cocoon' : 'caterpillar');
      return true;
    }
    onClose();
    return false;
  });

  // ---- Noticing, live while typing ----
  const rules = useMemo<Result<Analysis>>(() => ({ data: rulesAnalysis(thought), source: 'local_rules' }), [thought]);
  const notice: Result<Analysis> = modelNotice && modelNotice.forText === thought ? modelNotice : rules;
  const crisis = looksLikeCrisis(thought) || looksLikeCrisis(situation) || notice.data.risk;

  useEffect(() => {
    if (!firebaseConfigured || thought.trim().length < 12 || looksLikeCrisis(thought)) return;
    if (getDeviceState() !== 'available') return; // while typing, never leave the device
    const text = thought;
    const t = window.setTimeout(async () => {
      const r = await noticeTraps(text, situation || undefined, {
        live: true,
        isStale: () => latest.current !== text,
      });
      if (latest.current === text && r.source !== 'local_rules') setModelNotice({ ...r, forText: text });
    }, remoteNumber('live_notice_delay_ms'));
    return () => window.clearTimeout(t);
  }, [thought, situation]);

  const detectedTraps = notice.data.traps;
  const chosenTrap: TrapId | null = trap ?? detectedTraps[0]?.type ?? null;
  const chosenEmotions = emotions ?? notice.data.emotions;

  const pastButterfly = useMemo(() => {
    if (!chosenTrap) return null;
    return (
      butterflies
        .filter((b) => b.trap === chosenTrap && !b.sample)
        .sort((a, b) => b.beliefBefore - b.beliefAfter - (a.beliefBefore - a.beliefAfter))[0] ??
      butterflies.filter((b) => b.trap === chosenTrap)[0] ??
      null
    );
  }, [butterflies, chosenTrap]);

  // ---- Running AI steps behind the privacy wall ----
  async function guarded(label: string, step: () => Promise<void>) {
    setError(null);
    setBusy(label);
    try {
      await step();
    } catch (err) {
      if (err instanceof ConsentNeededError) {
        setAskConsent(() => () => void guarded(label, step));
      } else {
        console.error(err);
        setError('That step did not finish. Check your connection and try again.');
      }
    } finally {
      setBusy(null);
    }
  }

  function answerConsent(choice: CloudConsent) {
    consent.current = choice;
    const retry = askConsent;
    setAskConsent(null);
    retry?.();
  }

  const toCocoon = () =>
    guarded('Reading your thought', async () => {
      if (crisis) return onCrisis();
      let n = notice;
      if (firebaseConfigured && notice.source === 'local_rules') {
        const r = await noticeTraps(thought, situation || undefined, { consent: consent.current });
        if (r.source !== 'local_rules') {
          setModelNotice({ ...r, forText: thought });
          n = r;
        }
      }
      if (n.data.risk) return onCrisis();
      const t = trap ?? n.data.traps[0]?.type ?? null;
      if (!t) {
        setShowAllTraps(true);
        setError('No thinking trap stood out. Pick the one that fits best, then continue.');
        return;
      }
      setTrap(t);
      if (!emotions) setEmotions(n.data.emotions);
      const q = await cocoonQuestions(thought, t, { consent: consent.current });
      setQuestions(q);
      setStage('cocoon');
    });

  const qa = (questions?.data ?? []).map((q, i) => ({ q, a: answers[i] ?? '' }));

  const suggest = () =>
    guarded('Finding a balanced thought', async () => {
      if (!chosenTrap) return;
      if (answers.some(looksLikeCrisis)) return onCrisis();
      const r = await balancedThought(thought, chosenTrap, qa, { consent: consent.current });
      setBalanced(r.data);
      setBalancedSource(r.source);
      setStage('butterfly');
    });

  const after = beliefAfter ?? beliefBefore;
  const dna = chosenTrap
    ? makeDNA({ thought, trap: chosenTrap, emotions: chosenEmotions, beliefBefore, beliefAfter: after })
    : null;

  function release() {
    if (!chosenTrap || !dna || !balanced.trim()) return;
    if (looksLikeCrisis(balanced)) return onCrisis();
    writeDraft('', '');
    onDone({
      id: newId(),
      createdAt: Date.now(),
      situation: situation.trim() || undefined,
      thought: thought.trim(),
      trap: chosenTrap,
      traps: detectedTraps.map((t) => t.type),
      emotions: chosenEmotions,
      beliefBefore,
      beliefAfter: after,
      questions: questions?.data ?? [],
      answers,
      balanced: balanced.trim(),
      dna,
      sources: { notice: notice.source, questions: questions?.source, reframe: balancedSource ?? undefined },
    });
  }

  const answered = answers.filter((a) => a.trim().length > 1).length;

  const spinner = (
    <>
      <LoaderCircle size={18} className="spin" aria-hidden="true" /> {busy}
    </>
  );

  return (
    <div className="flow" role="dialog" aria-modal="true" aria-labelledby="flow-title">
      <div className="flow-head">
        {stage === 'caterpillar' ? (
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close and go back to the garden">
            <X size={20} />
          </button>
        ) : (
          <button
            type="button"
            className="icon-btn"
            onClick={() => setStage(stage === 'butterfly' ? 'cocoon' : 'caterpillar')}
            aria-label="Go back one stage"
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <StageTrack stage={stage} />
        <span className="flow-head-spacer" />
      </div>

      <div className="flow-body">

      {stage === 'caterpillar' && (
        <article className="flow-card">
          <h1 id="flow-title" className="stage-title">
            <label htmlFor="thought">What's the heavy thought?</label>
          </h1>
          <p className="stage-lede" id="thought-help">
            Write it the way it sounds in your head. Nobody else will read it.
          </p>
          <ThoughtEditor
            id="thought"
            value={thought}
            onChange={setThought}
            traps={crisis ? [] : detectedTraps}
            placeholder="I always mess things up and everyone can see it."
            describedBy="thought-help"
          />
          <label className="field">
            <span>What was happening? (optional)</span>
            <input
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              placeholder="My manager went quiet after my talk."
              maxLength={200}
            />
          </label>

          {crisis ? (
            <CrisisNotice onSupport={onCrisis} />
          ) : (
            <>
              <section className="card-section" aria-labelledby="noticed-title">
                <div className="section-head">
                  <h2 id="noticed-title" className="section-title">
                    What the butterfly noticed
                  </h2>
                  {thought.trim().length >= 8 && <SourceBadge source={notice.source} verb="Noticed" />}
                </div>
                {thought.trim().length < 8 ? (
                  <p className="muted">Start writing. Words that show a thinking trap get highlighted as you type.</p>
                ) : detectedTraps.length === 0 && !showAllTraps ? (
                  <p className="muted">
                    Nothing stands out yet.{' '}
                    <button type="button" className="link" onClick={() => setShowAllTraps(true)}>
                      Choose a trap yourself
                    </button>
                  </p>
                ) : (
                  <fieldset className="traps">
                    <legend className="sr-only">Thinking trap</legend>
                    {(showAllTraps
                      ? [
                          ...detectedTraps.map((t) => t.type),
                          ...TRAP_IDS.filter((t) => !detectedTraps.some((d) => d.type === t)),
                        ]
                      : detectedTraps.map((t) => t.type)
                    ).map((t) => {
                      const found = detectedTraps.find((d) => d.type === t);
                      return (
                        <label key={t} className={`trap-option${chosenTrap === t ? ' is-chosen' : ''}`}>
                          <input type="radio" name="trap" checked={chosenTrap === t} onChange={() => setTrap(t)} />
                          <span className="trap-name">{TRAPS[t].label}</span>
                          <span className="trap-why">{found?.why ?? TRAPS[t].explain}</span>
                        </label>
                      );
                    })}
                    {!showAllTraps && (
                      <button type="button" className="link" onClick={() => setShowAllTraps(true)}>
                        Show other traps
                      </button>
                    )}
                  </fieldset>
                )}
              </section>

              <fieldset className="card-section feelings">
                <legend className="section-title">Feelings in it</legend>
                <div className="chips">
                  {EMOTION_IDS.map((e) => {
                    const on = chosenEmotions.includes(e);
                    return (
                      <button
                        key={e}
                        type="button"
                        className={`chip${on ? ' is-on' : ''}`}
                        aria-pressed={on}
                        style={{ '--chip': EMOTIONS[e].color } as React.CSSProperties}
                        onClick={() =>
                          setEmotions(on ? chosenEmotions.filter((x) => x !== e) : [...chosenEmotions, e].slice(-3))
                        }
                      >
                        {EMOTIONS[e].label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="card-section">
                <Belief
                  id="belief-before"
                  label="How true does it feel right now?"
                  value={beliefBefore}
                  onChange={setBeliefBefore}
                />
              </div>
            </>
          )}

          <footer className="flow-footer">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary btn-wide btn-large"
              disabled={thought.trim().length < 8 || !!busy || crisis}
              onClick={toCocoon}
            >
              {busy ? spinner : 'Spin the cocoon'}
            </button>
          </footer>
        </article>
      )}

      {stage === 'cocoon' && chosenTrap && (
        <article className="flow-card">
          <div className="cocoon-head">
            <CocoonVisual wraps={answered} />
            <div>
              <h1 id="flow-title" className="stage-title">
                Test the thought
              </h1>
              <p className="stage-lede">
                {TRAPS[chosenTrap].label}: {TRAPS[chosenTrap].explain.toLowerCase()}
              </p>
            </div>
          </div>
          <blockquote className="heavy-quote">{thought}</blockquote>

          {pastButterfly && (
            <aside className="past" aria-labelledby="past-title">
              <Butterfly dna={pastButterfly.dna} width={64} beat={1.2} />
              <div>
                <h2 id="past-title" className="past-title">
                  You have met this trap before
                </h2>
                <p className="past-text">“{pastButterfly.balanced}”</p>
                <p className="muted small">
                  It went from {pastButterfly.beliefBefore}% to {pastButterfly.beliefAfter}% true.
                </p>
              </div>
            </aside>
          )}

          <ol className="questions">
            {(questions?.data ?? []).map((q, i) => (
              <li key={i}>
                <label htmlFor={`answer-${i}`}>{q}</label>
                <textarea
                  id={`answer-${i}`}
                  value={answers[i]}
                  rows={2}
                  maxLength={400}
                  onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
                />
              </li>
            ))}
          </ol>
          {questions && <SourceBadge source={questions.source} verb="Questions written" />}

          <footer className="flow-footer">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary btn-wide btn-large"
              disabled={answered === 0 || !!busy}
              onClick={suggest}
            >
              {busy ? spinner : 'Find a balanced thought'}
            </button>
            {answered === 0 && <p className="muted small center">Answer at least one question to continue.</p>}
          </footer>
        </article>
      )}

      {stage === 'butterfly' && chosenTrap && dna && (
        <article className="flow-card">
          <div className="preview">
            <Butterfly dna={dna} width={Math.round(150 * dna.size)} beat={1.1} />
          </div>
          <h1 id="flow-title" className="stage-title light center">
            A more balanced thought
          </h1>
          <p className="stage-lede center">Make it yours. Change any word until it sounds true to you.</p>
          <label className="sr-only" htmlFor="balanced">
            Balanced thought
          </label>
          <textarea
            id="balanced"
            className="balanced-input"
            value={balanced}
            onChange={(e) => setBalanced(e.target.value)}
            rows={3}
            maxLength={400}
            placeholder="It's true that… and it's also true that…"
          />
          <div className="row gap wrap-row between">
            {balancedSource && <SourceBadge source={balancedSource} verb="Suggested" />}
            {balancedSource !== 'local_rules' && (
              <button type="button" className="btn btn-quiet btn-small" onClick={suggest} disabled={!!busy}>
                <RefreshCw size={15} aria-hidden="true" /> Suggest another
              </button>
            )}
          </div>
          <div className="card-section">
            <Belief
              id="belief-after"
              label="Now, how true does the heavy thought feel?"
              value={after}
              onChange={setBeliefAfter}
            />
            <p className="muted small">
              The bigger the drop, the bigger the wings. Colours come from your feelings, the pattern from the trap.
            </p>
          </div>
          <footer className="flow-footer">
            <button type="button" className="btn btn-primary btn-wide btn-large" disabled={!balanced.trim()} onClick={release}>
              Let it fly
            </button>
          </footer>
        </article>
      )}

      </div>

      {askConsent && <ConsentDialog onAnswer={answerConsent} />}
    </div>
  );
}

function CocoonVisual({ wraps }: { wraps: number }) {
  return (
    <svg className="cocoon" viewBox="0 0 120 170" role="img" aria-label={`Cocoon, ${wraps} of 3 answers spun`}>
      <path d="M60 0 V22" stroke="#9C8A7E" strokeWidth={1.5} />
      <path d="M60 22 C92 26 98 86 84 128 C76 152 44 152 36 128 C22 86 28 26 60 22 Z" fill="#E3ECD6" stroke="#4F6E35" strokeWidth={2} />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={[
            'M34 62 C50 70 72 70 87 60',
            'M32 88 C50 98 72 98 89 86',
            'M36 114 C52 124 70 124 85 112',
          ][i]}
          fill="none"
          stroke="#B3A2E6"
          strokeWidth={3}
          strokeLinecap="round"
          className={`silk${i < wraps ? ' is-spun' : ''}`}
        />
      ))}
    </svg>
  );
}
