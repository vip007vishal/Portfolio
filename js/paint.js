import { env, clamp } from './util.js';

/* PAINT: a short-lived brush stroke behind the pointer, on one canvas. Fine pointers only, never with reduced motion.
   Pointer samples pass a speed-aware filter (steady when slow, immediate when fast), a cubic B-spline
   follows them, and the curve is resampled by distance. GSAP eases the colour and the exit fade, and its
   ticker draws, only while paint is on screen. The existing cursor dot and ring stay above it (css z-index). */

const LIFE = 620, STEP = 3, MAX = 420, SPACING = 4;
const INK = { lavender: [214, 199, 255], violet: [66, 32, 158], coral: [255, 116, 92], ivory: [244, 236, 214] };
/* the colour is chosen against the surface under the pointer; first match wins, anything else is a dark section */
const SURFACES = [
  ['img, video', 'coral'],
  ['.light, .sec--light', 'violet'], ['.contact, .foot', 'ivory']
];
const NO_PAINT = 'input, textarea, select, [contenteditable], [data-no-paint], .file, .menu';

export function initPaint() {
  const { gsap } = window;
  if (!gsap || env.reduced || !env.fine) return null;
  const cv = document.createElement('canvas');
  cv.className = 'paint'; cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  document.body.appendChild(cv);
  ctx.lineCap = 'round';

  let pts = [], ctrl = [], running = false, stroke = 0, filt = null, head = null, dpr = 1, ink = 'lavender', looked = 0, travel = 0, width = 12;
  const color = { r: 214, g: 199, b: 255 }, fade = { a: 1 };

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
  }
  function surface(target, now) {
    if (running && now - looked < 70) return;
    looked = now;
    let key = 'lavender';
    for (const [sel, k] of SURFACES) if (target.closest(sel)) { key = k; break; }
    const [r, g, b] = INK[key];
    if (!running) { ink = key; gsap.killTweensOf(color); Object.assign(color, { r, g, b }); return; }   // nothing on screen: no need to blend
    if (key === ink) return;
    ink = key;
    gsap.to(color, { r, g, b, duration: 0.45, ease: 'power1.inOut', overwrite: true });
  }
  /* one span of a uniform cubic B-spline (curvature stays continuous and it never overshoots a turn),
     sampled every STEP px of travel */
  function spline(a, b, c, d, state, out) {
    const at = (k, key) => {
      const u = 1 - k, k2 = k * k, k3 = k2 * k;
      return (u * u * u * a[key] + (3 * k3 - 6 * k2 + 4) * b[key] + (-3 * k3 + 3 * k2 + 3 * k + 1) * c[key] + k3 * d[key]) / 6;
    };
    const n = Math.max(4, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 2));
    let from = { x: at(0, 'x'), y: at(0, 'y') };
    for (let i = 1; i <= n; i++) {
      const k = i / n, to = { x: at(k, 'x'), y: at(k, 'y') };
      let len = Math.hypot(to.x - from.x, to.y - from.y);
      while (state.left <= len && len > 0) {                                 // even spacing, carried across segments
        const u = state.left / len;
        from = { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u };
        len -= state.left; state.left = STEP; state.travel += STEP;
        state.w += (c.w - state.w) * (1 - Math.exp(-STEP / 26));             // width changes over distance, never in jumps
        const grain = Math.sin(state.travel * 0.027) * 0.6 + Math.sin(state.travel * 0.0091 + 1.7) * 0.4;   // a slow, smooth swell
        out.push({ x: from.x, y: from.y, t: b.t + (c.t - b.t) * k, s: b.s, c: b.c, w: state.w * (1 + grain * 0.055) });
      }
      state.left -= len; from = to;
    }
  }
  const tint = () => `${color.r | 0},${color.g | 0},${color.b | 0}`;
  let cursor = { left: STEP, travel: 0, w: 12 };

  function add(x, y, t) {
    if (!filt) {                                                             // a new stroke
      filt = { x, y, t, v: 0 }; stroke++; width = 12;
      const first = { x, y, t, s: stroke, w: width, c: tint() };
      ctrl = [first, first, first]; cursor = { left: STEP, travel, w: width }; pts.push({ ...first });
      return;
    }
    const dt = Math.max(1, t - filt.t);
    const speed = Math.hypot(x - filt.x, y - filt.y) / dt;                   // px per ms
    filt.v += (speed - filt.v) * (1 - Math.exp(-dt / 40));
    const k = 1 - Math.exp(-dt * 2 * Math.PI * (7 + filt.v * 40) / 1000);    // one-euro style: the faster, the less it holds back
    filt.x += (x - filt.x) * k; filt.y += (y - filt.y) * k; filt.t = t;
    const end = ctrl[ctrl.length - 1];
    if (Math.hypot(filt.x - end.x, filt.y - end.y) < SPACING) return;
    width = clamp(17 - filt.v * 5, 6, 17);                                   // slow = substantial, fast = fine
    ctrl.push({ x: filt.x, y: filt.y, t, s: stroke, w: width, c: tint() });
    if (ctrl.length > 4) ctrl.shift();
    spline(...ctrl, cursor, pts);
    travel = cursor.travel;
    if (pts.length > MAX) pts.splice(0, pts.length - MAX);
  }

  /* the part not yet committed: the same curve carried on to the pointer itself, so the brush never trails */
  function tip() {
    if (!head || !ctrl.length || ctrl[0].s !== stroke) return [];
    const last = ctrl[ctrl.length - 1], out = [], state = { ...cursor };
    const end = { x: head.x, y: head.y, t: head.t, s: stroke, w: last.w, c: last.c };
    const path = [...ctrl.slice(-3), end, end, end];                         // repeating the end lands the curve on it
    for (let i = 0; i + 3 < path.length; i++) spline(path[i], path[i + 1], path[i + 2], path[i + 3], state, out);
    out.push({ ...end, w: state.w });
    return out;
  }

  /* each segment first clears its own footprint, so translucent segments never pile up into beads.
     Highlights are offset along a normal shared by both neighbours, so they stay unbroken through curves. */
  function pass(list, now, width, alpha, offset) {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (a.s !== b.s) continue;
      const life = 1 - (now - b.t) / LIFE;
      if (life <= 0) continue;
      const ka = offset ? Math.max(0, 1 - (now - a.t) / LIFE) * a.w * offset : 0, kb = offset ? life * b.w * offset : 0;
      ctx.lineWidth = Math.max(0.6, b.w * width * (0.2 + 0.8 * life));
      ctx.beginPath(); ctx.moveTo(a.x + a.nx * ka, a.y + a.ny * ka); ctx.lineTo(b.x + b.nx * kb, b.y + b.ny * kb);
      ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = `rgba(${b.c},${alpha * Math.pow(life, 1.3) * fade.a})`; ctx.stroke();
    }
  }
  function normals(list) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i], a = list[i - 3] && list[i - 3].s === p.s ? list[i - 3] : p, b = list[i + 3] && list[i + 3].s === p.s ? list[i + 3] : p;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      p.nx = -dy / l; p.ny = dx / l;
    }
  }
  function draw() {
    const now = performance.now();
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const list = pts.concat(tip().filter((p) => now - p.t <= LIFE));
    if (!list.length) return stop();
    normals(list);
    pass(list, now, 1.75, 0.17, 0);
    pass(list, now, 1, 0.55, 0);
    pass(list, now, 0.17, 0.85, 0.3);
    pass(list, now, 0.1, 0.7, -0.27);
  }
  function start() { if (!running) { running = true; gsap.ticker.add(draw); } }
  function stop() { if (running) { running = false; gsap.ticker.remove(draw); } }
  function lift() { if (filt) pts.push(...tip()); filt = head = null; ctrl = []; }   // keep what was already painted
  function clear() { filt = head = null; ctrl = []; pts = []; stop(); ctx.clearRect(0, 0, innerWidth, innerHeight); }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || document.hidden) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target || e.buttons || target.closest(NO_PAINT)) return lift();     // dragging a model, a slider, or typing
    const now = performance.now();
    surface(target, now);
    if (fade.a < 1) { gsap.killTweensOf(fade); fade.a = 1; }
    if (head && now - head.t > 140) lift();                                  // after a pause, a new stroke rather than a long join
    const samples = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const s of samples.length ? samples : [e]) add(s.clientX, s.clientY, now - Math.max(0, e.timeStamp - s.timeStamp));
    head = { x: e.clientX, y: e.clientY, t: now };
    start();
  }, { passive: true });
  addEventListener('pointerdown', lift, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { lift(); gsap.to(fade, { a: 0, duration: 0.25, overwrite: true, onComplete: clear }); });
  document.addEventListener('visibilitychange', () => document.hidden && clear());
  addEventListener('resize', () => { clear(); size(); });
  size();
  return { clear, get busy() { return running; } };
}
