// @ts-nocheck
/* The cel-shaded brand butterflies that fly around an empty garden. Same engine as butterflies-demo.html. */
/**
 * butterflies.js — an animated swarm of cel-shaded butterflies, seen from above.
 * Vanilla JS + one inline SVG overlay. No dependencies.
 *
 *   import { init } from './butterflies.js';
 *   const swarm = init(document.querySelector('.hero'), { count: 7, speed: 1, animeMode: false });
 *   // later: swarm.destroy();
 *
 * React / Next.js (client component):
 *   useEffect(() => { const s = init(ref.current, { count: 7 }); return () => s.destroy(); }, []);
 *
 * Options
 *   count       number of butterflies (default 7)
 *   colors      { wing, shade, light, border, spot, streak, streak2, body }
 *   speed       1 = default (calm); 0.5 = half as fast, 2 = twice as fast (flight and wingbeats)
 *   animeMode   true = stepped 12 fps rendering
 *   layout      'spread' (default): spread over the whole container, each one wandering
 *               between its own resting spots; 'cluster': a loose swarm around `center`
 *   center      { x, y } swarm centre for the 'cluster' layout, as fractions (default 0.5, 0.5)
 *   area        { left, top, right, bottom } part of the container the 'spread' layout uses,
 *               as fractions (default 0.04, 0.08, 0.96, 0.92)
 *   scatter     butterflies move away from the cursor or a finger (default true)
 *   size        wingspan in px at depth 1 (default: from the container size)
 *   reducedMotion  true/false to override the visitor's prefers-reduced-motion setting
 */

const SVGNS = 'http://www.w3.org/2000/svg';

const DEFAULT_COLORS = {
  wing: '#4FC3F7', // main wing
  shade: '#2A9BD8', // cel shadow tone
  light: '#A8E8FF', // cel light tone
  border: '#1A1030', // borders and outlines
  spot: '#FFD6F5', // glowing tip spots
  streak: '#C8A6F7', // lavender streak by the body
  streak2: '#F6B3E3', // pink streak on the hind wing
  body: '#2B1747',
};

// ---------- small math helpers ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth 1D value noise in [-1, 1]. */
function makeNoise(rand) {
  const table = Array.from({ length: 256 }, () => rand() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[i & 255];
    const b = table[(i + 1) & 255];
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };
}

// ---------- wing waveform ----------
// Seen from above, wings folded up look narrow. Fast downstroke (fold -> open),
// slower upstroke (open -> fold). Returns { open: 0..1, push: 0..1 }.
const DOWN = 0.36; // share of the cycle spent on the downstroke
function wingAt(p) {
  if (p < DOWN) {
    const t = p / DOWN;
    const e = 1 - (1 - t) * (1 - t) * (1 - t); // ease-out cubic: snaps open
    return { open: e, push: Math.sin(Math.PI * t) };
  }
  const t = (p - DOWN) / (1 - DOWN);
  const e = 0.5 - 0.5 * Math.cos(Math.PI * t); // ease-in-out: drifts closed
  return { open: 1 - e, push: 0 };
}

// ---------- artwork ----------
// Right wings, hinged at x = 0 (the body axis). Head points to -y.
const FORE = 'M0,-4 C10,-20 30,-38 50,-42 C56,-43 60,-38 58,-32 C55,-22 50,-10 42,-2 C30,1 14,1 0,0 Z';
const HIND = 'M0,1 C16,-1 36,2 44,10 C50,18 46,32 34,38 C24,42 12,38 6,28 C2,20 0,10 0,5 Z';
// the inner (coloured) part: the same outline shrunk toward the body, which leaves
// a dark border that is thick at the wing tips and thin near the body
const FORE_IN = 'translate(1.1 -1.6) scale(0.82)';
const HIND_IN = 'translate(1.1 1.4) scale(0.82)';
// flat cel tones, clipped to the inner part
const FORE_SHADE = 'M-2,-5 C14,-8 34,-16 62,-26 L62,12 L-2,12 Z';
const FORE_LIGHT = 'M-2,-13 C16,-22 34,-34 62,-47 L62,-60 L-2,-60 Z';
const HIND_SHADE = 'M-2,22 C12,30 30,31 52,22 L52,50 L-2,50 Z';
const SPOTS = [[51.5, -37, 2.3], [55.4, -29.5, 2], [46, -38.6, 1.4]];

