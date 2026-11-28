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
  anxious: { label: 'Anxious', color: '#58C2C7' },
  sad: { label: 'Sad', color: '#4E7FD8' },
  angry: { label: 'Angry', color: '#E25B3C' },
  ashamed: { label: 'Ashamed', color: '#E27A97' },
  guilty: { label: 'Guilty', color: '#D9A23A' },
  afraid: { label: 'Afraid', color: '#86AEC0' },
  lonely: { label: 'Lonely', color: '#3A63B8' },
  overwhelmed: { label: 'Overwhelmed', color: '#E88A49' },
  frustrated: { label: 'Frustrated', color: '#D46B59' },
  hopeless: { label: 'Hopeless', color: '#728FA0' },
  jealous: { label: 'Jealous', color: '#6DB26A' },
};

export function isEmotionId(value: unknown): value is EmotionId {
  return typeof value === 'string' && (EMOTION_IDS as readonly string[]).includes(value);
}
