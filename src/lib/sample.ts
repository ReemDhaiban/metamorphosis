/** Sample butterflies so a new visitor or a judge can see a living garden. Marked as samples. */
import type { EmotionId } from './emotions';
import { newId, type ButterflyRecord } from './store';
import type { TrapId } from './traps';
import { makeDNA } from './wings';

const SAMPLES: {
  thought: string;
  balanced: string;
  trap: TrapId;
  emotions: EmotionId[];
  before: number;
  after: number;
  daysAgo: number;
  hour: number;
}[] = [
  {
    thought: 'Everyone in the meeting thought my idea was stupid.',
    balanced: 'Two people asked follow-up questions, so at least some of them found it worth thinking about.',
    trap: 'mind_reading',
    emotions: ['ashamed', 'anxious'],
    before: 85,
    after: 35,
    daysAgo: 6,
    hour: 21,
  },
  {
    thought: 'If I fail this exam my whole future is ruined.',
    balanced: 'This exam matters, but one result has never decided everything for me. I can retake it if I need to.',
    trap: 'catastrophizing',
    emotions: ['afraid', 'overwhelmed'],
    before: 90,
    after: 40,
    daysAgo: 5,
    hour: 23,
  },
  {
    thought: 'I should be further along by now.',
    balanced: 'I wish I were further along, and I have also learned a lot this year that I did not know before.',
    trap: 'should_statements',
    emotions: ['frustrated', 'sad'],
    before: 75,
    after: 45,
    daysAgo: 4,
    hour: 8,
  },
  {
    thought: 'She did not text back, she must be angry with me.',
    balanced: 'She is often busy at work. If something is wrong, I can ask her instead of guessing.',
    trap: 'mind_reading',
    emotions: ['anxious', 'lonely'],
    before: 70,
    after: 20,
    daysAgo: 3,
    hour: 22,
  },
  {
    thought: 'I burned dinner again, I am such a failure.',
    balanced: 'I burned dinner, which is annoying. It says something about one evening, not about who I am.',
    trap: 'labeling',
    emotions: ['ashamed', 'frustrated'],
    before: 60,
    after: 15,
    daysAgo: 2,
    hour: 19,
  },
  {
    thought: 'I never finish anything I start.',
    balanced: 'I have finished things before, like my degree. Some projects stall, and that is normal.',
    trap: 'overgeneralizing',
    emotions: ['hopeless', 'sad'],
    before: 80,
    after: 30,
    daysAgo: 1,
    hour: 23,
  },
  {
    thought: 'The team project went badly and it is all my fault.',
    balanced: 'I missed one deadline, and the brief also changed twice. It was a team result, not mine alone.',
    trap: 'personalizing',
    emotions: ['guilty', 'anxious'],
    before: 85,
    after: 40,
    daysAgo: 1,
    hour: 14,
  },
];

export function sampleGarden(now = Date.now()): ButterflyRecord[] {
  return SAMPLES.map((s) => {
    const d = new Date(now - s.daysAgo * 86400000);
    d.setHours(s.hour, 12, 0, 0);
    return {
      id: newId(),
      createdAt: d.getTime(),
      thought: s.thought,
      trap: s.trap,
      traps: [s.trap],
      emotions: s.emotions,
      beliefBefore: s.before,
      beliefAfter: s.after,
      questions: [],
      answers: [],
      balanced: s.balanced,
      dna: makeDNA({ thought: s.thought, trap: s.trap, emotions: s.emotions, beliefBefore: s.before, beliefAfter: s.after }),
      sources: {},
      sample: true,
    };
  });
}
