/** Feelings a heavy thought can carry, and the wing colour each one gives. */

export const EMOTION_IDS = [
  'anxious',
  'sad',
  'angry',
  'ashamed',
  'guilty',
  'afraid',
  'lonely',
  'overwhelmed',
  'frustrated',
  'hopeless',
  'jealous',
] as const;

export type EmotionId = (typeof EMOTION_IDS)[number];

export const EMOTIONS: Record<EmotionId, { label: string; color: string }> = {
  anxious: { label: 'Anxious', color: '#4FBFC4' },
  sad: { label: 'Sad', color: '#5B8DEF' },
  angry: { label: 'Angry', color: '#F07258' },
  ashamed: { label: 'Ashamed', color: '#F29BB5' },
  guilty: { label: 'Guilty', color: '#F2C14E' },
  afraid: { label: 'Afraid', color: '#8DB7DD' },
  lonely: { label: 'Lonely', color: '#8177DC' },
  overwhelmed: { label: 'Overwhelmed', color: '#F59A50' },
  frustrated: { label: 'Frustrated', color: '#D98A63' },
  hopeless: { label: 'Hopeless', color: '#A3A3BE' },
  jealous: { label: 'Jealous', color: '#7CBF69' },
};

export function isEmotionId(value: unknown): value is EmotionId {
  return typeof value === 'string' && (EMOTION_IDS as readonly string[]).includes(value);
}
