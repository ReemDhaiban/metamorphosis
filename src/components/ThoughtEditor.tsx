import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { NoticedTrap } from '../lib/ai/types';
import type { WingDNA } from '../lib/wings';
import { Butterfly } from './Butterfly';

interface Range {
  start: number;
  end: number;
  first: boolean;
}

function rangesFor(text: string, traps: NoticedTrap[]): Range[] {
  const lower = text.toLowerCase();
  const out: Range[] = [];
  traps.forEach((t, ti) => {
    const q = t.quote.trim().toLowerCase();
    if (q.length < 2) return;
    let from = 0;
    let i: number;
    while ((i = lower.indexOf(q, from)) !== -1) {
      const r = { start: i, end: i + q.length, first: ti === 0 };
      if (!out.some((o) => r.start < o.end && r.end > o.start)) out.push(r);
      from = i + q.length;
    }
  });
  return out.sort((a, b) => a.start - b.start);
}

const GUIDE: WingDNA = {
  primary: '#4FC3F7',
  secondary: '#C8A6F7',
  pattern: 'dots',
  shape: 0,
  size: 1,
  seed: 3,
};

/**
 * A textarea with a mirror behind it, so the words that show a thinking trap
 * can be underlined while the person types, and a small guide butterfly can
 * land on them.
 */
export function ThoughtEditor({
  value,
  onChange,
  traps,
  placeholder,
  id,
  describedBy,
  labelledBy,
}: {
  value: string;
  onChange: (v: string) => void;
  traps: NoticedTrap[];
  placeholder: string;
  id: string;
  describedBy?: string;
  labelledBy?: string;
}) {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; landed: boolean }>({ x: 0, y: 0, landed: false });
  const ranges = useMemo(() => rangesFor(value, traps), [value, traps]);

  const parts = useMemo(() => {
    const nodes: { text: string; mark?: Range }[] = [];
    let at = 0;
    for (const r of ranges) {
      if (r.start > at) nodes.push({ text: value.slice(at, r.start) });
      nodes.push({ text: value.slice(r.start, r.end), mark: r });
      at = r.end;
    }
    nodes.push({ text: value.slice(at) + '\n' });
    return nodes;
  }, [value, ranges]);

  useLayoutEffect(() => {
    const m = mirror.current?.querySelector('mark[data-first="true"]') ?? mirror.current?.querySelector('mark');
    if (!wrap.current) return;
    const box = wrap.current.getBoundingClientRect();
    if (!m) {
      setPos({ x: box.width - 40, y: -12, landed: false });
      return;
    }
    const rects = (m as HTMLElement).getClientRects();
    const r = rects[0] ?? m.getBoundingClientRect();
    setPos({ x: r.left - box.left + Math.min(r.width, 160) / 2, y: r.top - box.top, landed: true });
  }, [parts]);

  return (
    <div className="thought-editor" ref={wrap}>
      <div className="thought-mirror" ref={mirror} aria-hidden="true">
        {parts.map((p, i) =>
          p.mark ? (
            <mark key={i} data-first={p.mark.first ? 'true' : undefined}>
              {p.text}
            </mark>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </div>
      <textarea
        id={id}
        className="thought-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        maxLength={600}
      />
      <motion.div
        className="guide"
        aria-hidden="true"
        initial={false}
        animate={{ x: pos.x - 26, y: pos.y - 34, rotate: pos.landed ? -6 : 8, opacity: pos.landed ? 1 : 0.8 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 14 }}
      >
        <Butterfly dna={GUIDE} width={52} beat={pos.landed ? 0.9 : 0.35} />
      </motion.div>
    </div>
  );
}
