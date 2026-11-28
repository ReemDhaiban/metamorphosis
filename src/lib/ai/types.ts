import type { EmotionId } from '../emotions';
import type { TrapId } from '../traps';

/** Where a piece of AI work actually ran. Shown to the person on every result. */
export type Source = 'on_device' | 'in_cloud' | 'local_rules';

export interface NoticedTrap {
  type: TrapId;
  quote: string;
  why: string;
}

export interface Analysis {
  traps: NoticedTrap[];
  emotions: EmotionId[];
  risk: boolean;
}

export interface Letter {
  title: string;
  letter: string;
  tryThis: string;
}

export interface Result<T> {
  data: T;
  source: Source;
}

/**
 * The person's answer to "the private model isn't available, may this thought
 * go to the cloud?" for the thought being worked on right now.
 */
export type CloudConsent = 'unasked' | 'cloud' | 'local';

/** Thrown when a thought would leave the device and the person has not said yes. */
export class ConsentNeededError extends Error {
  constructor() {
    super('The private model is not available and the cloud has not been allowed.');
    this.name = 'ConsentNeededError';
  }
}
