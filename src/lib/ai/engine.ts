/**
 * The privacy wall.
 *
 * Raw thoughts (the words a person writes) are only ever processed:
 *   1. on the device, by Gemini Nano through Firebase AI Logic, or
 *   2. by local rules, or
 *   3. in the cloud, only after the person said yes (once, or in Hybrid mode).
 *
 * The weekly migration sends only anonymous counts, and prefers the cloud with
 * an automatic on-device fallback when offline.
 *
 * Every result reports where it actually ran (`inferenceSource`).
 */
import { getGenerativeModel, InferenceMode, InferenceSource, type GenerativeModel } from 'firebase/ai';
import { isEmotionId } from '../emotions';
import { findEmotions, findTraps, rankTraps } from '../heuristics';
import { getState } from '../store';
import type { MigrationPayload } from '../summary';
import { isTrapId, TRAPS, type TrapId } from '../traps';
import { getDeviceState, refreshDevice } from './device';
import { getServices, remoteString } from './firebase';
import { ON_DEVICE_CREATE_OPTIONS } from './options';
import {
  letterPrompt,
  noticePrompt,
  questionsPrompt,
  reframePrompt,
  SCHEMAS,
  TEMPERATURE,
  type Task,
} from './prompts';
import {
  ConsentNeededError,
  type Analysis,
  type CloudConsent,
  type Letter,
  type Result,
  type Source,
} from './types';

const models = new Map<string, GenerativeModel>();

/** After a cloud call fails, skip the cloud for a minute instead of making the person wait again. */
let cloudFailedAt = 0;
const CLOUD_COOLDOWN_MS = 60_000;

function model(task: Task, mode: InferenceMode): GenerativeModel | null {
  const services = getServices();
  if (!services) return null;
  const cloudModel = remoteString('cloud_model');
  const key = `${task}:${mode}:${cloudModel}`;
  let m = models.get(key);
  if (!m) {
    m = getGenerativeModel(services.ai, {
      mode,
      onDeviceParams: {
        createOptions: ON_DEVICE_CREATE_OPTIONS,
        promptOptions: { responseConstraint: SCHEMAS[task] },
      },
      inCloudParams: {
        model: cloudModel,
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: SCHEMAS[task],
          temperature: TEMPERATURE[task],
        },
      },
    });
    models.set(key, m);
  }
  return m;
}

/**
 * The first on-device call after Chrome starts loads Gemini Nano into memory,
 * which can take over a minute on some machines. Later calls take a few seconds.
 */
const TIMEOUT_MS: Record<InferenceMode, number> = {
  [InferenceMode.ONLY_ON_DEVICE]: 90_000,
  [InferenceMode.PREFER_ON_DEVICE]: 60_000,
  [InferenceMode.PREFER_IN_CLOUD]: 30_000,
  [InferenceMode.ONLY_IN_CLOUD]: 20_000,
};

/**
 * Gemini Nano runs one request at a time. Overlapping requests (for example,
 * several live notices while someone types) can leave a prompt waiting on a
 * session that was already replaced, so on-device work goes through one queue.
 */
let deviceQueue: Promise<unknown> = Promise.resolve();
function onDeviceExclusive<T>(fn: () => Promise<T>): Promise<T> {
  const next = deviceQueue.then(fn, fn);
  deviceQueue = next.catch(() => undefined);
  return next;
}

/** Thrown when a queued request is no longer wanted (the text changed while it waited). */
class StaleRequest extends Error {}

/**
 * Loads Gemini Nano into memory as soon as it's ready, so the first real
 * request doesn't pay the start-up cost. The session is kept so Chrome keeps
 * the model loaded.
 */
