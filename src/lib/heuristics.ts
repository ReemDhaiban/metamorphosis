/**
 * Local, model-free rules. They run instantly while the person types, keep the
 * app useful with no model at all, and act as the first safety layer: crisis
 * language is caught here before any model sees the text.
 */
import type { EmotionId } from './emotions';
import type { TrapId } from './traps';

export interface TrapMatch {
  type: TrapId;
  start: number;
  end: number;
  quote: string;
}

const TRAP_RULES: Record<TrapId, RegExp[]> = {
  catastrophizing: [
    /\b(disaster|catastroph\w*|the worst|worst thing|end of the world|ruin(ed|s)? (everything|my life)|can'?t (handle|cope with) (it|this)|terrible|horrible|unbearable)\b/gi,
  ],
  all_or_nothing: [
    /\b(complete(ly)? (failure|mess|disaster)|total(ly)? (failure|useless|ruined)|ruined everything|nothing (ever )?(works|goes right)|perfect(ly)?|either .{1,30} or nothing)\b/gi,
  ],
  overgeneralizing: [
    /\b(every ?time|always|never|nobody|no one|everyone|everybody|all the time|everything (always|goes))\b/gi,
  ],
  mind_reading: [
    /\b(they|she|he|everyone|people|my \w+) (must |probably |all )?(think|thinks|thought|hate|hates|judge|judges|judging|see|sees) (me|i'?m|that i)\b/gi,
    /\b(hates me|judging me|laughing at me|thinks i'?m|think i'?m|thinks i am)\b/gi,
    /\b(everyone|everybody|they|he|she|people|nobody|my \w+)( \w+){0,3} (thought|think|thinks|knew|know|knows) (that )?(i was|i am|i'?m)\b/gi,
  ],
  fortune_telling: [
    /\b(they|he|she|it|you|we|nobody|no one|people)(?: will|'ll| are going to| is going to) never\b/gi,
    /\b(i'?ll never|i will never|(is|are|it'?s) going to (fail|go wrong|be awful)|i'?m going to (fail|mess|ruin)|won'?t ever|will end up|it will (fail|go wrong)|i'?ll (fail|mess it up|end up alone))\b/gi,
  ],
  should_statements: [/\b(should(n'?t)?|must(n'?t)?|have to|ought to|supposed to)\b/gi],
  labeling: [
    /\bi'?m (such )?(a |an )?(failure|loser|idiot|fraud|burden|disappointment|mess|joke|useless|stupid|worthless|pathetic|hopeless case)\b/gi,
    /\bi am (such )?(a |an )?(failure|loser|idiot|fraud|burden|disappointment|mess|joke|useless|stupid|worthless|pathetic)\b/gi,
  ],
  personalizing: [/\b(my fault|because of me|i ruined|i caused|i made (them|him|her|it)|blame myself)\b/gi],
  emotional_reasoning: [
    /\bi feel (like )?(a |an )?(failure|stupid|worthless|useless|fraud|burden)\b/gi,
    /\bfeels? (like it'?s|true|so it must)\b/gi,
  ],
  discounting_positive: [
    /\b(doesn'?t count|just luck|anyone could (have )?(do|done) (it|that)|not a big deal|only because|they were just being nice)\b/gi,
  ],
};

/** Order matters for overlaps: more specific traps win. */
const PRIORITY: TrapId[] = [
  'labeling',
  'mind_reading',
  'fortune_telling',
  'personalizing',
  'emotional_reasoning',
  'discounting_positive',
  'catastrophizing',
  'all_or_nothing',
  'should_statements',
  'overgeneralizing',
];

export function findTraps(text: string): TrapMatch[] {
  const found: TrapMatch[] = [];
  for (const type of PRIORITY) {
    for (const rule of TRAP_RULES[type]) {
      rule.lastIndex = 0;
      for (const m of text.matchAll(rule)) {
        const start = m.index ?? 0;
        const end = start + m[0].length;
        if (found.some((f) => start < f.end && end > f.start)) continue;
        found.push({ type, start, end, quote: m[0] });
      }
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Traps ranked by how many times they appear, then by priority. */
export function rankTraps(matches: TrapMatch[]): TrapId[] {
  const counts = new Map<TrapId, number>();
  for (const m of matches) counts.set(m.type, (counts.get(m.type) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || PRIORITY.indexOf(a[0]) - PRIORITY.indexOf(b[0]))
    .map(([t]) => t);
}

const EMOTION_RULES: Record<EmotionId, RegExp> = {
  anxious: /\b(anxious|anxiety|nervous|worried|worry|panic\w*|on edge|stress(ed)?)\b/i,
  sad: /\b(sad|down|cry(ing)?|cried|upset|heartbroken|miserable|low)\b/i,
  angry: /\b(angry|furious|mad at|rage|pissed|hate (it|this|them))\b/i,
  ashamed: /\b(ashamed|shame|embarrass\w*|humiliat\w*|stupid|idiot|fraud)\b/i,
  guilty: /\b(guilty|guilt|my fault|sorry|let (them|her|him|everyone) down)\b/i,
  afraid: /\b(afraid|scared|terrified|fear|frightened)\b/i,
  lonely: /\b(lonely|alone|isolated|left out|no friends|nobody (cares|likes))\b/i,
  overwhelmed: /\b(overwhelm\w*|too much|can'?t keep up|drowning|swamped|burn(ed|t)? out)\b/i,
  frustrated: /\b(frustrat\w*|annoyed|fed up|irritated|stuck)\b/i,
  hopeless: /\b(hopeless|pointless|no point|give up|never get better|what'?s the point)\b/i,
  jealous: /\b(jealous|envy|envious|better than me|everyone else has)\b/i,
};

export function findEmotions(text: string): EmotionId[] {
  return (Object.keys(EMOTION_RULES) as EmotionId[]).filter((e) => EMOTION_RULES[e].test(text));
}

/**
 * Crisis language. When this matches, no model is called and the person is
 * shown real support instead. Kept deliberately broad: a false positive costs a
 * gentle screen; a false negative could cost much more.
 */
const CRISIS =
  /\b(kill(ing)? myself|end(ing)? (my|it all|my own) (life|all)?|end it all|suicid\w*|want(ed)? to die|wish i (was|were) dead|better off (dead|without me)|don'?t want to (live|be alive|exist)|no reason to live|hurt(ing)? myself|self[- ]?harm|cut(ting)? myself|take my (own )?life|not be here anymore)\b/i;

export function looksLikeCrisis(text: string): boolean {
  return CRISIS.test(text);
}
