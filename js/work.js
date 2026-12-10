import { esc, $, $$, img, byId, techById, statusDot, env } from './util.js';

/* SELECTED WORK: a plain list read by ordinary scrolling. The layout is simple on purpose; the motion is limited to
   each picture opening out of a mask as it arrives and its words rising beside it, both tied to the scroll. */

/* in order; the layout repeats: one wide feature, then a pair */
const FEATURED = ['seven', 'autosphere', 'sep', 'gtr', 'pixtruct', 'morrow', 'curalor', 'construct', 'food'];
const MORE = ['vcs', 'crm', 'jd365', 'fox'];
const SHAPE = ['full', 'a', 'b'];

function entry(id, i) {
  const p = byId(id), shape = SHAPE[i % 3], flip = shape === 'full' && Math.floor(i / 3) % 2 === 1;
  const stack = p.stack.slice(0, 5).map((s) => esc(techById(s).label)).join(' · ');
  return `<li class="pj pj--${shape}${flip ? ' is-flip' : ''}" data-id="${p.id}" style="--accent:${p.accent}">
    <a class="pj__media" href="#project-${p.id}" data-open="${p.id}" data-cursor="Open" aria-label="Open the project file: ${esc(p.name)}">
      <span class="pj__img"><img src="${img(p.images[0])}" alt="${esc(p.name)} preview" width="1600" height="1000" loading="lazy" decoding="async"></span>
    </a>
    <div class="pj__info">
      <p class="pj__meta mono"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(p.kind)}</span><span>${statusDot(p.status)}</span></p>
      <h3 class="pj__t">${esc(p.name)}</h3>
      <p class="pj__tag">${esc(p.tagline)}</p>
      <p class="pj__stack mono">${stack}</p>
      <p class="pj__act mono">${p.live ? `<a href="${esc(p.live)}" target="_blank" rel="noopener">Visit live site ↗</a>` : ''}<button class="mono" type="button" data-open="${p.id}">Project file</button></p>
    </div></li>`;
}

function small(id) {
  const p = byId(id);
  return `<li><button type="button" data-open="${p.id}">
    <span class="pj__img"><img src="${img(p.images[0])}" alt="" width="1600" height="1000" loading="lazy" decoding="async"></span>
    <b>${esc(p.name)}</b><span class="mono">${esc(p.kind)}${p.art ? ' · illustration' : ''}</span></button></li>`;
}

export function initWork() {
  const { gsap, ScrollTrigger } = window;
  const list = $('#work-list');
  list.innerHTML = FEATURED.map(entry).join('');
  $('#work-more').innerHTML = MORE.map(small).join('');
  if (env.reduced) return;

  $$('.pj', list).forEach((li) => {
    const frame = $('.pj__img', li), pic = $('img', frame);
    const scrub = { trigger: li, start: 'top 96%', end: 'top 42%', scrub: 0.5 };
    gsap.fromTo(frame, { clipPath: 'inset(16% 9% 16% 9%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.out', scrollTrigger: scrub });
    gsap.fromTo(pic, { scale: 1.22 }, { scale: 1, ease: 'power1.out', scrollTrigger: { ...scrub } });
    gsap.fromTo([...$('.pj__info', li).children], { y: 34, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', stagger: 0.08, scrollTrigger: { trigger: $('.pj__info', li), start: 'top 97%', end: 'top 68%', scrub: 0.5 } });
  });
  /* pictures loading late change heights; keep the trigger positions honest */
  if (window.ResizeObserver) { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(true), 200); }).observe(list); }
}
