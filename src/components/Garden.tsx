import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAnimate, useReducedMotion } from 'motion/react';
import type { ButterflyRecord } from '../lib/store';
import { rng } from '../lib/wings';
import { Butterfly } from './Butterfly';

interface Size {
  w: number;
  h: number;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** Where a butterfly rests when motion is reduced: on one of the flowers. */
function restSpot(index: number, total: number) {
  const x = 0.1 + ((index + 0.5) / Math.max(total, 1)) * 0.8;
  const y = 0.62 + ((index * 37) % 10) / 100;
  return { x, y };
}

function FlyingButterfly({
  b,
  index,
  total,
  area,
  isNew,
  onOpen,
}: {
  b: ButterflyRecord;
  index: number;
  total: number;
  area: Size;
  isNew: boolean;
  onOpen: (b: ButterflyRecord) => void;
}) {
  const [scope, animate] = useAnimate<HTMLButtonElement>();
  const reduce = useReducedMotion();
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const base = Math.round(Math.min(92, Math.max(54, area.w / 16)) * b.dna.size);

  useEffect(() => {
    if (!scope.current || !area.w) return;
    const r = rng(b.dna.seed + 11);
    const minX = 0.04 * area.w;
    const maxX = area.w - base - 0.04 * area.w;
    const minY = 0.1 * area.h;
    const maxY = area.h * 0.7 - base;
    if (reduce) {
      const s = restSpot(index, total);
      scope.current.style.transform = `translate(${s.x * (area.w - base)}px, ${s.y * area.h - base}px)`;
      return;
    }
    const pts = Array.from({ length: 6 }, () => ({
      x: minX + r() * Math.max(1, maxX - minX),
      y: minY + r() * Math.max(1, maxY - minY),
    }));
    pts.push(pts[0]);
    controls.current = animate(
      scope.current,
      {
        x: pts.map((p) => p.x),
        y: pts.map((p) => p.y),
        rotate: pts.map((_, i) => (i % 2 ? 7 : -7)),
      },
      { duration: 26 + r() * 18, repeat: Infinity, ease: 'easeInOut', delay: -r() * 20 },
    );
    return () => controls.current?.stop();
  }, [area.w, area.h, reduce, base, b.dna.seed, index, total, animate, scope]);

  const label = `Butterfly from ${dateFmt.format(b.createdAt)}: ${b.balanced}`;

  return (
    <button
      ref={scope}
      type="button"
      className={`garden-butterfly${isNew ? ' is-new' : ''}`}
      aria-label={label}
      title="Open this butterfly"
      onClick={() => onOpen(b)}
      onPointerEnter={() => controls.current?.pause()}
      onPointerLeave={() => controls.current?.play()}
      onFocus={() => controls.current?.pause()}
      onBlur={() => controls.current?.play()}
    >
      <Butterfly dna={b.dna} width={base} beat={0.5 + (b.dna.seed % 5) * 0.05} />
    </button>
  );
}

/** Hills and flowers along the bottom; each butterfly adds a flower in its colour. */
function Meadow({ butterflies }: { butterflies: ButterflyRecord[] }) {
  const flowers = useMemo(() => {
    const base = ['#F6A9BB', '#FFD47E', '#FFFFFF', '#B8D6F2', '#F9BC92', '#F6A9BB', '#FFFFFF'];
    const colours = [...base, ...butterflies.slice(-28).map((b) => b.dna.primary)];
    const r = rng(42);
    return colours.map((c, i) => ({
      x: 2 + ((i * 61) % 96) + r() * 2,
      h: 30 + r() * 46,
      bend: (r() - 0.5) * 14,
      size: 5 + r() * 4,
      c,
      own: i >= base.length,
    }));
  }, [butterflies]);

  return (
    <div className="meadow-wrap" aria-hidden="true">
      <svg className="meadow" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path d="M0,20 C14,11 30,15 46,12 C64,9 82,17 100,10 L100,40 L0,40 Z" fill="#D7EBCB" />
        <path d="M0,26 C18,21 32,27 50,22 C68,18 84,25 100,21 L100,40 L0,40 Z" fill="#BEDDAE" />
      </svg>
      <div className="flowers">
        {flowers.map((f, i) => (
          <svg key={i} viewBox="-16 -100 32 100" style={{ left: `${f.x}%` }}>
            <path
              d={`M0,0 Q${f.bend},${-f.h / 2} ${f.bend / 2},${-f.h}`}
              stroke="#7DB274"
              strokeWidth={1.6}
              fill="none"
            />
            <path d={`M0,-8 Q${f.bend / 2 + 6},${-f.h / 3} ${f.bend / 2 + 8},${-f.h / 3 - 4}`} stroke="#7DB274" strokeWidth={1.4} fill="none" />
            <g transform={`translate(${f.bend / 2} ${-f.h})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse
                  key={a}
                  cx={0}
                  cy={-f.size * 0.55}
                  rx={f.size * 0.4}
                  ry={f.size * 0.62}
                  fill={f.c}
                  stroke={f.c === '#FFFFFF' ? '#E7DCD6' : 'none'}
                  strokeWidth={0.6}
                  transform={`rotate(${a})`}
                />
              ))}
              <circle r={f.size * 0.3} fill={f.own ? '#FFF4C7' : '#FFC94D'} />
            </g>
          </svg>
        ))}
      </div>
      <svg className="meadow front" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path d="M0,32 C20,28 40,33 60,30 C78,27 90,31 100,29 L100,40 L0,40 Z" fill="#A3CF92" />
      </svg>
    </div>
  );
}

const CLOUDS = [
  { x: 8, y: 9, s: 1 },
  { x: 62, y: 5, s: 1.3 },
  { x: 80, y: 20, s: 0.8 },
  { x: 30, y: 24, s: 0.7 },
];

function Clouds() {
  return (
    <div className="clouds" aria-hidden="true">
      {CLOUDS.map((c, i) => (
        <svg
          key={i}
          viewBox="0 0 120 50"
          style={{ left: `${c.x}%`, top: `${c.y}%`, width: `${c.s * 15}vw` }}
        >
          <path
            d="M14,44 C2,44 0,30 12,27 C10,14 28,8 38,17 C44,4 66,2 72,16 C82,8 100,14 98,28 C112,28 116,44 102,44 Z"
            fill="#FFFFFF"
            opacity={0.8}
          />
        </svg>
      ))}
    </div>
  );
}

export function Garden({
  butterflies,
  newId,
  onOpen,
}: {
  butterflies: ButterflyRecord[];
  newId: string | null;
  onOpen: (b: ButterflyRecord) => void;
}) {
  const [ref, area] = useSize<HTMLDivElement>();
  const shown = butterflies.slice(-40);

  return (
    <div className="garden" ref={ref}>
      <div className="sun" aria-hidden="true" />
      <Clouds />
      <Meadow butterflies={butterflies} />
      <div className="flight" role="list" aria-label="Your butterflies">
        {area.w > 0 &&
          shown.map((b, i) => (
            <div role="listitem" key={b.id}>
              <FlyingButterfly
                b={b}
                index={i}
                total={shown.length}
                area={area}
                isNew={b.id === newId}
                onOpen={onOpen}
              />
            </div>
          ))}
      </div>
    </div>
  );
}
