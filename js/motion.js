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

  /* about: the portrait is uncovered from its base, then its three notes arrive. It does not drift afterwards:
     the notes are anchored to the silhouette and must stay on it */
  const fig = $('#about-fig');
  if (fig) {
    const im = $('.about__cut img', fig), tags = $$('.about__tags li', fig);
    gsap.set(im, { clipPath: 'inset(100% 0 0 0)' });
    gsap.set(tags, { opacity: 0 });
    ScrollTrigger.create({ trigger: fig, start: 'top 82%', once: true, onEnter: () => {
      gsap.to(im, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut', clearProps: 'clipPath' });
      gsap.to(tags, { opacity: 1, duration: 0.8, ease: 'power2.out', stagger: 0.2, delay: 0.9 });
    } });
  }
}
