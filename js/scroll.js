/* One place that owns smooth scrolling, so every module scrolls the same way. */
import { env } from './util.js';

let lenis = null;

export function initScroll() {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  if (env.reduced || !window.Lenis) return null;
  lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function scrollTo(target, opts = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (typeof target === 'number' || el) {
    const y = typeof target === 'number' ? target : null;
    if (lenis) lenis.scrollTo(y ?? el, { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4), ...opts });
    else if (y != null) window.scrollTo({ top: y });
    else el.scrollIntoView();
  }
}

/* where a section anchor should land: one rule for clicks, deep links and anything else */
export function scrollToSection(id, opts = {}) {
  const el = document.getElementById(id);
  if (!el) return false;
  const gate = id === 'work' && document.documentElement.classList.contains('is-gate') && el.closest('.gate');
  if (id === 'top') scrollTo(0, opts);
  else if (gate) scrollTo(Math.ceil(gate.getBoundingClientRect().top + scrollY + gate.offsetHeight - el.offsetHeight), opts);   // past the star's reveal, fully open
  else scrollTo(el, { offset: id === 'work' ? 0 : id === 'cosmos' ? Math.max(innerHeight, 560) + innerHeight * 0.27 : -8, ...opts });   // the star field sits under the hero's last screen
  return true;
}

export const lockScroll = () => (lenis ? lenis.stop() : (document.documentElement.style.overflow = 'hidden'));
export const unlockScroll = () => (lenis ? lenis.start() : (document.documentElement.style.overflow = ''));
