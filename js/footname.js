import { $, env, clamp, mulberry } from './util.js';

/* FOOTER NAME: "VISHAL V P" assembled from particles, in the language of the opening sequence: a loose cloud, each
   point leaving at its own moment, sweeping along an arc and cooling from violet to bone-white as it lands.
   The monogram beside it (#foot-sig .foot__mark) is a separate element with its own animation and is not touched.
   Canvas 2D; it draws only while the name is forming, then holds a finished still. The text stays in the DOM for
   screen readers and is what shows if canvas, motion or this script is unavailable. */

const FAMILY = '"Bricolage Grotesque", system-ui, sans-serif';
const DURATION = 2800;

export function initFootName() {
  const host = $('#foot-name');
  if (!host || env.reduced) return;
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  let pts = [], W = 0, H = 0, pad = 0, dpr = 1, raf = 0, t0 = 0, state = 'waiting', builtFor = 0;

  /* sample the glyphs on a fine grid at their displayed size, so the finished particles reconstruct the letterforms */
  function build() {
    const width = host.clientWidth;
    if (!width) return false;
    builtFor = width;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const lines = innerWidth <= 760 ? ['VISHAL', 'V P'] : ['VISHAL V P'];
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `800 100px ${FAMILY}`;
    if ('letterSpacing' in probe) probe.letterSpacing = '-2px';
    const widest = Math.max(...lines.map((l) => probe.measureText(l).width));
    const fs = Math.min(220, (width - 4) / widest * 100), lh = fs * 0.82;
    W = width; H = Math.ceil(lh * lines.length + fs * 0.06);
    pad = Math.round(Math.min(120, fs * 0.8));                              // room around the word for the cloud

    const off = document.createElement('canvas'); off.width = W * 2; off.height = H * 2;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.scale(2, 2);
    o.font = `800 ${fs}px ${FAMILY}`;
    if ('letterSpacing' in o) o.letterSpacing = `${-fs * 0.02}px`;
    o.textAlign = 'right'; o.fillStyle = '#fff';
    lines.forEach((l, i) => o.fillText(l, W - 2, fs * 0.76 + i * lh));
    const data = o.getImageData(0, 0, W * 2, H * 2).data;

    const gap = Math.max(1.2, fs / 125), r = mulberry(47);
    pts = [];
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      if (data[(((y * 2) | 0) * W * 2 + ((x * 2) | 0)) * 4 + 3] < 128) continue;
      const seed = r(), ang = r() * Math.PI * 2, rad = 0.35 + r() * 0.65;
      pts.push({
        x: x + (r() - 0.5) * gap * 0.35, y: y + (r() - 0.5) * gap * 0.35,
        sx: x + Math.cos(ang) * rad * W * 0.22, sy: y + Math.sin(ang) * rad * pad * 1.2,
        ax: Math.sin(seed * 91.7) * pad * 0.55, ay: Math.cos(seed * 57.3) * pad * 0.55,
        d: (x / W) * 0.22 + seed * 0.28, seed
      });
    }
    pts.gap = gap;
    cv.width = Math.round((W + pad * 2) * dpr); cv.height = Math.round((H + pad * 2) * dpr);
    cv.style.cssText = `left:${-pad}px;top:${-pad}px;width:${W + pad * 2}px;height:${H + pad * 2}px`;
    host.style.height = H + 'px';
    return pts.length > 0;
  }

  const COLOURS = ['#7c4dff', '#9a78ff', '#b9a6ff', '#d6ccff', '#f3f0ff'];
  function draw(k) {                                                          // k: 0..1 of the formation
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W + pad * 2, H + pad * 2);
    const buckets = COLOURS.map(() => []);
    const size = pts.gap * 1.05;
    for (const p of pts) {
      const t = clamp((k - p.d) / 0.5, 0, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;      // accelerate, then settle
      const arc = Math.sin(e * Math.PI);
      const x = p.sx + (p.x - p.sx) * e + p.ax * arc + pad, y = p.sy + (p.y - p.sy) * e + p.ay * arc + pad;
      const s = t >= 1 ? size : 1 + (size - 1) * e + arc * 0.5;
      const c = t >= 1 ? (p.seed < 0.84 ? 4 : 3) : clamp(Math.floor(e * 3.2 + p.seed * 1.4), 0, 4);
      buckets[c].push(x - s / 2, y - s / 2, s);
    }
    ctx.globalCompositeOperation = k < 1 ? 'lighter' : 'source-over';
    ctx.globalAlpha = clamp(k * 5, 0, 1);
    buckets.forEach((b, c) => { ctx.fillStyle = COLOURS[c]; for (let i = 0; i < b.length; i += 3) ctx.fillRect(b[i], b[i + 1], b[i + 2], b[i + 2]); });
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const k = clamp((now - t0) / DURATION, 0, 1);
    draw(k);
    if (k < 1) raf = requestAnimationFrame(frame); else state = 'done';
  }
  function play() { if (state !== 'ready') return; state = 'forming'; t0 = performance.now(); raf = requestAnimationFrame(frame); }

  const ready = document.fonts ? document.fonts.load(`800 100px ${FAMILY}`).catch(() => {}) : Promise.resolve();
  ready.then(() => {
    host.appendChild(cv);
    if (!build()) { cv.remove(); host.style.height = ''; return; }
    host.classList.add('is-particles');
    state = 'ready';
    /* forms once the footer has arrived at its closing composition */
    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio >= 0.6) { io.disconnect(); play(); } }, { threshold: [0.6] });
    io.observe(host);
    new ResizeObserver(() => {
      if (Math.abs(host.clientWidth - builtFor) < 2) return;
      cancelAnimationFrame(raf);
      if (!build()) return;
      if (state === 'done' || state === 'forming') { state = 'done'; draw(1); }
    }).observe(host);
  });
}
