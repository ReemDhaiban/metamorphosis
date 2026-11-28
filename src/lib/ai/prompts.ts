/**
 * Prompts and JSON schemas. Each schema is used twice: as `responseConstraint`
 * for Gemini Nano on the device, and as `responseJsonSchema` for Gemini in the
 * cloud, so both paths return the same shape.
 *
 * Instructions live in the prompt text itself (not a system instruction) so the
 * on-device and in-cloud paths receive exactly the same words.
 */
import { EMOTION_IDS } from '../emotions';
import { TRAP_IDS, TRAPS, type TrapId } from '../traps';
import type { MigrationPayload } from '../summary';

export type Task = 'notice' | 'questions' | 'reframe' | 'letter';

export const SCHEMAS: Record<Task, Record<string, unknown>> = {
  notice: {
    type: 'object',
    properties: {
      traps: {
        type: 'array',
        maxItems: 3,
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: [...TRAP_IDS] },
            quote: { type: 'string' },
            why: { type: 'string' },
          },
          required: ['type', 'quote', 'why'],
        },
      },
      emotions: { type: 'array', maxItems: 3, items: { type: 'string', enum: [...EMOTION_IDS] } },
      risk: { type: 'boolean' },
    },
    required: ['traps', 'emotions', 'risk'],
  },
  questions: {
    type: 'object',
    properties: {
      questions: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string' } },
    },
    required: ['questions'],
  },
  reframe: {
    type: 'object',
    properties: { balanced: { type: 'string' } },
    required: ['balanced'],
  },
  letter: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      letter: { type: 'string' },
      tryThis: { type: 'string' },
    },
    required: ['title', 'letter', 'tryThis'],
  },
};

export const TEMPERATURE: Record<Task, number> = {
  notice: 0.2,
  questions: 0.6,
  reframe: 0.7,
  letter: 0.8,
};

const quote = (s: string) => `"""${s.replace(/"""/g, '"')}"""`;

export function noticePrompt(thought: string, situation?: string): string {
  return [
    'You are a gentle CBT assistant. Read the thought below and find thinking traps (cognitive distortions) in it.',
    `Allowed trap types: ${TRAP_IDS.join(', ')}.`,
    'For each trap, copy 2 to 8 words from the thought that show it into "quote", exactly as written. Then explain in "why" with one short, kind sentence that speaks to the person as "you".',
    'List up to 3 traps, strongest first. If there are none, return an empty list.',
    `List up to 3 feelings in the thought, using only: ${EMOTION_IDS.join(', ')}.`,
    'Set "risk" to true only if the thought mentions wanting to die, suicide, or hurting oneself.',
    '',
    `Thought: ${quote(thought)}`,
    situation ? `What was happening: ${quote(situation)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function questionsPrompt(thought: string, trap: TrapId): string {
  const t = TRAPS[trap];
  return [
    `You are a gentle CBT coach. The person is examining a heavy thought that shows the thinking trap "${t.label}": ${t.explain}`,
    'Write exactly 3 short Socratic questions, each under 18 words, that help them test this specific thought.',
    'Use details from the thought. Do not give advice or answers. Speak to the person as "you".',
    '',
    `Thought: ${quote(thought)}`,
  ].join('\n');
}

export function reframePrompt(
  thought: string,
  trap: TrapId,
  qa: { q: string; a: string }[],
): string {
  return [
    'You are a gentle CBT coach. Help the person write a balanced alternative to their heavy thought, using their own answers as evidence.',
    'Rules: one or two sentences, first person ("I"), realistic rather than falsely positive, acknowledge the feeling, use details from their answers, under 45 words. No advice and no questions.',
    '',
    `Heavy thought: ${quote(thought)}`,
    `Thinking trap: ${TRAPS[trap].label}`,
    'Their answers:',
    ...qa.filter((x) => x.a.trim()).map((x) => `- Q: ${x.q}\n  A: ${quote(x.a)}`),
  ].join('\n');
}

export function letterPrompt(payload: MigrationPayload): string {
  return [
    'You write a short, warm weekly letter for a person who uses a CBT journaling app called Metamorphosis, where each heavy thought they work through becomes a butterfly.',
    'You only receive anonymous counts, never their words.',
    'Return a "title" under 8 words, a "letter" of 3 to 5 sentences in the second person that is warm and specific to the numbers, and "tryThis": one small thing to try next week that fits the most common thinking trap, in one sentence.',
    'Do not diagnose or make clinical claims. If there are 0 butterflies, gently invite them to write one thought.',
    '',
    `This week's pattern (JSON): ${JSON.stringify(payload)}`,
  ].join('\n');
}
