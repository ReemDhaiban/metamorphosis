import { forwardRef, useId, type CSSProperties } from 'react';
import { rng, type WingDNA } from '../lib/wings';

/**
 * A flat, cel-shaded butterfly seen from above, in the garden's anime style:
 * a thick dark border, one shade and one light tone, glowing tip spots.
 * Wing colour comes from the first feeling, the pattern from the thinking trap
 * (drawn in the second feeling's colour), the size is set by the caller.
 */

const INK = '#1A1030';
const PALE = '#FFF6FB';
const STREAK = '#C8A6F7';
const STREAK_2 = '#F6B3E3';
const GLOW = '#FFD6F5';

// Right wings, hinged at x = 0 (the body axis). Head points to -y.
const FORE = 'M0,-4 C10,-20 30,-38 50,-42 C56,-43 60,-38 58,-32 C55,-22 50,-10 42,-2 C30,1 14,1 0,0 Z';
const HIND = 'M0,1 C16,-1 36,2 44,10 C50,18 46,32 34,38 C24,42 12,38 6,28 C2,20 0,10 0,5 Z';
// The coloured part: the same outline shrunk toward the body, leaving a border
// that is thickest at the wing tips.
const FORE_IN = 'translate(1.1 -1.6) scale(0.82)';
const HIND_IN = 'translate(1.1 1.4) scale(0.82)';
const FORE_SHADE = 'M-2,-5 C14,-8 34,-16 62,-26 L62,12 L-2,12 Z';
const FORE_LIGHT = 'M-2,-13 C16,-22 34,-34 62,-47 L62,-60 L-2,-60 Z';
const HIND_SHADE = 'M-2,22 C12,30 30,31 52,22 L52,50 L-2,50 Z';
const SPOTS: [number, number, number][] = [
  [51.5, -37, 2.3],
  [55.4, -29.5, 2],
  [46, -38.6, 1.4],
];

function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const A = hex(a);
  const B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** The trap's pattern, flat shapes in the second colour (drawn at the old 100-unit scale, then shrunk). */
function Pattern({ dna }: { dna: WingDNA }) {
  const s = dna.secondary;
  const body = (() => {
    switch (dna.pattern) {
      case 'eyespots':
        return (
          <g>
            <circle cx={64} cy={-50} r={11} fill={s} />
            <circle cx={64} cy={-50} r={6} fill={INK} />
            <circle cx={66} cy={-52} r={2.2} fill={PALE} />
            <circle cx={50} cy={40} r={11} fill={s} />
            <circle cx={50} cy={40} r={6} fill={INK} />
            <circle cx={52} cy={38} r={2.2} fill={PALE} />
          </g>
        );
      case 'split':
        return <path d="M46,-90 L120,-90 L120,90 L36,90 Z" fill={s} />;
      case 'speckles': {
        const r = rng(dna.seed);
        return (
          <g>
            {Array.from({ length: 22 }, (_, i) => (
              <circle key={i} cx={14 + r() * 70} cy={-62 + r() * 120} r={2.2 + r() * 2} fill={i % 3 === 0 ? PALE : s} />
            ))}
          </g>
        );
      }
      case 'dots':
        return (
          <g>
            {[[70, -60], [78, -46], [74, -32], [58, 50], [44, 58], [30, 56]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={4.6} fill={i % 2 ? s : PALE} />
            ))}
          </g>
        );
      case 'chevrons':
        return (
          <g fill="none" stroke={s} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round">
            <path d="M22,-30 L34,-44 L46,-30 L58,-44 L70,-30" />
            <path d="M16,24 L28,14 L40,24 L52,14" />
          </g>
        );
      case 'bars':
        return (
          <g stroke={s} strokeWidth={9} strokeLinecap="round">
            <line x1={24} y1={-22} x2={56} y2={-62} />
            <line x1={46} y1={-12} x2={80} y2={-52} />
            <line x1={18} y1={20} x2={48} y2={52} />
          </g>
        );
      case 'veins':
        return (
          <g fill="none" stroke={s} strokeWidth={5} strokeLinecap="round">
            <path d="M3,-2 Q40,-22 74,-54" />
            <path d="M3,-2 Q40,-10 84,-30" />
            <path d="M3,4 Q26,22 46,52" />
            <path d="M3,4 Q34,14 62,30" />
          </g>
        );
      case 'eye':
        return (
          <g>
            <circle cx={44} cy={36} r={15} fill={s} />
            <circle cx={44} cy={36} r={9} fill={INK} />
            <circle cx={47} cy={33} r={3.4} fill={PALE} />
          </g>
        );
      case 'band':
        return (
          <g fill="none" stroke={s} strokeLinecap="round">
            <path d="M12,-22 C40,-42 62,-48 92,-58" strokeWidth={14} />
            <path d="M10,16 C28,26 44,34 62,46" strokeWidth={11} />
          </g>
        );
      case 'scallop':
        return (
          <g>
            {[[84, -56], [86, -40], [78, -24], [62, 44], [48, 58], [32, 60]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={6} fill={i % 2 ? PALE : s} />
            ))}
          </g>
        );
    }
  })();
  return <g transform="scale(0.6)">{body}</g>;
}

