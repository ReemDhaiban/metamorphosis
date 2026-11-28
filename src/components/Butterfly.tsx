import { useId, type CSSProperties } from 'react';
import { rng, type WingDNA } from '../lib/wings';

const NIGHT = '#2F3E37';
const PALE = '#FFF9EC';

const FOREWING = [
  'M3,-4 C14,-50 60,-78 88,-62 C104,-52 96,-18 74,-6 C52,4 22,4 3,2 Z',
  'M3,-4 C20,-46 70,-80 97,-74 C94,-44 80,-14 62,-4 C42,4 20,4 3,2 Z',
  'M3,-4 C18,-48 64,-76 92,-66 C98,-40 86,-14 66,-4 C44,4 20,4 3,2 Z',
];

const HINDWING = [
  'M3,4 C30,2 70,12 72,38 C74,62 46,70 28,58 C14,48 6,28 3,8 Z',
  'M3,4 C26,4 60,14 62,34 C64,52 42,58 26,48 C14,40 6,24 3,8 Z',
  'M3,4 C30,4 62,14 62,34 C62,46 56,52 60,74 C52,76 46,66 40,56 C26,58 10,40 3,8 Z',
];

/** Points near the outer margin of the wings, for edge patterns. */
const MARGIN = [
  [84, -60],
  [92, -46],
  [88, -30],
  [78, -15],
  [66, 40],
  [60, 53],
  [46, 60],
  [30, 56],
];

function Pattern({ dna }: { dna: WingDNA }) {
  const s = dna.secondary;
  switch (dna.pattern) {
    case 'eyespots':
      return (
        <g>
          <circle cx={66} cy={-46} r={13} fill={s} />
          <circle cx={66} cy={-46} r={7.5} fill={NIGHT} />
          <circle cx={68} cy={-48} r={2.6} fill={PALE} />
          <circle cx={46} cy={38} r={10} fill={s} />
          <circle cx={46} cy={38} r={5.5} fill={NIGHT} />
          <circle cx={47.5} cy={36.5} r={2} fill={PALE} />
        </g>
      );
    case 'split':
      return (
        <g>
          <path d="M52,-90 L120,-90 L120,90 L40,90 Z" fill={s} opacity={0.92} />
          <path d="M52,-90 L40,90" stroke={NIGHT} strokeWidth={2.5} opacity={0.5} />
        </g>
      );
    case 'speckles': {
      const r = rng(dna.seed);
      return (
        <g>
          {Array.from({ length: 34 }, (_, i) => (
            <circle
              key={i}
              cx={10 + r() * 85}
              cy={-70 + r() * 135}
              r={1.4 + r() * 2.2}
              fill={i % 3 === 0 ? PALE : s}
              opacity={0.95}
            />
          ))}
        </g>
      );
    }
    case 'dots':
      return (
        <g>
          {MARGIN.map(([x, y], i) => (
            <circle key={i} cx={x - 6} cy={y + (y < 0 ? 4 : -4)} r={4.2} fill={i % 2 ? s : PALE} />
          ))}
        </g>
      );
    case 'chevrons':
      return (
        <g fill="none" stroke={s} strokeWidth={4.5} strokeLinejoin="round">
          <path d="M18,-26 L30,-40 L42,-26 L54,-40 L66,-26 L78,-40 L90,-26" />
          <path d="M26,-50 L38,-62 L50,-50 L62,-62 L74,-50 L86,-62" />
          <path d="M14,22 L26,12 L38,22 L50,12 L62,22" />
          <path d="M20,42 L32,32 L44,42 L56,32 L66,42" />
        </g>
      );
    case 'bars':
      return (
        <g stroke={s} strokeWidth={9} strokeLinecap="round">
          <line x1={22} y1={-20} x2={58} y2={-68} />
          <line x1={44} y1={-10} x2={88} y2={-58} />
          <line x1={20} y1={18} x2={54} y2={54} />
        </g>
      );
    case 'veins':
      return (
        <g stroke={NIGHT} strokeWidth={1.6} opacity={0.55} fill="none">
          {MARGIN.map(([x, y], i) => (
            <path key={i} d={`M3,0 Q${x * 0.5},${y * 0.35} ${x},${y}`} />
          ))}
          <path d="M3,0 Q40,-20 70,-40" stroke={s} strokeWidth={5} opacity={0.9} />
          <path d="M3,4 Q30,20 50,44" stroke={s} strokeWidth={5} opacity={0.9} />
        </g>
      );
    case 'eye':
      return (
        <g>
          <circle cx={40} cy={34} r={17} fill={s} />
          <circle cx={40} cy={34} r={10.5} fill={NIGHT} />
          <circle cx={43} cy={31} r={4} fill={PALE} />
          <circle cx={70} cy={-42} r={4} fill={PALE} opacity={0.9} />
        </g>
      );
    case 'band':
      return (
        <g fill="none" stroke={s} strokeLinecap="round">
          <path d="M8,-18 C38,-40 66,-44 96,-54" strokeWidth={15} />
          <path d="M8,14 C28,24 46,32 66,44" strokeWidth={12} />
        </g>
      );
    case 'scallop':
      return (
        <g>
          {MARGIN.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6.5} fill={i % 2 ? PALE : s} />
          ))}
        </g>
      );
  }
}

