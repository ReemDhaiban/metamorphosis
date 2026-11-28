/**
 * Thinking traps (cognitive distortions) used in CBT, and the wing
 * pattern each one leaves on the butterfly it turns into.
 */

export const TRAP_IDS = [
  'catastrophizing',
  'all_or_nothing',
  'overgeneralizing',
  'mind_reading',
  'fortune_telling',
  'should_statements',
  'labeling',
  'personalizing',
  'emotional_reasoning',
  'discounting_positive',
] as const;

export type TrapId = (typeof TRAP_IDS)[number];

export type WingPattern =
  | 'eyespots'
  | 'split'
  | 'speckles'
  | 'dots'
  | 'chevrons'
  | 'bars'
  | 'veins'
  | 'eye'
  | 'band'
  | 'scallop';

export interface TrapInfo {
  label: string;
  /** One plain sentence a person can recognise themselves in. */
  explain: string;
  pattern: WingPattern;
  /** Fallback cocoon questions when no model is available. */
  questions: [string, string, string];
}

export const TRAPS: Record<TrapId, TrapInfo> = {
  catastrophizing: {
    label: 'Catastrophizing',
    explain: 'Treating the worst possible outcome as the likely one.',
    pattern: 'eyespots',
    questions: [
      'What is the worst that could happen, and how likely is it really?',
      'What is the most likely outcome?',
      'If the worst did happen, how would you get through it?',
    ],
  },
  all_or_nothing: {
    label: 'All-or-nothing thinking',
    explain: 'Seeing only two options, with nothing in between.',
    pattern: 'split',
    questions: [
      'Is there a middle ground between total success and total failure here?',
      'What went partly right?',
      'How would you rate this from 0 to 10 instead of pass or fail?',
    ],
  },
  overgeneralizing: {
    label: 'Overgeneralizing',
    explain: 'Turning one event into a pattern that never ends.',
    pattern: 'speckles',
    questions: [
      'Can you remember a time when this did not happen?',
      'Is this one event, or truly every time?',
      'What would be a more exact way to describe what happened?',
    ],
  },
  mind_reading: {
    label: 'Mind reading',
    explain: 'Assuming you know what other people think of you.',
    pattern: 'dots',
    questions: [
      'What do you actually know about what they think?',
      'What else might explain how they acted?',
      'How could you find out instead of guessing?',
    ],
  },
  fortune_telling: {
    label: 'Fortune telling',
    explain: 'Predicting the future as if it were already decided.',
    pattern: 'chevrons',
    questions: [
      'What evidence do you have that this will happen?',
      'Have your predictions like this come true before?',
      'What are two other ways this could turn out?',
    ],
  },
  should_statements: {
    label: 'Should statements',
    explain: 'Holding yourself to rigid rules about how things must be.',
    pattern: 'bars',
    questions: [
      'Who made this rule, and is it fair?',
      'What would change if you said "I would like to" instead of "I should"?',
      'Would you hold a friend to this same rule?',
    ],
  },
  labeling: {
    label: 'Labeling',
    explain: 'Defining your whole self by one mistake or moment.',
    pattern: 'veins',
    questions: [
      'Does one moment really define who you are?',
      'What would someone who cares about you call you instead?',
      'What did you do, rather than what are you?',
    ],
  },
  personalizing: {
    label: 'Personalizing',
    explain: 'Blaming yourself for things that were not only in your control.',
    pattern: 'eye',
    questions: [
      'What other people or circumstances played a part?',
      'How much of this was truly in your control?',
      'Would you blame a friend this much in the same spot?',
    ],
  },
  emotional_reasoning: {
    label: 'Emotional reasoning',
    explain: 'Believing something is true because it feels true.',
    pattern: 'band',
    questions: [
      'What are the facts, apart from the feeling?',
      'Have you felt this way before when it turned out not to be true?',
      'If the feeling were quieter, what would you conclude?',
    ],
  },
  discounting_positive: {
    label: 'Discounting the positive',
    explain: 'Deciding that the good things do not count.',
    pattern: 'scallop',
    questions: [
      'What good thing are you leaving out?',
      'If a friend did this, would you say it counts?',
      'What would it mean to give yourself credit here?',
    ],
  },
};

export function isTrapId(value: unknown): value is TrapId {
  return typeof value === 'string' && (TRAP_IDS as readonly string[]).includes(value);
}