interface Props {
  dna: WingDNA;
  /** Rendered width in px. */
  width?: number;
  /** CSS wingbeats. Turn off when a parent drives the wings itself. */
  flapping?: boolean;
  /** Seconds per wingbeat. */
  beat?: number;
  className?: string;
  style?: CSSProperties;
  label?: string;
}

export const Butterfly = forwardRef<SVGSVGElement, Props>(function Butterfly(
  { dna, width = 120, flapping = true, beat, className, style, label },
  ref,
) {
  const uid = useId().replace(/:/g, '');
  const wing = dna.primary;
  const shade = mix(wing, INK, 0.22);
  const light = mix(wing, '#ffffff', 0.45);
  // calm by default: about two wingbeats a second
  const flapStyle = {
    '--beat': `${beat ?? 0.44 + (dna.seed % 7) * 0.03}s`,
    '--delay': `-${((dna.seed % 97) / 97).toFixed(2)}s`,
  } as CSSProperties;

  const art = (
    <>
      <path d={HIND} fill={INK} />
      <g clipPath={`url(#${uid}-h)`}>
        <rect x={-2} y={-4} width={56} height={50} fill={wing} />
        <path d={HIND_SHADE} fill={shade} />
        <Pattern dna={dna} />
        <path d="M2,5 C9,9 13,14 16,21" fill="none" stroke={STREAK_2} strokeWidth={3.4} strokeLinecap="round" />
      </g>
      <path d={HIND} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      <path d={FORE} fill={INK} />
      <g clipPath={`url(#${uid}-f)`}>
        <rect x={-2} y={-50} width={64} height={56} fill={wing} />
        <path d={FORE_SHADE} fill={shade} />
        <path d={FORE_LIGHT} fill={light} />
        <Pattern dna={dna} />
        <path d="M2,-5 C10,-10 17,-14 26,-18" fill="none" stroke={STREAK} strokeWidth={3.8} strokeLinecap="round" />
      </g>
      <path d={FORE} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      {SPOTS.map(([x, y, r]) => (
        <g key={`${x}`}>
          <circle cx={x} cy={y} r={r * 3} fill={`url(#${uid}-g)`} />
          <circle cx={x} cy={y} r={r} fill="#FFFFFF" />
        </g>
      ))}
    </>
  );

  return (
    <svg
      ref={ref}
      viewBox="-66 -50 132 96"
      width={width}
      height={Math.round(width * 0.727)}
      className={['butterfly', flapping ? 'is-flapping' : '', className].filter(Boolean).join(' ')}
      style={{ ...flapStyle, ...style }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <radialGradient id={`${uid}-g`}>
          <stop offset="0" stopColor={GLOW} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={GLOW} stopOpacity="0.45" />
          <stop offset="1" stopColor={GLOW} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}-f`}>
          <path d={FORE} transform={FORE_IN} />
        </clipPath>
        <clipPath id={`${uid}-h`}>
          <path d={HIND} transform={HIND_IN} />
        </clipPath>
      </defs>
      <g className="wing wing-right">{art}</g>
      <g transform="scale(-1 1)">
        <g className="wing wing-left">{art}</g>
      </g>
      <g className="body">
        <path d="M-1,-12 C-3,-17 -5,-21 -8,-24" stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <path d="M1,-12 C3,-17 5,-21 8,-24" stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <circle cx={-8.2} cy={-24.4} r={1.5} fill={INK} />
        <circle cx={8.2} cy={-24.4} r={1.5} fill={INK} />
        <ellipse cx={0} cy={8} rx={2.3} ry={13} fill="#2B1747" stroke={INK} strokeWidth={1} />
        <ellipse cx={0} cy={-4} rx={3.2} ry={5.2} fill="#2B1747" stroke={INK} strokeWidth={1} />
        <circle cx={0} cy={-11} r={2.7} fill="#2B1747" stroke={INK} strokeWidth={1} />
      </g>
    </svg>
  );
});