function el(name, attrs, parent) {
  const n = document.createElementNS(SVGNS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

function buildDefs(svg, uid, c) {
  const defs = el('defs', {}, svg);
  const glow = el('radialGradient', { id: `${uid}-glow` }, defs);
  el('stop', { offset: '0', 'stop-color': c.spot, 'stop-opacity': '0.95' }, glow);
  el('stop', { offset: '0.45', 'stop-color': c.spot, 'stop-opacity': '0.45' }, glow);
  el('stop', { offset: '1', 'stop-color': c.spot, 'stop-opacity': '0' }, glow);

  const fc = el('clipPath', { id: `${uid}-fc` }, defs);
  el('path', { d: FORE, transform: FORE_IN }, fc);
  const hc = el('clipPath', { id: `${uid}-hc` }, defs);
  el('path', { d: HIND, transform: HIND_IN }, hc);

  const wing = el('g', { id: `${uid}-wing` }, defs);
  // hind wing under the fore wing
  el('path', { d: HIND, fill: c.border }, wing);
  const h = el('g', { 'clip-path': `url(#${uid}-hc)` }, wing);
  el('rect', { x: -2, y: -4, width: 56, height: 50, fill: c.wing }, h);
  el('path', { d: HIND_SHADE, fill: c.shade }, h);
  el('path', { d: 'M2,5 C9,9 13,14 16,21', fill: 'none', stroke: c.streak2, 'stroke-width': '3.4', 'stroke-linecap': 'round' }, h);
  el('path', { d: HIND, fill: 'none', stroke: c.border, 'stroke-width': '1.8', 'stroke-linejoin': 'round' }, wing);

  el('path', { d: FORE, fill: c.border }, wing);
  const fw = el('g', { 'clip-path': `url(#${uid}-fc)` }, wing);
  el('rect', { x: -2, y: -50, width: 64, height: 56, fill: c.wing }, fw);
  el('path', { d: FORE_SHADE, fill: c.shade }, fw);
  el('path', { d: FORE_LIGHT, fill: c.light }, fw);
  el('path', { d: 'M2,-5 C10,-10 17,-14 26,-18', fill: 'none', stroke: c.streak, 'stroke-width': '3.8', 'stroke-linecap': 'round' }, fw);
  el('path', { d: FORE, fill: 'none', stroke: c.border, 'stroke-width': '1.8', 'stroke-linejoin': 'round' }, wing);
  // glowing tip spots
  for (const [x, y, r] of SPOTS) {
    el('circle', { cx: x, cy: y, r: r * 3, fill: `url(#${uid}-glow)` }, wing);
    el('circle', { cx: x, cy: y, r, fill: '#FFFFFF' }, wing);
  }

  const body = el('g', { id: `${uid}-body` }, defs);
  const ant = { fill: 'none', stroke: c.border, 'stroke-width': '1.3', 'stroke-linecap': 'round' };
  el('path', { d: 'M-1,-12 C-3,-17 -5,-21 -8,-24', ...ant }, body);
  el('path', { d: 'M1,-12 C3,-17 5,-21 8,-24', ...ant }, body);
  el('circle', { cx: -8.2, cy: -24.4, r: 1.5, fill: c.border }, body);
  el('circle', { cx: 8.2, cy: -24.4, r: 1.5, fill: c.border }, body);
  el('ellipse', { cx: 0, cy: 8, rx: 2.3, ry: 13, fill: c.body, stroke: c.border, 'stroke-width': '1' }, body);
  el('ellipse', { cx: 0, cy: -4, rx: 3.2, ry: 5.2, fill: c.body, stroke: c.border, 'stroke-width': '1' }, body);
  el('circle', { cx: 0, cy: -11, r: 2.7, fill: c.body, stroke: c.border, 'stroke-width': '1' }, body);
  el('circle', { cx: -0.9, cy: -11.8, r: 0.7, fill: '#B9A4E8' }, body);
}

// Artwork wingspan in local units (two wings of ~62).
const ART_SPAN = 120;

// ---------- the swarm ----------
export function init(container, options = {}) {
  if (!container || typeof window === 'undefined') return { destroy() {}, pause() {}, resume() {}, set() {} };

  const opts = {
    count: 7,
    speed: 1,
    animeMode: false,
    scatter: true,
    layout: 'spread',
    center: { x: 0.5, y: 0.5 },
    area: { left: 0.04, top: 0.08, right: 0.96, bottom: 0.92 },
    size: null,
    reducedMotion: null,
    ...options,
  };
  const colors = { ...DEFAULT_COLORS, ...(options.colors || {}) };
  const uid = 'bf' + Math.random().toString(36).slice(2, 8);
  const rand = mulberry((Math.random() * 1e9) | 0);

  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  const svg = el('svg', {
    'aria-hidden': 'true',
    focusable: 'false',
    style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:0',
  });
  buildDefs(svg, uid, colors);
  const layer = el('g', {}, svg);
  container.appendChild(svg);

  const flies = [];
  // ----- sizing -----
  let W = 1, H = 1, span = 40; // span = wingspan px at depth 1
  function measure() {
    const r = container.getBoundingClientRect();
    const pw = W, ph = H;
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    // keep everyone in the same place relative to the container when it resizes
    if (pw > 1 && (pw !== W || ph !== H)) {
      for (const f of flies) {
        f.x *= W / pw; f.y *= H / ph;
        if (f.exit) { f.exit.x *= W / pw; f.exit.y *= H / ph; }
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    span = opts.size || clamp(Math.min(W, H) * 0.085, 26, 62);
  }
  measure();

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = opts.reducedMotion ?? reduceMQ.matches;

  // ----- butterflies -----
  /** A resting spot far from the other butterflies' spots, as fractions of the container. */
  function pickHome(self) {
    const a = opts.area;
    let best = null, bestD = -1;
    for (let k = 0; k < 8; k++) {
      const c = { x: lerp(a.left, a.right, rand()), y: lerp(a.top, a.bottom, rand()) };
      let d = Infinity;
      for (const o of flies) {
        if (o === self || !o.home) continue;
        d = Math.min(d, Math.hypot((c.x - o.home.x) * W, (c.y - o.home.y) * H));
      }
      if (d > bestD) { bestD = d; best = c; }
    }
    return best;
  }
  function makeFly(i) {
    const g = el('g', {}, layer);
    const inner = el('g', {}, g); // bob and wobble
    const right = el('use', { href: `#${uid}-wing` }, inner);
    const leftWrap = el('g', { transform: 'scale(-1 1)' }, inner);
    const left = el('use', { href: `#${uid}-wing` }, leftWrap);
    el('use', { href: `#${uid}-body` }, inner);
    const f = {
      g, inner, left, right,
      seed: rand() * 1000,
      noise: makeNoise(mulberry((rand() * 1e9) | 0)),
      x: 0, y: 0, vx: 0, vy: 0,
      heading: rand() * TAU, shown: 0,
      depth: lerp(0.7, 1.3, rand()),
      targetDepth: 1,
      freq: lerp(1.6, 2.25, rand()),
      cycleJitter: 1,
      phase: rand(),
      swirl: rand() < 0.5 ? -1 : 1,
      hover: 0,
      state: 'swarm', // swarm | leaving | entering | flyby
      exit: null,
      opacity: 1,
      excite: 0,
      order: i,
      lastOpen: 1,
      home: null,
      homeTimer: lerp(2, 7, rand()),
    };
    f.home = pickHome(f);
    f.targetDepth = f.depth;
    if (opts.layout === 'cluster') {
      const a = rand() * TAU, d = rand() * 0.25 * Math.min(W, H);
      f.x = W * opts.center.x + Math.cos(a) * d;
      f.y = H * opts.center.y + Math.sin(a) * d;
    } else {
      f.x = f.home.x * W + (rand() - 0.5) * span * 2;
      f.y = f.home.y * H + (rand() - 0.5) * span * 2;
    }
    f.shown = f.heading;
    return f;
  }
  function setCount(n) {
    while (flies.length < n) flies.push(makeFly(flies.length));
    while (flies.length > n) flies.pop().g.remove();
  }
  setCount(opts.count);

  // ----- pointer -----
  const pointer = { x: 0, y: 0, active: false, until: 0 };
  function onPointer(e) {
    if (!opts.scatter) return;
    const r = container.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.active = pointer.x > -40 && pointer.y > -40 && pointer.x < r.width + 40 && pointer.y < r.height + 40;
    pointer.until = performance.now() + (e.pointerType === 'touch' ? 700 : 1400);
  }
  const endPointer = () => { pointer.until = performance.now() + 250; };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  window.addEventListener('pointerup', endPointer, { passive: true });
  window.addEventListener('pointercancel', endPointer, { passive: true });
  document.addEventListener('pointerleave', endPointer);

  // ----- events: leaving, entering, close fly-bys -----
  let clock = 0;
  let nextLeave = 3 + rand() * 3;
  let nextFlyby = 8 + rand() * 6;

  function edgePoint(outside) {
    const m = span * (outside ? 1.6 : 0);
    const side = (rand() * 4) | 0;
    if (side === 0) return { x: -m, y: rand() * H };
    if (side === 1) return { x: W + m, y: rand() * H };
    if (side === 2) return { x: rand() * W, y: -m };
    return { x: rand() * W, y: H + m };
  }

  function respawn(f, asFlyby) {
    const p = edgePoint(true);
    f.x = p.x; f.y = p.y;
    const cx = W * opts.center.x, cy = H * opts.center.y;
    if (asFlyby) {
      // cross a corner region close to the camera, partly off-screen
      f.state = 'flyby';
      f.targetDepth = f.depth = lerp(2.3, 2.9, rand());
      const q = edgePoint(true);
      f.exit = { x: lerp(q.x, cx, 0.25), y: lerp(q.y, cy, 0.25) };
      f.opacity = 0.55;
    } else {
      f.state = 'entering';
      f.home = pickHome(f);
      f.homeTimer = lerp(4, 9, rand());
      f.targetDepth = lerp(0.7, 1.3, rand());
      f.depth = f.targetDepth;
      f.opacity = 1;
      f.exit = null;
    }
    const aimX = f.exit ? f.exit.x : opts.layout === 'cluster' ? cx : f.home.x * W;
    const aimY = f.exit ? f.exit.y : opts.layout === 'cluster' ? cy : f.home.y * H;
    const a = Math.atan2(aimY - f.y, aimX - f.x);
    f.heading = f.shown = a + Math.PI / 2;
    f.vx = Math.cos(a) * span * 2;
    f.vy = Math.sin(a) * span * 2;
  }

  function offscreen(f, pad) {
    const m = span * f.depth * pad;
    return f.x < -m || f.y < -m || f.x > W + m || f.y > H + m;
  }

  // ----- simulation -----
  function step(dt) {
    clock += dt;
    const sp = opts.speed * (reduced ? 0.12 : 1);
    const cx = W * opts.center.x, cy = H * opts.center.y;
    const R = Math.min(W, H) * 0.12 + span * 1.1; // swarm radius
    const now = performance.now();
    const pointerOn = pointer.active && now < pointer.until;

    if (!reduced) {
      nextLeave -= dt;
      nextFlyby -= dt;
      if (nextLeave <= 0) {
        const pool = flies.filter((f) => f.state === 'swarm');
        const away = flies.some((f) => f.state === 'leaving' || f.state === 'entering');
        if (!away && pool.length > 2) {
          const f = pool[(rand() * pool.length) | 0];
          f.state = 'leaving';
          const a = Math.atan2(f.y - cy, f.x - cx) + (rand() - 0.5);
          f.exit = { x: cx + Math.cos(a) * (W + H), y: cy + Math.sin(a) * (W + H) };
        }
        nextLeave = 3.5 + rand() * 4;
      }
    }

    for (const f of flies) {
      const maxV = span * 0.48 * sp * (f.state === 'flyby' ? 3 : f.state === 'leaving' || f.state === 'entering' ? 2 : 1) * (1 + f.excite * 0.7);

      // wander: noise-steered angle relative to the current heading
      const n = f.noise(clock * 0.55 + f.seed);
      let dir = Math.atan2(f.vy, f.vx) + n * 1.4 * dt * 6;
      let dx = Math.cos(dir), dy = Math.sin(dir);

      // occasional darts and short hovers
      if (!reduced && rand() < dt * 0.45) {
        const turn = (rand() < 0.5 ? -1 : 1) * lerp(0.4, 1.0, rand());
        const c = Math.cos(turn), s = Math.sin(turn);
        const ndx = dx * c - dy * s;
        dy = dx * s + dy * c;
        dx = ndx;
        f.vx = lerp(f.vx, dx * maxV, 0.35);
        f.vy = lerp(f.vy, dy * maxV, 0.35);
      }
      if (!reduced && f.hover <= 0 && rand() < dt * 0.25) f.hover = lerp(0.4, 1.3, rand());
      f.hover -= dt;

      // pull toward the target
      let tx = cx, ty = cy, pull = 0;
      if (f.state === 'swarm' || f.state === 'entering') {
        const spread = opts.layout !== 'cluster';
        if (spread) {
          // wander around its own resting spot, and move on to a new one now and then
          f.homeTimer -= dt;
          if (f.homeTimer <= 0) {
            f.home = pickHome(f);
            f.homeTimer = lerp(4, 9, rand());
          }
          tx = f.home.x * W;
          ty = f.home.y * H;
        }
        const r = spread ? span * 2.2 : R;
        const ox = f.x - tx, oy = f.y - ty;
        const d = Math.hypot(ox, oy) || 1;
        pull = clamp((d - r * (spread ? 0.25 : 0.35)) / r, 0, 2.5);
        // circle the spot a little
        dx += (-oy / d) * f.swirl * 0.45;
        dy += (ox / d) * f.swirl * 0.45;
        if (f.state === 'entering' && d < r * 1.4) f.state = 'swarm';
      } else if (f.exit) {
        tx = f.exit.x; ty = f.exit.y; pull = 1.6;
      }
      const tdx = tx - f.x, tdy = ty - f.y;
      const td = Math.hypot(tdx, tdy) || 1;
      dx += (tdx / td) * pull * 1.6;
      dy += (tdy / td) * pull * 1.6;

      // keep a little distance from neighbours at a similar depth
      for (const o of flies) {
        if (o === f || o.state === 'flyby') continue;
        const ax = f.x - o.x, ay = f.y - o.y;
        const d2 = ax * ax + ay * ay;
        const min = span * 0.9;
        if (d2 < min * min && d2 > 0.01 && Math.abs(o.depth - f.depth) < 0.35) {
          const d = Math.sqrt(d2);
          dx += (ax / d) * (1 - d / min) * 1.4;
          dy += (ay / d) * (1 - d / min) * 1.4;
        }
      }

      // scatter from the cursor or finger
      f.excite = Math.max(0, f.excite - dt * 0.8);
      if (pointerOn && f.state !== 'flyby') {
        const ax = f.x - pointer.x, ay = f.y - pointer.y;
        const d = Math.hypot(ax, ay) || 1;
        const r = span * 3.2;
        if (d < r) {
          const k = (1 - d / r) * 4.5;
          dx += (ax / d) * k;
          dy += (ay / d) * k;
          f.excite = Math.min(1, f.excite + dt * 4);
        }
      }

      const dl = Math.hypot(dx, dy) || 1;
      const want = maxV * (f.hover > 0 ? 0.25 : 1);
      const resp = clamp(dt * (1.6 + f.excite * 2.5), 0, 1);
      f.vx = lerp(f.vx, (dx / dl) * want, resp);
      f.vy = lerp(f.vy, (dy / dl) * want, resp);
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      // face the heading, with a lag (head is -y, so add 90deg)
      const v = Math.hypot(f.vx, f.vy);
      if (v > span * 0.15) f.heading = Math.atan2(f.vy, f.vx) + Math.PI / 2;
      f.shown += angDiff(f.shown, f.heading) * clamp(dt * 4, 0, 1);

      // flap clock: every cycle gets a slightly different length so phases never lock
      const freq = reduced ? 0 : f.freq * opts.speed * f.cycleJitter * (1 + f.excite * 0.3);
      f.phase += dt * freq;
      if (f.phase >= 1) {
        f.phase -= Math.floor(f.phase);
        f.cycleJitter = lerp(0.85, 1.15, rand());
      }

      f.depth = lerp(f.depth, f.targetDepth, clamp(dt * 0.8, 0, 1));
      if (f.state === 'swarm' && rand() < dt * 0.08) f.targetDepth = lerp(0.7, 1.3, rand());

      // left the frame: come back from an edge (sometimes as a close fly-by)
      if ((f.state === 'leaving' || f.state === 'flyby') && offscreen(f, f.state === 'flyby' ? 1.2 : 1.5)) {
        const doFlyby = f.state === 'leaving' && nextFlyby <= 0;
        if (doFlyby) nextFlyby = 9 + rand() * 7;
        respawn(f, doFlyby);
      }
    }
  }

  // ----- drawing -----
  let lastSort = 0;
  function draw() {
    for (const f of flies) {
      const w = reduced ? { open: 0.9, push: 0 } : wingAt(f.phase);
      const open = lerp(0.12, 1, w.open);
      const s = (f.depth * span) / ART_SPAN;
      const wobble = reduced ? 0 : Math.sin(f.phase * TAU) * 0.06;
      const push = w.push * span * 0.09 * f.depth; // forward on the downstroke
      const ang = f.shown + wobble;
      // forward is -y in local space; push moves the body along its heading
      f.g.setAttribute(
        'transform',
        `translate(${(f.x + Math.sin(ang) * push).toFixed(1)} ${(f.y - Math.cos(ang) * push).toFixed(1)}) rotate(${((ang * 180) / Math.PI).toFixed(1)}) scale(${s.toFixed(3)})`,
      );
      const sy = (1 - (1 - open) * 0.08).toFixed(3);
      const sx = open.toFixed(3);
      f.right.setAttribute('transform', `scale(${sx} ${sy})`);
      f.left.setAttribute('transform', `scale(${sx} ${sy})`);
      const op = f.state === 'flyby' ? f.opacity : 1;
      if (f.lastOpacity !== op) {
        f.g.setAttribute('opacity', op);
        f.lastOpacity = op;
      }
    }
    // nearer butterflies on top; reorder rarely
    if (clock - lastSort > 0.5) {
      lastSort = clock;
      const sorted = [...flies].sort((a, b) => a.depth - b.depth);
      if (sorted.some((f, i) => f.order !== i)) {
        sorted.forEach((f, i) => {
          f.order = i;
          layer.appendChild(f.g);
        });
      }
    }
  }

  // ----- loop, pausing when hidden or off-screen -----
  let raf = 0, last = 0, acc = 0, visible = true, onScreen = true, running = false, manual = false;
  const FRAME_12 = 1 / 12;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    step(dt);
    if (opts.animeMode) {
      acc += dt;
      if (acc < FRAME_12) return;
      acc %= FRAME_12;
    }
    draw();
  }
  function sync() {
    const should = visible && onScreen && !manual;
    if (should && !running) {
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }
  const onVis = () => { visible = document.visibilityState !== 'hidden'; sync(); };
  document.addEventListener('visibilitychange', onVis);
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); sync(); })
    : null;
  io?.observe(container);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
  ro?.observe(container);
  const onMQ = () => { reduced = opts.reducedMotion ?? reduceMQ.matches; };
  reduceMQ.addEventListener?.('change', onMQ);

  draw();
  sync();

  return {
    /** Change options on the fly: { count, speed, animeMode, scatter, center, size, reducedMotion }. */
    set(next = {}) {
      Object.assign(opts, next);
      if (next.count != null) setCount(next.count);
      if (next.layout || next.area) for (const f of flies) { f.home = pickHome(f); f.homeTimer = lerp(2, 6, rand()); }
      if (next.size !== undefined) measure();
      if ('reducedMotion' in next) onMQ();
    },
    pause() { manual = true; sync(); },
    resume() { manual = false; sync(); },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
      document.removeEventListener('pointerleave', endPointer);
      reduceMQ.removeEventListener?.('change', onMQ);
      io?.disconnect();
      ro?.disconnect();
      svg.remove();
    },
    /** For testing: current wing openness and flap speed of each butterfly. */
    _debug() {
      return flies.map((f) => ({ open: wingAt(f.phase).open, phase: f.phase, freq: f.freq, x: f.x, y: f.y, depth: f.depth, state: f.state, running }));
    },
  };
}

export default init;