let warmSession: unknown = null;
let warming: Promise<void> | null = null;
export function warmUpDevice(): Promise<void> {
  if (warmSession || warming) return warming ?? Promise.resolve();
  const lm = (globalThis as unknown as {
    LanguageModel?: { create(o: unknown): Promise<{ prompt(t: string): Promise<string> }> };
  }).LanguageModel;
  if (!lm) return Promise.resolve();
  warming = onDeviceExclusive(async () => {
    try {
      const session = await lm.create(ON_DEVICE_CREATE_OPTIONS);
      await withTimeout(session.prompt('Reply with the word ready.'), TIMEOUT_MS[InferenceMode.ONLY_ON_DEVICE]);
      warmSession = session;
    } catch (err) {
      console.warn('[Metamorphosis] could not warm up Gemini Nano', err);
    } finally {
      warming = null;
    }
  });
  return warming;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function run(task: Task, mode: InferenceMode, prompt: string): Promise<{ json: unknown; source: Source }> {
  const m = model(task, mode);
  if (!m) throw new Error('Firebase is not configured');
  const result = await withTimeout(m.generateContent(prompt), TIMEOUT_MS[mode]);
  const text = result.response.text();
  const source: Source =
    result.response.inferenceSource === InferenceSource.ON_DEVICE ? 'on_device' : 'in_cloud';
  return { json: JSON.parse(stripFences(text)), source };
}

function stripFences(text: string) {
  return text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
}

interface PrivateOptions {
  /** While typing: never leave the device and never ask. */
  live?: boolean;
  consent?: CloudConsent;
  /** True once the result is no longer needed (for example, the person kept typing). */
  isStale?: () => boolean;
}

/**
 * Runs a task on a raw thought, honouring the privacy wall.
 * Falls back to local rules when the device can't and the person hasn't allowed the cloud.
 */
async function privateTask<T>(
  task: Task,
  prompt: string,
  parse: (json: unknown) => T,
  fallback: () => T,
  opts: PrivateOptions = {},
): Promise<Result<T>> {
  const local = (): Result<T> => ({ data: fallback(), source: 'local_rules' });
  if (!getServices()) return local();

  const privacy = getState().privacyMode;
  let device = getDeviceState();
  if (device === 'checking') device = await refreshDevice();

  if (device === 'available') {
    // Gemini Nano is ready. In Hybrid mode we let the SDK decide (prefer device,
    // fall back to cloud). Otherwise the thought is pinned to the device.
    const mode = privacy === 'hybrid' ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.ONLY_ON_DEVICE;
    try {
      const { json, source } = await onDeviceExclusive(() => {
        if (opts.isStale?.()) throw new StaleRequest();
        return run(task, mode, prompt);
      });
      return { data: parse(json), source };
    } catch (err) {
      if (!(err instanceof StaleRequest)) {
        console.warn(`[Metamorphosis] on-device ${task} failed, using local rules`, err);
      }
      return local();
    }
  }

  if (opts.live || opts.consent === 'local' || privacy === 'private') return local();
  // No private model and no network: nothing to ask, work locally.
  if (!navigator.onLine || Date.now() - cloudFailedAt < CLOUD_COOLDOWN_MS) return local();
  if (privacy === 'ask' && opts.consent !== 'cloud') throw new ConsentNeededError();

  // The person allowed the cloud. PREFER_ON_DEVICE still checks the device first.
  try {
    const { json, source } = await run(task, InferenceMode.PREFER_ON_DEVICE, prompt);
    return { data: parse(json), source };
  } catch (err) {
    cloudFailedAt = Date.now();
    console.warn(`[Metamorphosis] cloud ${task} failed, using local rules`, err);
    return local();
  }
}

// ---------- Notice: find thinking traps and feelings ----------

function locate(thought: string, quote: string): string | null {
  const q = quote.trim().replace(/^["'“”]+|["'“”.,!?]+$/g, '');
  if (q.length < 2) return null;
  const i = thought.toLowerCase().indexOf(q.toLowerCase());
  return i >= 0 ? thought.slice(i, i + q.length) : null;
}

export function rulesAnalysis(thought: string): Analysis {
  const matches = findTraps(thought);
  const ranked = rankTraps(matches);
  return {
    traps: ranked.slice(0, 3).map((type) => ({
      type,
      quote: matches.find((m) => m.type === type)?.quote ?? '',
      why: TRAPS[type].explain,
    })),
    emotions: findEmotions(thought).slice(0, 3),
    risk: false,
  };
}

function parseAnalysis(thought: string) {
  return (json: unknown): Analysis => {
    const j = json as { traps?: unknown[]; emotions?: unknown[]; risk?: unknown };
    const rules = rulesAnalysis(thought);
    const traps = (j.traps ?? [])
      .map((t) => t as { type?: unknown; quote?: unknown; why?: unknown })
      .filter((t) => isTrapId(t.type))
      .map((t) => {
        const type = t.type as TrapId;
        const found = typeof t.quote === 'string' ? locate(thought, t.quote) : null;
        return {
          type,
          // If the model paraphrased instead of quoting, fall back to the rules' match.
          quote: found ?? rules.traps.find((r) => r.type === type)?.quote ?? '',
          why: typeof t.why === 'string' && t.why.trim() ? t.why.trim() : TRAPS[type].explain,
        };
      })
      .filter((t, i, all) => all.findIndex((x) => x.type === t.type) === i)
      .slice(0, 3);
    const emotions = (j.emotions ?? []).filter(isEmotionId).slice(0, 3);
    return {
      traps: traps.length ? traps : rules.traps,
      emotions: emotions.length ? emotions : rules.emotions,
      risk: j.risk === true,
    };
  };
}

export function noticeTraps(
  thought: string,
  situation: string | undefined,
  opts: PrivateOptions,
): Promise<Result<Analysis>> {
  return privateTask(
    'notice',
    noticePrompt(thought, situation),
    parseAnalysis(thought),
    () => rulesAnalysis(thought),
    opts,
  );
}

// ---------- Cocoon: questions that test the thought ----------

export function cocoonQuestions(
  thought: string,
  trap: TrapId,
  opts: PrivateOptions,
): Promise<Result<string[]>> {
  const fallback = () => [...TRAPS[trap].questions];
  return privateTask(
    'questions',
    questionsPrompt(thought, trap),
    (json) => {
      const qs = ((json as { questions?: unknown[] }).questions ?? [])
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 4)
        .map((q) => q.trim())
        .slice(0, 3);
      return qs.length === 3 ? qs : fallback();
    },
    fallback,
    opts,
  );
}

// ---------- Butterfly: a balanced thought ----------

function scaffold(qa: { q: string; a: string }[]): string {
  const first = qa.find((x) => x.a.trim())?.a.trim();
  if (!first) return '';
  const clause = first.replace(/[.!?]+$/, '');
  return `This feels heavy right now, and that makes sense. But ${clause.charAt(0).toLowerCase()}${clause.slice(1)}, so this thought is not the whole story.`;
}

export function balancedThought(
  thought: string,
  trap: TrapId,
  qa: { q: string; a: string }[],
  opts: PrivateOptions,
): Promise<Result<string>> {
  return privateTask(
    'reframe',
    reframePrompt(thought, trap, qa),
    (json) => {
      const b = (json as { balanced?: unknown }).balanced;
      return typeof b === 'string' && b.trim() ? b.trim() : scaffold(qa);
    },
    () => scaffold(qa),
    opts,
  );
}

// ---------- Migration: the weekly letter (anonymous counts only) ----------

function templateLetter(p: MigrationPayload): Letter {
  if (!p.butterflies) {
    return {
      title: 'A quiet week in the garden',
      letter:
        'No butterflies flew this week, and that is fine. The garden is here whenever a thought feels heavy. One thought is enough to start.',
      tryThis: 'Next time a thought feels heavy, write it down before you argue with it.',
    };
  }
  const top = Object.entries(p.traps).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] as
    | TrapId
    | undefined;
  const drop = p.average_belief_before - p.average_belief_after;
  return {
    title: `${p.butterflies} ${p.butterflies === 1 ? 'butterfly' : 'butterflies'} this week`,
    letter: `You worked through ${p.butterflies} heavy ${p.butterflies === 1 ? 'thought' : 'thoughts'} this week. On average, how true they felt dropped by ${drop} points after you examined them. ${top ? `The trap that showed up most was ${TRAPS[top].label.toLowerCase()}.` : ''} Noticing a pattern is the first step to loosening it.`,
    tryThis: top
      ? `When you notice ${TRAPS[top].label.toLowerCase()}, ask: ${TRAPS[top].questions[0]}`
      : 'Write one heavy thought down this week, even a small one.',
  };
}

export async function migrationLetter(payload: MigrationPayload): Promise<Result<Letter>> {
  const fallback = () => templateLetter(payload);
  if (!getServices()) return { data: fallback(), source: 'local_rules' };
  try {
    // Cloud first (only counts are sent); if the network is down the SDK falls
    // back to Gemini Nano so the letter can still be written offline.
    const { json, source } = await run('letter', InferenceMode.PREFER_IN_CLOUD, letterPrompt(payload));
    const j = json as Partial<Letter>;
    const base = fallback();
    return {
      data: {
        title: j.title?.trim() || base.title,
        letter: j.letter?.trim() || base.letter,
        tryThis: j.tryThis?.trim() || base.tryThis,
      },
      source,
    };
  } catch (err) {
    console.warn('[Metamorphosis] letter failed, using a template', err);
    return { data: fallback(), source: 'local_rules' };
  }
}
