import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ButterflyRecord } from '../lib/store';
import { init as initSwarm } from '../lib/swarm';
import { Butterfly } from './Butterfly';

/**
 * The garden: the painted background, your butterflies flying around it,
 * and a few wild ones while the garden is still empty.
 *
 * Flight: each butterfly drifts around its own resting spot and moves on to a
 * new one every few seconds, so they stay spread over the garden. Wings beat
 * about twice a second, quick down and slow up, each at its own pace.
 * Tapping the garden scatters the ones nearby; hovering or focusing one holds
 * it still so it is easy to tap.
 */

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const angDiff = (a: number, b: number) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

function makeNoise(seed: number) {
  let s = seed || 1;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
  const table = Array.from({ length: 64 }, () => rand() * 2 - 1);
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return lerp(table[i & 63], table[(i + 1) & 63], u);
  };
}

/** Quick downstroke (folded to open), slower upstroke. */
const DOWN = 0.36;
function wingAt(p: number) {
  if (p < DOWN) {
    const t = p / DOWN;
    return { open: 1 - (1 - t) ** 3, push: Math.sin(Math.PI * t) };
  }
  const t = (p - DOWN) / (1 - DOWN);
  return { open: 0.5 + 0.5 * Math.cos(Math.PI * t), push: 0 };
}

// Where resting spots may be, as fractions of the garden (clear of the top bar and the dock).
const AREA = { left: 0.06, right: 0.94, top: 0.2, bottom: 0.78 };

interface Flyer {
  id: string;
  el: HTMLButtonElement | null;
  wings: SVGGElement[];
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  shown: number;
  phase: number;
  freq: number;
  jitter: number;
  swirl: number;
  home: { x: number; y: number };
  homeTimer: number;
  hold: boolean;
  excite: number;
  noise: (x: number) => number;
  seed: number;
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
  const ref = useRef<HTMLDivElement>(null);
  const flyers = useRef(new Map<string, Flyer>());
  const els = useRef(new Map<string, HTMLButtonElement>());
  const area = useRef({ w: 1, h: 1 });
  const shown = butterflies.slice(-40);
  const sizeFor = (w: number, h: number) => clamp(Math.min(w, h) * 0.11, 58, 96);
  const [base, setBase] = useState(() => sizeFor(window.innerWidth, window.innerHeight));

