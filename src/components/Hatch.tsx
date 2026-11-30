import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { ButterflyRecord } from '../lib/store';
import { Butterfly } from './Butterfly';

/**
 * The one authored moment: the heavy thought's own letters open up
 * (condensed and heavy to wide and light), the cocoon gives way, and the
 * butterfly unfolds and flies into the garden.
 */
export function Hatch({ b, onFinish }: { b: ButterflyRecord; onFinish: () => void }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    if (reduce) {
      const t = window.setTimeout(onFinish, 900);
      return () => window.clearTimeout(t);
    }
    const timers = [
      window.setTimeout(() => setPhase(1), 250),
      window.setTimeout(() => setPhase(2), 1700),
      window.setTimeout(() => setPhase(3), 3300),
      window.setTimeout(onFinish, 4600),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduce, onFinish]);

  const width = Math.round(190 * b.dna.size);

  return (
    <div className="hatch" role="status" aria-live="polite">
      <p className="sr-only">Your butterfly is joining the garden.</p>
      <div className="hatch-stage">
        <p className={`hatch-text${phase >= 1 ? ' is-open' : ''}${phase >= 2 ? ' is-gone' : ''}`} aria-hidden="true">
          {b.thought}
        </p>
        <motion.p
          className="hatch-balanced"
          initial={{ opacity: 0, y: 10 }}
          animate={phase >= 2 ? { opacity: phase >= 3 ? 0 : 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {b.balanced}
        </motion.p>
        <motion.div
          className="hatch-wings"
          initial={{ scaleX: 0.05, scaleY: 0.4, opacity: 0, y: 40 }}
          animate={
            phase === 0
              ? { scaleX: 0.05, scaleY: 0.4, opacity: 0, y: 40 }
              : phase === 1
                ? { scaleX: 0.2, scaleY: 0.8, opacity: 1, y: 20 }
                : phase === 2
                  ? { scaleX: 1, scaleY: 1, opacity: 1, y: 0 }
                  : { scaleX: 0.7, scaleY: 0.7, opacity: 0, y: -420, x: 160, rotate: 18 }
          }
          transition={
            phase === 2
              ? { type: 'spring', stiffness: 90, damping: 9 }
              : phase === 3
                ? // Wait for the words to fade before flying up past them.
                  { duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }
                : { duration: 0.9, ease: [0.16, 1, 0.3, 1] }
          }
        >
          <Butterfly dna={b.dna} width={width} flapping={phase >= 2} beat={0.36} />
        </motion.div>
      </div>
    </div>
  );
}
