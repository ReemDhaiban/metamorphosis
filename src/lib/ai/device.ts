/**
 * Tracks whether Chrome's on-device model (Gemini Nano) is ready, and lets the
 * person download it with one click. Inference itself always goes through
 * Firebase AI Logic; this only reads availability for the status shown in the UI.
 */
import { useSyncExternalStore } from 'react';
import { InferenceMode, getGenerativeModel } from 'firebase/ai';
import { getServices } from './firebase';
import { ON_DEVICE_CREATE_OPTIONS } from './options';

export type DeviceState =
  | 'checking'
  | 'unsupported'
  | 'unavailable'
  | 'downloadable'
  | 'downloading'
  | 'available';

interface DeviceStatus {
  state: DeviceState;
  progress: number | null;
}

interface LanguageModelLike {
  availability(options?: unknown): Promise<string>;
}

let status: DeviceStatus = { state: 'checking', progress: null };
const listeners = new Set<() => void>();
let pollTimer: number | undefined;

function set(next: Partial<DeviceStatus>) {
  status = { ...status, ...next };
  listeners.forEach((l) => l());
}

function languageModel(): LanguageModelLike | undefined {
  return (globalThis as unknown as { LanguageModel?: LanguageModelLike }).LanguageModel;
}

export async function refreshDevice(): Promise<DeviceState> {
  const lm = languageModel();
  if (!lm?.availability) {
    set({ state: 'unsupported' });
    return 'unsupported';
  }
  try {
    const a = (await lm.availability(ON_DEVICE_CREATE_OPTIONS)) as DeviceState;
    const state: DeviceState = ['unavailable', 'downloadable', 'downloading', 'available'].includes(a)
      ? a
      : 'unavailable';
    set({ state, progress: state === 'available' ? 1 : status.progress });
    if (state === 'downloading') startPolling();
    return state;
  } catch {
    set({ state: 'unavailable' });
    return 'unavailable';
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = window.setInterval(async () => {
    const s = await refreshDevice();
    if (s !== 'downloading') {
      window.clearInterval(pollTimer);
      pollTimer = undefined;
    }
  }, 3000);
}

/**
 * Must be called from a click or key press (Chrome's user activation rule).
 * Uses the Firebase AI Logic SDK's initializeDeviceModel, which starts the
 * Gemini Nano download and reports progress.
 */
export async function prepareDevice(): Promise<void> {
  const services = getServices();
  const state = await refreshDevice();
  if (state !== 'downloadable' && state !== 'downloading') return;
  set({ state: 'downloading', progress: 0 });
  startPolling();
  try {
    if (services) {
      const model = getGenerativeModel(services.ai, {
        mode: InferenceMode.PREFER_ON_DEVICE,
        onDeviceParams: { createOptions: ON_DEVICE_CREATE_OPTIONS },
      });
      await model.initializeDeviceModel((p) => set({ progress: p }));
    }
  } finally {
    await refreshDevice();
  }
}

export function getDeviceState(): DeviceState {
  return status.state;
}

export function useDeviceStatus(): DeviceStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}
