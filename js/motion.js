import { $, $$, env } from './util.js';

/* Split text into masked words, keeping inline <em> wrappers intact. */
export function splitWords(el) {
  if (el.dataset.split) return $$('.wd > span', el);
  el.dataset.split = '1';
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
  ScrollTrigger.create({ trigger: '.contact__title', start: 'top 90%', once: true, onEnter: () => gsap.to(cl, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.12 }) });

  /* about: portrait rises out of a mask, then drifts against the scroll */
  const fig = $('#about-fig');
  if (fig) {
    const frame = $('.about__frame', fig), im = $('img', frame);
    gsap.set(frame, { clipPath: 'inset(100% 0 0 0)' });
    gsap.set(im, { scale: 1.18 });
    gsap.set($$('.about__tags li', fig), { opacity: 0, x: -12 });
    ScrollTrigger.create({ trigger: fig, start: 'top 88%', once: true, onEnter: () => {
      gsap.to(frame, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut' });
      gsap.to(im, { scale: 1, duration: 2.2, ease: 'expo.out' });
      gsap.to($$('.about__tags li', fig), { opacity: 1, x: 0, duration: 0.9, ease: 'power3.out', stagger: 0.18, delay: 1 });
    } });
    gsap.to(im, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  }
}
