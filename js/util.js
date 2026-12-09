import { PROJECTS, TECH, STATUS } from './data.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const byId = (id) => PROJECTS.find((p) => p.id === id);
export const techById = (id) => TECH.find((t) => t.id === id);

export const env = {
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
  get narrow() { return innerWidth < 900; },
  lowPower: (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || innerWidth < 760
};

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const img = (name, ext) => `assets/projects/${name}.${ext || (name === 'fox' || name === 'docshield' || name === 'soulude' || name === 'ringo' ? 'svg' : 'webp')}`;

export function iconSvg(t, cls = '') {
  const p = t.icon && window.ICONS && window.ICONS[t.icon];
  if (p) return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  return `<span class="gl" aria-hidden="true">${esc(t.glyph || t.label.slice(0, 2))}</span>`;
}

export function statusDot(key) {
  const s = STATUS[key];
  const cls = s.tone === 'ok' ? '' : s.tone === 'warn' ? 'dot--warn' : 'dot--idle';
  return `<i class="dot ${cls}"></i>${esc(s.label)}`;
}

/* Rolling frame-time sampler used to drop quality on slow devices. */
export function fpsWatch(cb, frames = 90) {
  let n = 0, last = performance.now(), sum = 0;
  return () => {
    const t = performance.now(); sum += t - last; last = t;
    if (++n === frames) { cb(sum / n); n = 0; sum = 0; }
  };
}

/* Run fn only while el is on screen. Returns a disposer. */
export function whenVisible(el, on, off, margin = '0px') {
  const io = new IntersectionObserver(([e]) => (e.isIntersecting ? on() : off()), { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
