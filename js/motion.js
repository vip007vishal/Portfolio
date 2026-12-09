import { $, $$, env } from './util.js';

/* Split text into masked words, keeping inline <em> wrappers intact. */
export function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'wd';
          const i = document.createElement('span'); i.textContent = part; w.append(i); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
  return $$('.wd > span', el);
}

export function initMotion() {
  const { gsap, ScrollTrigger } = window;

  if (env.reduced) {
    document.documentElement.classList.add('no-motion');
    $$('.hero__title .ln > span').forEach((s) => (s.style.transform = 'none'));
    $$('[data-hero]').forEach((s) => (s.style.opacity = 1));
    return;
  }

  /* generic fade-up reveals, batched. Content is hidden by CSS only from this point on. */
  if (!gsap || !ScrollTrigger) return;
  document.documentElement.classList.add('motion-ready');
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09 })
  });

  /* section titles: masked word rise */
  $$('.sec-title, .about__lead').forEach((t) => {
    const words = splitWords(t);
    gsap.set(words, { yPercent: 110 });
    ScrollTrigger.create({ trigger: t, start: 'top 85%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.045 }) });
  });

  /* contact title: line mask rise */
  const cl = $$('.contact__title .ln > span');
  gsap.set(cl, { yPercent: 110 });
  ScrollTrigger.create({ trigger: '.contact__title', start: 'top 80%', once: true, onEnter: () => gsap.to(cl, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.12 }) });

  /* manifesto: words light up with scroll */
  const mt = $('#manifesto-text');
  if (mt) {
    const words = mt.textContent.trim().split(/\s+/);
    mt.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    const ws = $$('.w', mt);
    ScrollTrigger.create({
      trigger: mt, start: 'top 78%', end: 'bottom 45%', scrub: true,
      onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => w.classList.toggle('is-on', i < n)); }
    });
  }
}
