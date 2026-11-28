/**
 * Every butterfly's look is derived from the thought it came from:
 * - colours come from the feelings in the thought,
 * - the wing pattern comes from the thinking trap,
 * - the size comes from how much the belief in the thought dropped.
 */
import { EMOTIONS, type EmotionId } from './emotions';
import { TRAPS, type TrapId, type WingPattern } from './traps';

export interface WingDNA {
  primary: string;
  secondary: string;
  pattern: WingPattern;
  /** 0 rounded, 1 pointed, 2 swallowtail */
  shape: 0 | 1 | 2;
  /** 0.7 (small change) to 1.35 (big change) */
  size: number;
  seed: number;
}

export function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG so a butterfly always looks the same. */
export function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function sizeFromDrop(before: number, after: number): number {
  const drop = Math.max(0, before - after);
  return Math.round((0.7 + (drop / 100) * 0.65) * 100) / 100;
}

const FALLBACK_SECONDARY = '#F4E3A1';

export function makeDNA(input: {
  thought: string;
  trap: TrapId;
  emotions: EmotionId[];
  beliefBefore: number;
  beliefAfter: number;
}): WingDNA {
  const seed = hashString(input.thought + input.trap);
  const [first, second] = input.emotions;
  return {
    primary: first ? EMOTIONS[first].color : '#7FA392',
    secondary: second ? EMOTIONS[second].color : FALLBACK_SECONDARY,
    pattern: TRAPS[input.trap].pattern,
    shape: (seed % 3) as 0 | 1 | 2,
    size: sizeFromDrop(input.beliefBefore, input.beliefAfter),
    seed,
  };
}
