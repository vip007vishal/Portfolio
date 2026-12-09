import { esc, $, $$, img, byId, techById, statusDot, env, clamp } from './util.js';
import { scrollTo } from './scroll.js';

const SELECTED = ['bmw', 'autosphere', 'pixtruct', 'curalor', 'sep', 'morrow'];
const LAYOUTS = ['a', 'b', 'c', 'd', 'e', 'f'];
const go = '<svg viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M0 6h18m-5-5 5 5-5 5"/></svg>';

function panel(id, i) {
  const p = byId(id), n = String(i + 1).padStart(2, '0'), l = LAYOUTS[i];
  const [a, b] = p.images;
  const alt = `${p.name}: ${p.kind}`;
  const imgs = l === 'e'
    ? `<a class="wp__img wp__img--1" href="#project-${p.id}" data-open="${p.id}" data-cursor="Open" tabindex="-1" aria-label="Open the ${esc(p.name)} project file"><img src="${img(a)}" alt="" loading="lazy" width="1600" height="900"></a>
       <a class="wp__img wp__img--2" href="#project-${p.id}" data-open="${p.id}" data-cursor="Open" tabindex="-1" aria-label="Open the ${esc(p.name)} project file"><img src="${img(b)}" alt="" loading="lazy" width="1600" height="900"></a>`
    : `<a class="wp__img" href="#project-${p.id}" data-open="${p.id}" data-cursor="Open" tabindex="-1" aria-label="Open the ${esc(p.name)} project file"><img src="${img(a)}" alt="" loading="lazy" width="1600" height="900"><img src="${img(b)}" alt="" loading="lazy" width="1600" height="900"></a>`;
  const stack = p.stack.slice(0, 5).map((s) => `<span>${esc(techById(s).label)}</span>`).join('');
  return `<li class="wp" data-l="${l}" data-id="${p.id}" style="--accent:${p.accent}" aria-label="${esc(alt)}">
    <div class="wp__in">
      <span class="wp__num" aria-hidden="true">${n}</span>
      ${imgs}
      <div class="wp__txt">
        <p class="wp__meta mono"><span>${esc(p.kind)}</span><span class="st">${statusDot(p.status)}</span></p>
        <h3 class="wp__title"><a href="#project-${p.id}" data-open="${p.id}">${esc(p.name)}</a></h3>
        <p class="wp__desc">${esc(p.tagline)}</p>
        <p class="wp__stack mono">${stack}</p>
        <a class="wp__go mono" href="#project-${p.id}" data-open="${p.id}" tabindex="-1" aria-hidden="true">Open the file ${go}</a>
      </div>
    </div></li>`;
}

export function initWork() {
  const { gsap, ScrollTrigger } = window;
  const track = $('#work-track'), sec = $('#work'), pin = $('#work-pin');
  track.innerHTML = SELECTED.map(panel).join('');
  const panels = $$('.wp', track), n = panels.length;
  $('#work-total').textContent = String(n).padStart(2, '0');
  const cur = $('#work-cur'), prog = $('#work-prog');
  const setIdx = (i) => (cur.textContent = String(clamp(i, 0, n - 1) + 1).padStart(2, '0'));
  const rail = env.reduced || innerWidth < 900;
  sec.classList.toggle('work--rail', rail);

  if (rail) { /* native snap rail: phones, tablets and reduced motion */
    const vp = $('.work__viewport');
    const upd = () => { const c = vp.scrollLeft + vp.clientWidth / 2; let best = 0, bd = 1e9; panels.forEach((p, i) => { const d = Math.abs(p.offsetLeft + p.offsetWidth / 2 - c); if (d < bd) { bd = d; best = i; } }); setIdx(best); prog.style.transform = `scaleX(${vp.scrollLeft / Math.max(1, vp.scrollWidth - vp.clientWidth)})`; };
    vp.addEventListener('scroll', upd, { passive: true });
    const step = (d) => vp.scrollBy({ left: d * (panels[0].offsetWidth + 16), behavior: env.reduced ? 'auto' : 'smooth' });
    $('#work-prev').onclick = () => step(-1); $('#work-next').onclick = () => step(1);
    vp.tabIndex = 0; vp.setAttribute('role', 'group'); vp.setAttribute('aria-label', 'Selected projects, scroll horizontally');
    $$('.wp__go', vp).forEach((a) => a.removeAttribute('aria-hidden'));
    return;
  }

  const dist = () => Math.max(0, track.scrollWidth - pin.clientWidth);
  const tween = gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: sec, start: 'top top', end: () => '+=' + dist() * 1.05, pin: pin, scrub: 0.7, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (s) => { setIdx(Math.round(s.progress * (n - 1))); prog.style.transform = `scaleX(${s.progress})`; }
    }
  });
  const st = tween.scrollTrigger;

  /* depth: images drift against the track, text drifts the other way */
  panels.forEach((p) => {
    $$('.wp__img img', p).forEach((im) => gsap.fromTo(im, { xPercent: -3 }, { xPercent: 3, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
    gsap.fromTo($('.wp__txt', p), { x: 70 }, { x: -70, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    gsap.fromTo($('.wp__num', p), { x: -110 }, { x: 110, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    gsap.from($('.wp__title', p), { yPercent: 40, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 85%', toggleActions: 'play none none none' } });
  });

  const jump = (d) => {
    const i = clamp(Math.round(st.progress * (n - 1)) + d, 0, n - 1);
    scrollTo(st.start + (i / (n - 1)) * (st.end - st.start));
  };
  $('#work-prev').onclick = () => jump(-1); $('#work-next').onclick = () => jump(1);
  addEventListener('keydown', (e) => {
    if (!st.isActive || !$('#file').hidden) return;
    if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); jump(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); jump(-1); }
  });
  /* tab focus inside the pinned section brings that panel into view */
  track.addEventListener('focusin', (e) => {
    const p = e.target.closest('.wp'); if (!p) return;
    const i = panels.indexOf(p); if (i < 0 || Math.round(st.progress * (n - 1)) === i) return;
    scrollTo(st.start + (i / (n - 1)) * (st.end - st.start), { immediate: true });
  });
}
