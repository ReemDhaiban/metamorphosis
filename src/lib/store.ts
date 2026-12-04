/**
 * Everything a person writes lives only in this browser's localStorage.
 * Nothing in this file talks to a server.
 */
import { useSyncExternalStore } from 'react';
import type { Source } from './ai/types';
import { EMOTIONS, type EmotionId } from './emotions';
import type { TrapId } from './traps';
import type { WingDNA } from './wings';

export interface ButterflyRecord {
  id: string;
  createdAt: number;
  situation?: string;
  thought: string;
  trap: TrapId;
  traps: TrapId[];
  emotions: EmotionId[];
  beliefBefore: number;
  beliefAfter: number;
  questions: string[];
  answers: string[];
  balanced: string;
  dna: WingDNA;
  sources: { notice?: Source; questions?: Source; reframe?: Source };
  sample?: boolean;
}

export type PrivacyMode = 'ask' | 'private' | 'hybrid';

export interface MigrationLetter {
  createdAt: number;
  title: string;
  letter: string;
  tryThis: string;
  source: Source;
  payload: unknown;
}

export interface AppState {
  butterflies: ButterflyRecord[];
  privacyMode: PrivacyMode;
  onboarded: boolean;
  letters: MigrationLetter[];
}

const KEY = 'metamorphosis.v1';

/** Butterflies saved before the garden palette get today's colours for their feelings. */
function recolour(b: ButterflyRecord): ButterflyRecord {
  const [first, second] = b.emotions ?? [];
  if (!b.dna) return b;
  return {
    ...b,
    dna: {
      ...b.dna,
      primary: first && EMOTIONS[first] ? EMOTIONS[first].color : b.dna.primary,
      secondary: second && EMOTIONS[second] ? EMOTIONS[second].color : b.dna.secondary,
    },
  };
}

const EMPTY: AppState = { butterflies: [], privacyMode: 'ask', onboarded: false, letters: [] };

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const butterflies = (parsed.butterflies ?? []).map(recolour);
    return { ...EMPTY, ...parsed, butterflies };
  } catch {
    return EMPTY;
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or blocked (private windows). The session still works.
  }
}

export function setState(update: (s: AppState) => AppState) {
  state = update(state);
  save();
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function addButterfly(b: ButterflyRecord) {
  setState((s) => ({ ...s, butterflies: [...s.butterflies, b] }));
}

export function removeButterfly(id: string) {
  setState((s) => ({ ...s, butterflies: s.butterflies.filter((b) => b.id !== id) }));
}

export function setPrivacyMode(privacyMode: PrivacyMode) {
  setState((s) => ({ ...s, privacyMode }));
}

export function markOnboarded() {
  setState((s) => ({ ...s, onboarded: true }));
}

export function addLetter(letter: MigrationLetter) {
  setState((s) => ({ ...s, letters: [letter, ...s.letters].slice(0, 12) }));
}

export function eraseEverything() {
  setState(() => ({ ...EMPTY, onboarded: true }));
}

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