interface Props {
  dna: WingDNA;
  /** Rendered width in px. */
  width?: number;
  flapping?: boolean;
  /** Seconds per wingbeat. */
  beat?: number;
  className?: string;
  style?: CSSProperties;
  label?: string;
}

export function Butterfly({ dna, width = 120, flapping = true, beat, className, style, label }: Props) {
  const uid = useId().replace(/:/g, '');
  const clip = `wing-${uid}`;
  const sheen = `sheen-${uid}`;
  const fore = FOREWING[dna.shape];
  const hind = HINDWING[dna.shape];
  const flapStyle = { '--beat': `${beat ?? 0.42 + (dna.seed % 7) * 0.03}s` } as CSSProperties;

  const wing = (
    <>
      <path d={hind} fill={dna.primary} stroke={NIGHT} strokeWidth={1.8} strokeOpacity={0.85} />
      <path d={fore} fill={dna.primary} stroke={NIGHT} strokeWidth={1.8} strokeOpacity={0.85} />
      <g clipPath={`url(#${clip})`}>
        <Pattern dna={dna} />
        <rect x={0} y={-90} width={110} height={180} fill={`url(#${sheen})`} />
      </g>
      <path d={fore} fill="none" stroke={NIGHT} strokeWidth={1.9} strokeOpacity={0.85} />
      <path d={hind} fill="none" stroke={NIGHT} strokeWidth={1.9} strokeOpacity={0.85} />
    </>
  );

  return (
    <svg
      viewBox="-100 -82 200 164"
      width={width}
      height={width * 0.82}
      className={['butterfly', flapping ? 'is-flapping' : '', className].filter(Boolean).join(' ')}
      style={{ ...flapStyle, ...style }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <path d={fore} />
          <path d={hind} />
        </clipPath>
        <radialGradient id={sheen} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 0) scale(100)">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor={NIGHT} stopOpacity="0.12" />
        </radialGradient>
      </defs>
      <g className="wing wing-right">{wing}</g>
      <g transform="scale(-1 1)">
        <g className="wing wing-left">{wing}</g>
      </g>
      <g className="body">
        <path d="M-1,-30 C-6,-44 -12,-54 -20,-60" stroke={NIGHT} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M1,-30 C6,-44 12,-54 20,-60" stroke={NIGHT} strokeWidth={2} fill="none" strokeLinecap="round" />
        <circle cx={-20} cy={-60} r={2.6} fill={NIGHT} />
        <circle cx={20} cy={-60} r={2.6} fill={NIGHT} />
        <ellipse cx={0} cy={4} rx={4.2} ry={31} fill="#3E4D45" stroke={NIGHT} strokeWidth={1.2} />
        <circle cx={0} cy={-27} r={5.2} fill="#3E4D45" stroke={NIGHT} strokeWidth={1.2} />
      </g>
    </svg>
  );
}