  function pickHome(self: Flyer | null) {
    let best = { x: 0.5, y: 0.5 };
    let bestD = -1;
    for (let k = 0; k < 8; k++) {
      const c = { x: lerp(AREA.left, AREA.right, Math.random()), y: lerp(AREA.top, AREA.bottom, Math.random()) };
      let d = Infinity;
      for (const o of flyers.current.values()) {
        if (o === self) continue;
        d = Math.min(d, Math.hypot((c.x - o.home.x) * area.current.w, (c.y - o.home.y) * area.current.h));
      }
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  // keep one Flyer per shown butterfly
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) area.current = { w: el.clientWidth, h: el.clientHeight };
    const map = flyers.current;
    const ids = new Set(shown.map((b) => b.id));
    for (const id of [...map.keys()]) if (!ids.has(id)) map.delete(id);
    for (const b of shown) {
      if (map.has(b.id)) continue;
      const f: Flyer = {
        id: b.id,
        el: null,
        wings: [],
        size: b.dna.size,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        heading: Math.random() * TAU,
        shown: 0,
        phase: Math.random(),
        freq: lerp(1.6, 2.25, ((b.dna.seed % 1000) / 1000)),
        jitter: 1,
        swirl: b.dna.seed % 2 ? 1 : -1,
        home: { x: 0.5, y: 0.5 },
        homeTimer: lerp(2, 7, Math.random()),
        hold: false,
        excite: 0,
        noise: makeNoise(b.dna.seed + 5),
        seed: (b.dna.seed % 1000) / 10,
      };
      f.home = pickHome(f);
      f.x = f.home.x * area.current.w + (Math.random() - 0.5) * 80;
      f.y = f.home.y * area.current.h + (Math.random() - 0.5) * 80;
      f.shown = f.heading;
      map.set(b.id, f);
    }
  });

  // the flight loop
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let last = 0;
    let clock = 0;
    const tap = { x: 0, y: 0, until: 0 };

    const ro = new ResizeObserver(() => {
      const pw = area.current.w;
      const ph = area.current.h;
      area.current = { w: root.clientWidth, h: root.clientHeight };
      setBase(sizeFor(area.current.w, area.current.h));
      for (const f of flyers.current.values()) {
        f.x *= area.current.w / pw;
        f.y *= area.current.h / ph;
      }
    });
    ro.observe(root);

    // tapping the garden (not a butterfly) scatters the ones nearby
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest?.('.garden-butterfly, button, a, input, textarea, dialog')) return;
      const r = root.getBoundingClientRect();
      tap.x = e.clientX - r.left;
      tap.y = e.clientY - r.top;
      tap.until = performance.now() + 700;
    };
    window.addEventListener('pointerdown', onDown, { passive: true });

    function frame(t: number) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      clock += dt;
      const reduced = reduceMQ.matches;
      const W = area.current.w;
      const H = area.current.h;
      const tapping = t < tap.until;

      const base = sizeFor(W, H);
      for (const f of flyers.current.values()) {
        const el = els.current.get(f.id);
        if (!el) continue;
        if (f.el !== el) {
          f.el = el;
          f.wings = Array.from(el.querySelectorAll<SVGGElement>('.wing'));
        }
        const span = base * f.size;
        const maxV = span * 0.5 * (reduced ? 0.25 : 1) * (1 + f.excite * 1.4);

        let dir = Math.atan2(f.vy, f.vx) + f.noise(clock * 0.55 + f.seed) * 1.4 * dt * 6;
        let dx = Math.cos(dir);
        let dy = Math.sin(dir);

        if (!reduced && Math.random() < dt * 0.45) {
          const turn = (Math.random() < 0.5 ? -1 : 1) * lerp(0.4, 1, Math.random());
          dir += turn;
          dx = Math.cos(dir);
          dy = Math.sin(dir);
        }

        f.homeTimer -= dt;
        if (f.homeTimer <= 0) {
          f.home = pickHome(f);
          f.homeTimer = lerp(4, 9, Math.random());
        }
        const tx = f.home.x * W;
        const ty = f.home.y * H;
        const ox = f.x - tx;
        const oy = f.y - ty;
        const d = Math.hypot(ox, oy) || 1;
        const r = span * 2.2;
        const pull = clamp((d - r * 0.25) / r, 0, 2.5);
        dx += (-oy / d) * f.swirl * 0.45 - (ox / d) * pull * 1.6;
        dy += (ox / d) * f.swirl * 0.45 - (oy / d) * pull * 1.6;

        for (const o of flyers.current.values()) {
          if (o === f) continue;
          const ax = f.x - o.x;
          const ay = f.y - o.y;
          const d2 = ax * ax + ay * ay;
          const min = span * 1.1;
          if (d2 < min * min && d2 > 0.01) {
            const dd = Math.sqrt(d2);
            dx += (ax / dd) * (1 - dd / min) * 1.4;
            dy += (ay / dd) * (1 - dd / min) * 1.4;
          }
        }

        f.excite = Math.max(0, f.excite - dt * 0.8);
        if (tapping) {
          const ax = f.x - tap.x;
          const ay = f.y - tap.y;
          const dd = Math.hypot(ax, ay) || 1;
          const rr = span * 3.5;
          if (dd < rr) {
            const k = (1 - dd / rr) * 5;
            dx += (ax / dd) * k;
            dy += (ay / dd) * k;
            f.excite = Math.min(1, f.excite + dt * 5);
          }
        }

        const dl = Math.hypot(dx, dy) || 1;
        const want = f.hold ? 0 : maxV;
        const resp = clamp(dt * (1.6 + f.excite * 2.5 + (f.hold ? 4 : 0)), 0, 1);
        f.vx = lerp(f.vx, (dx / dl) * want, resp);
        f.vy = lerp(f.vy, (dy / dl) * want, resp);
        f.x = clamp(f.x + f.vx * dt, span * 0.4, W - span * 0.4);
        f.y = clamp(f.y + f.vy * dt, span * 0.6, H - span * 0.4);

        if (Math.hypot(f.vx, f.vy) > span * 0.12) f.heading = Math.atan2(f.vy, f.vx) + Math.PI / 2;
        f.shown += angDiff(f.shown, f.heading) * clamp(dt * 4, 0, 1);

        // wings: calm beats, a little slower while held
        let open = 0.9;
        let push = 0;
        if (!reduced) {
          f.phase += dt * f.freq * f.jitter * (f.hold ? 0.6 : 1) * (1 + f.excite * 0.3);
          if (f.phase >= 1) {
            f.phase -= Math.floor(f.phase);
            f.jitter = lerp(0.85, 1.15, Math.random());
          }
          const w = wingAt(f.phase);
          open = w.open;
          push = w.push * span * 0.09;
        }
        const sx = (0.12 + 0.88 * open).toFixed(3);
        const sy = (1 - (1 - open) * 0.08).toFixed(3);
        for (const g of f.wings) g.setAttribute('transform', `scale(${sx} ${sy})`);

        const ang = f.shown + (reduced ? 0 : Math.sin(f.phase * TAU) * 0.06);
        const px = f.x + Math.sin(ang) * push - el.offsetWidth / 2;
        const py = f.y - Math.cos(ang) * push - el.offsetHeight / 2;
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${((ang * 180) / Math.PI).toFixed(1)}deg)`;
      }
    }

    const onVis = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (document.visibilityState !== 'hidden') raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // a few wild butterflies while the garden is nearly empty
  const wild = useRef<ReturnType<typeof initSwarm> | null>(null);
  const wildCount = Math.max(0, 4 - shown.length);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    wild.current = initSwarm(el, { count: wildCount, area: { left: 0.04, top: 0.18, right: 0.96, bottom: 0.8 } });
    return () => wild.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    wild.current?.set({ count: wildCount });
  }, [wildCount]);

  const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

  return (
    <div className="garden" ref={ref}>
      <div className="flight" role="list" aria-label="Your butterflies">
        {shown.map((b) => (
          <div role="listitem" key={b.id}>
            <button
              ref={(el) => {
                if (el) els.current.set(b.id, el);
                else els.current.delete(b.id);
              }}
              type="button"
              className={`garden-butterfly${b.id === newId ? ' is-new' : ''}`}
              aria-label={`Butterfly from ${dateFmt.format(b.createdAt)}: ${b.balanced}`}
              title="Open this butterfly"
              onClick={() => onOpen(b)}
              onPointerEnter={() => {
                const f = flyers.current.get(b.id);
                if (f) f.hold = true;
              }}
              onPointerLeave={() => {
                const f = flyers.current.get(b.id);
                if (f) f.hold = false;
              }}
              onFocus={() => {
                const f = flyers.current.get(b.id);
                if (f) f.hold = true;
              }}
              onBlur={() => {
                const f = flyers.current.get(b.id);
                if (f) f.hold = false;
              }}
            >
              <Butterfly dna={b.dna} width={Math.round(base * b.dna.size)} flapping={false} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
