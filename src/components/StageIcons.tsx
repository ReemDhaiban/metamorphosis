/** Small drawn marks for the three stages of a thought. */

export function CaterpillarMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <circle cx={5} cy={14} r={3} />
      <circle cx={10.5} cy={12} r={3} />
      <circle cx={16} cy={13} r={3} />
      <circle cx={20} cy={9.5} r={2.6} />
      <path d="M20.5 7 L21.5 4.5 M19 7 L18 4.7" strokeLinecap="round" />
    </svg>
  );
}

export function CocoonMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M12 2 V5" strokeLinecap="round" />
      <path d="M12 5 C17 6 18 13 15.5 18 C14 21 10 21 8.5 18 C6 13 7 6 12 5 Z" />
      <path d="M8.4 10 C10.5 11 13.5 11 15.6 10 M7.8 14 C10.5 15.2 13.5 15.2 16.2 14" strokeLinecap="round" />
    </svg>
  );
}

export function ButterflyMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <path d="M12 8 C9 3 3 2 2.5 6 C2 9 6 11.5 11 12 C6 12.5 4 16 5.5 18.5 C7 21 10.5 18.5 12 14.5 C13.5 18.5 17 21 18.5 18.5 C20 16 18 12.5 13 12 C18 11.5 22 9 21.5 6 C21 2 15 3 12 8 Z" />
      <path d="M12 8 V17" strokeLinecap="round" />
    </svg>
  );
}
