import { env, clamp } from './util.js';

/* PAINT: a short-lived brush stroke behind the pointer, on one canvas. Fine pointers only, never with reduced motion.
   GSAP eases the brush width, the colour and the exit fade, and its ticker draws, only while paint is on screen.
   The existing cursor dot and ring stay above it (css z-index). */

const LIFE = 620, STEP = 4, MAX = 260;
const INK = { lavender: [214, 199, 255], violet: [66, 32, 158], amber: [255, 176, 66], coral: [255, 116, 92], ivory: [244, 236, 214] };
/* the colour is chosen against the surface under the pointer; first match wins, anything else is a dark section */
const SURFACES = [
  ['.xs--bmw', 'amber'], ['.xs--autosphere, .xs--pixtruct', 'violet'],
  ['.xs, img, video, .about__frame', 'coral'],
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

  let pts = [], running = false, stroke = 0, prev = null, mid = null, head = null, dpr = 1, ink = 'lavender', looked = 0;
  const brush = { w: 12 }, color = { r: 214, g: 199, b: 255 }, fade = { a: 1 };
  const setW = gsap.quickTo(brush, 'w', { duration: 0.22, ease: 'power2.out' });

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
  }
  function surface(target, now) {
    if (running && now - looked < 70) return;
    looked = now;
    let key = 'lavender';
    if (document.documentElement.classList.contains('portal-on')) key = 'amber';
    else for (const [sel, k] of SURFACES) if (target.closest(sel)) { key = k; break; }
    const [r, g, b] = INK[key];
    if (!running) { ink = key; gsap.killTweensOf(color); Object.assign(color, { r, g, b }); return; }   // nothing on screen: no need to blend
    if (key === ink) return;
    ink = key;
    gsap.to(color, { r, g, b, duration: 0.45, ease: 'power1.inOut', overwrite: true });
  }
  function push(x, y, t) {
    const last = pts[pts.length - 1];
    const n = last && last.s === stroke ? clamp(last.n + (Math.random() - 0.5) * 0.35, -1, 1) : 0;   // a slow wander: the organic edge
    pts.push({ x, y, t, s: stroke, w: brush.w * (1 + n * 0.13), n, c: `${color.r | 0},${color.g | 0},${color.b | 0}` });
    if (pts.length > MAX) pts.splice(0, pts.length - MAX);
  }
  /* quadratic curve between the midpoints of successive samples, resampled so fast movements leave no gaps */
  function add(x, y, t) {
    if (!prev) { prev = { x, y, t }; mid = { x, y }; stroke++; push(x, y, t); return; }
    const d = Math.hypot(x - prev.x, y - prev.y);
    if (d < 1.5) return;
    setW(clamp(17 - (d / Math.max(8, t - prev.t)) * 5, 6, 17));              // slow = substantial, fast = fine
    const m = { x: (prev.x + x) / 2, y: (prev.y + y) / 2 };
    const steps = Math.min(48, Math.max(1, Math.round(Math.hypot(m.x - mid.x, m.y - mid.y) / STEP)));
    for (let i = 1; i <= steps; i++) {
      const k = i / steps, u = 1 - k;
      push(u * u * mid.x + 2 * u * k * prev.x + k * k * m.x, u * u * mid.y + 2 * u * k * prev.y + k * k * m.y, prev.t + (t - prev.t) * k);
    }
    mid = m; prev = { x, y, t };
  }

  /* each segment first clears its own footprint, so translucent segments never pile up into beads */
  function pass(list, now, width, alpha, offset) {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (a.s !== b.s) continue;
      const life = 1 - (now - b.t) / LIFE;
      if (life <= 0) continue;
      let ox = 0, oy = 0;
      if (offset) { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; ox = (-dy / l) * b.w * life * offset; oy = (dx / l) * b.w * life * offset; }
      ctx.lineWidth = Math.max(0.6, b.w * width * (0.2 + 0.8 * life));
      ctx.beginPath(); ctx.moveTo(a.x + ox, a.y + oy); ctx.lineTo(b.x + ox, b.y + oy);
      ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = `rgba(${b.c},${alpha * Math.pow(life, 1.3) * fade.a})`; ctx.stroke();
    }
  }
  function draw() {
    const now = performance.now();
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (!pts.length) return stop();
    const end = pts[pts.length - 1];
    const list = head && end.s === stroke && prev ? pts.concat({ ...end, x: head.x, y: head.y, t: head.t }) : pts;   // reach the pointer itself
    pass(list, now, 1.75, 0.17, 0);
    pass(list, now, 1, 0.55, 0);
    pass(list, now, 0.17, 0.85, 0.3);
    pass(list, now, 0.1, 0.7, -0.27);
  }
  function start() { if (!running) { running = true; gsap.ticker.add(draw); } }
  function stop() { if (running) { running = false; gsap.ticker.remove(draw); } }
  function lift() { prev = head = null; }
  function clear() { lift(); pts = []; stop(); ctx.clearRect(0, 0, innerWidth, innerHeight); }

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
