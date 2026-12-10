import { PROJECTS, FILTERS } from './data.js';
import { $, $$, esc, img, techById, statusDot, env } from './util.js';

const arr = '<svg class="row__arr" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8"/></svg>';

export function initArchive() {
  const { gsap, ScrollTrigger } = window;
  const list = $('#rows'), bar = $('#filters'), count = $('#archive-count');
  const live = FILTERS.filter((f) => f.id === 'all' || PROJECTS.some((p) => p.cats.includes(f.id)));
  bar.innerHTML = live.map((f) => `<button type="button" data-f="${f.id}" aria-pressed="${f.id === 'all'}">${esc(f.label)}</button>`).join('');
  list.innerHTML = PROJECTS.map((p, i) => `
    <li class="row" data-cats="${p.cats.join(' ')}" data-id="${p.id}" style="--accent:${p.accent}">
      <button class="row__btn" type="button" data-open="${p.id}" aria-label="Open project file: ${esc(p.name)}">
        <img class="row__thumb" src="${img(p.thumb)}" alt="" loading="lazy" width="72" height="72">
        <span class="row__n">${String(i + 1).padStart(2, '0')}</span>
        <span class="row__name">${esc(p.name)}</span>
        <span class="row__cat">${esc(p.kind)}</span>
        <span class="row__stack">${p.stack.slice(0, 4).map((s) => esc(techById(s).label)).join(' · ')}</span>
        <span class="row__st">${statusDot(p.status)}</span>
        ${arr}
      </button></li>`).join('');
  const rows = $$('.row', list);
  const setCount = (f, n) => (count.textContent = f === 'all' ? `${n} projects` : `${n} of ${rows.length} · ${live.find((x) => x.id === f).label}`);
  setCount('all', rows.length);

  /* filtering with a short out/in choreography */
  let tl;
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const f = b.dataset.f;
    $$('button', bar).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const match = (r) => f === 'all' || r.dataset.cats.split(' ').includes(f);
    const show = rows.filter(match), hide = rows.filter((r) => !match(r) && !r.classList.contains('is-hidden'));
    setCount(f, show.length);
    if (env.reduced) { rows.forEach((r) => r.classList.toggle('is-hidden', !match(r))); return; }
    tl && tl.kill();
    tl = gsap.timeline({ onComplete: () => ScrollTrigger.refresh() });
    const leaving = rows.filter((r) => !r.classList.contains('is-hidden'));
    if (leaving.length) tl.to(leaving, { opacity: 0, y: -14, duration: 0.28, ease: 'power2.in', stagger: 0.012 });
    tl.add(() => { rows.forEach((r) => r.classList.toggle('is-hidden', !match(r))); gsap.set(show, { opacity: 0, y: 24 }); })
      .to(show, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05 });
  });

  /* image reveal that follows the pointer */
  const peek = $('#peek'), pimg = $('img', peek);
  if (env.fine && !env.reduced) {
    const qx = gsap.quickTo(peek, 'x', { duration: 0.5, ease: 'power3' }), qy = gsap.quickTo(peek, 'y', { duration: 0.5, ease: 'power3' });
    let on = false;
    const place = (e) => { const w = peek.offsetWidth, h = peek.offsetHeight; qx(Math.min(e.clientX + 28, innerWidth - w - 16)); qy(Math.min(e.clientY - h / 2, innerHeight - h - 16)); };
    list.addEventListener('pointerover', (e) => {
      const r = e.target.closest('.row'); if (!r) return;
      const p = PROJECTS.find((x) => x.id === r.dataset.id);
      if (pimg.dataset.id !== p.id) { pimg.src = img(p.thumb); pimg.dataset.id = p.id; }
      if (!on) { on = true; gsap.set(peek, { x: e.clientX + 28, y: e.clientY - peek.offsetHeight / 2 }); }
      gsap.to(peek, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.55, ease: 'expo.out', overwrite: 'auto' });
    });
    list.addEventListener('pointermove', place, { passive: true });
    const hide = () => { on = false; gsap.to(peek, { clipPath: 'inset(50% 50% 50% 50%)', opacity: 0, duration: 0.4, ease: 'power3.in', overwrite: 'auto' }); };
    list.addEventListener('pointerleave', hide);
    addEventListener('scroll', () => on && hide(), { passive: true });
  }

  /* rows rise in as the list enters */
  if (!env.reduced) {
    gsap.set(rows, { opacity: 0, y: 40 });
    ScrollTrigger.batch(rows, { start: 'top 92%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.06 }) });
  }
}
