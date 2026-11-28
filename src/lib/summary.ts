/**
 * The weekly migration payload. This is the ONLY data that is ever sent to the
 * cloud on purpose, and it is built from counts and numbers: no words the
 * person wrote are included. The UI shows this exact object before it is sent.
 */
import { EMOTIONS, type EmotionId } from './emotions';
import type { ButterflyRecord } from './store';
import { TRAPS, type TrapId } from './traps';

export interface MigrationPayload {
  period_days: number;
  butterflies: number;
  traps: Partial<Record<TrapId, number>>;
  feelings: Partial<Record<EmotionId, number>>;
  average_belief_before: number;
  average_belief_after: number;
  biggest_drop_trap: TrapId | null;
  busiest_time_of_day: 'morning' | 'afternoon' | 'evening' | 'night' | null;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;

function timeOfDay(ts: number): MigrationPayload['busiest_time_of_day'] {
  const h = new Date(ts).getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

export function buildPayload(all: ButterflyRecord[], now = Date.now()): MigrationPayload {
  const week = all.filter((b) => now - b.createdAt <= WEEK);
  const traps: MigrationPayload['traps'] = {};
  const feelings: MigrationPayload['feelings'] = {};
  const times = new Map<string, number>();
  let before = 0;
  let after = 0;
  const drops = new Map<TrapId, number[]>();

  for (const b of week) {
    traps[b.trap] = (traps[b.trap] ?? 0) + 1;
    for (const e of b.emotions) feelings[e] = (feelings[e] ?? 0) + 1;
    before += b.beliefBefore;
    after += b.beliefAfter;
    const t = timeOfDay(b.createdAt) ?? 'night';
    times.set(t, (times.get(t) ?? 0) + 1);
    drops.set(b.trap, [...(drops.get(b.trap) ?? []), b.beliefBefore - b.beliefAfter]);
  }

  let biggest: TrapId | null = null;
  let best = -Infinity;
  for (const [trap, list] of drops) {
    const avg = list.reduce((a, c) => a + c, 0) / list.length;
    if (avg > best) {
      best = avg;
      biggest = trap;
    }
  }

  const busiest = [...times.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return {
    period_days: 7,
    butterflies: week.length,
    traps,
    feelings,
    average_belief_before: week.length ? Math.round(before / week.length) : 0,
    average_belief_after: week.length ? Math.round(after / week.length) : 0,
    biggest_drop_trap: biggest,
    busiest_time_of_day: busiest as MigrationPayload['busiest_time_of_day'],
  };
}

/** Plain-language lines describing the payload, for the consent screen. */
export function describePayload(p: MigrationPayload): string[] {
  const lines: string[] = [];
  lines.push(`${p.butterflies} ${p.butterflies === 1 ? 'butterfly' : 'butterflies'} in the last 7 days`);
  const trapList = Object.entries(p.traps)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .map(([t, n]) => `${TRAPS[t as TrapId].label} ${n}`);
  if (trapList.length) lines.push(`Thinking traps: ${trapList.join(', ')}`);
  const feelingList = Object.entries(p.feelings)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .map(([e, n]) => `${EMOTIONS[e as EmotionId].label.toLowerCase()} ${n}`);
  if (feelingList.length) lines.push(`Feelings: ${feelingList.join(', ')}`);
  if (p.butterflies)
    lines.push(
      `Belief in the heavy thoughts went from ${p.average_belief_before}% to ${p.average_belief_after}% on average`,
    );
  if (p.busiest_time_of_day) lines.push(`Most thoughts came in the ${p.busiest_time_of_day}`);
  return lines;
}
