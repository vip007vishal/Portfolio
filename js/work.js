import { esc, $, $$, img, byId, techById, statusDot, env, clamp } from './util.js';
import { scrollTo } from './scroll.js';
import { prismSwap } from './prism.js';

const SELECTED = ['bmw', 'autosphere', 'pixtruct', 'curalor', 'sep', 'morrow'];
const LAYOUTS = ['a', 'b', 'c', 'd', 'e', 'f'];
const go = '<svg viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M0 6h18m-5-5 5 5-5 5"/></svg>';

/* Each project changes its picture in its own way. Prism Warp is kept for the two scenes where light and glass belong
   (the showroom and the beauty editorial); the others use a canvas mask built from that project's own idea. */
const STYLE = {
  bmw:        { kind: 'prism', intensity: 1, dur: 1.15, label: 'Light' },
  curalor:    { kind: 'prism', intensity: 0.65, dur: 1.9, label: 'Refract' },
  autosphere: { kind: 'cells', cols: 7, rows: 1, order: 'seq', grow: 'up', dur: 0.9, label: 'Index' },
  pixtruct:   { kind: 'cells', cols: 11, rows: 6, order: 'rand', grow: 'both', dur: 1.0, label: 'Build' },
  morrow:     { kind: 'cells', cols: 1, rows: 7, order: 'seq', grow: 'y', dur: 1.1, label: 'Shutter' }
};
/* facts shown beside AutoSphere; each is stated in its project data (tagline and description) */
const SPEC = { autosphere: [['185', 'Vehicles'], ['12', 'Categories'], ['3D', 'Interactive models']] };
const FIG = { bmw: 'FIG. 01 · REAL-TIME 3D', pixtruct: 'VOXEL RENDERER · CUSTOM', morrow: 'DEMO CONTENT · NO BOOKING SERVICE' };

function panel(id, i) {
  const p = byId(id), n = String(i + 1).padStart(2, '0'), l = LAYOUTS[i];
  const [a, b] = p.images;
  const alt = `${p.name}: ${p.kind}`;
  const eager = i === 0 ? 'eager' : 'lazy', fp = i === 0 ? ' fetchpriority="high"' : '';
  const open = `href="#project-${p.id}" data-open="${p.id}" data-cursor="Open" tabindex="-1" aria-label="Open the ${esc(p.name)} project file"`;
  const imgs = l === 'e'
    ? `<a class="wp__img wp__img--1" ${open}><img src="${img(a)}" alt="" loading="${eager}"${fp} width="1600" height="900"></a>
       <a class="wp__img wp__img--2" ${open}><img src="${img(b)}" alt="" loading="lazy" width="1600" height="900"></a>
       <svg class="wp__paths" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M4 6 C30 6 30 20 50 20 S70 34 96 34"/><path d="M4 34 C30 34 30 20 50 20 S70 6 96 6" class="p2"/></svg>
       <ol class="wp__flow mono" aria-label="Data flow"><li>Timetable</li><li>Halls</li><li>Seating</li><li>Report</li></ol>`
    : `<a class="wp__img" data-view="0" ${open}><img class="i1" src="${img(a)}" alt="" loading="${eager}"${fp} width="1600" height="900"><img class="i2" src="${img(b)}" alt="" loading="lazy" width="1600" height="900"></a>`;
  const stack = p.stack.slice(0, 5).map((s) => `<span>${esc(techById(s).label)}</span>`).join('');
  const spec = SPEC[id] ? `<dl class="wp__spec mono">${SPEC[id].map(([v, k]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
  const altBtn = STYLE[id] ? `<button class="wp__alt mono" type="button" data-alt="${id}" aria-label="Show the other view of ${esc(p.name)}" tabindex="-1"><i aria-hidden="true"></i>${STYLE[id].label} <span aria-hidden="true">1/2</span></button>` : '';
  return `<li class="wp" data-l="${l}" data-id="${p.id}" style="--accent:${p.accent}" aria-label="${esc(alt)}">
    <div class="wp__in">
      <span class="wp__num" aria-hidden="true">${n}</span>
      ${imgs}${altBtn}
      ${FIG[id] ? `<span class="wp__fig mono" aria-hidden="true">${FIG[id]}</span>` : ''}
      <div class="wp__txt">
        <p class="wp__meta mono"><span>${esc(p.kind)}</span><span class="st">${statusDot(p.status)}</span></p>
        <h3 class="wp__title"><a href="#project-${p.id}" data-open="${p.id}">${esc(p.name)}</a></h3>
        <p class="wp__desc">${esc(p.tagline)}</p>
        ${spec}
        <p class="wp__stack mono">${stack}</p>
        <a class="wp__go mono" href="#project-${p.id}" data-open="${p.id}" tabindex="-1" aria-hidden="true">Open the file ${go}</a>
      </div>
    </div></li>`;
}

/* ---- canvas cell transition (Pixtruct blocks, Morrow shutter, AutoSphere index) ------------------------------ */
function drawCover(ctx, src, w, h, clip) {
  const iw = src.naturalWidth, ih = src.naturalHeight, s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  ctx.save(); ctx.beginPath(); ctx.rect(clip[0], clip[1], clip[2], clip[3]); ctx.clip();
  ctx.drawImage(src, 0, 0, dw, dh); // anchored top-left, like object-position in the layout
  ctx.restore();
}
function cellsSwap(host, to, st) {
  const { gsap } = window;
  const r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, env.lowPower ? 1 : 1.5);
  const cv = document.createElement('canvas'); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  host.appendChild(cv);
  const { cols, rows } = st, cw = r.width / cols, ch = r.height / rows, N = cols * rows;
  const order = [...Array(N).keys()];
  if (st.order === 'rand') order.sort(() => Math.random() - 0.5);
  const rank = []; order.forEach((c, k) => (rank[c] = k / Math.max(1, N - 1)));
  const sp = 0.55; // how much of the timeline the stagger spreads over
  return new Promise((res) => {
    const s = { t: 0 };
    gsap.to(s, {
      t: 1, duration: st.dur, ease: 'none',
      onUpdate: () => {
        ctx.clearRect(0, 0, r.width, r.height);
        for (let c = 0; c < N; c++) {
          const cx = c % cols, cy = (c / cols) | 0;
          const local = clamp((s.t - rank[c] * sp) / (1 - sp), 0, 1);
          const e = 1 - Math.pow(1 - local, 3);
          if (e <= 0) continue;
          const x = cx * cw, y = cy * ch;
          const sx = st.grow === 'both' ? e : 1, sy = st.grow === 'both' || st.grow === 'y' || st.grow === 'up' ? e : 1;
          const w = cw * sx + 0.5, h = ch * sy + 0.5;
          drawCover(ctx, to, r.width, r.height, [x + (cw - w) / 2, st.grow === 'up' ? y + ch - h + 0.5 : y + (ch - h) / 2, w, h]);
        }
      },
      onComplete: () => { res(); }
    });
    host._cv = cv;
  });
}

async function swapView(p, btn) {
  const host = $('.wp__img', p), id = p.dataset.id, st = STYLE[id];
  if (!host || !st || host._busy) return;
  host._busy = true; btn && btn.setAttribute('aria-busy', 'true');
  const cur = +host.dataset.view, next = 1 - cur;
  const from = $(cur ? '.i2' : '.i1', host), to = $(next ? '.i2' : '.i1', host);
  try {
    await Promise.all([from, to].map((im) => (im.complete && im.naturalWidth ? 0 : new Promise((r) => { im.loading = 'eager'; im.onload = im.onerror = r; }))));
    let done = false;
    if (st.kind === 'prism') done = await prismSwap({ host, from, to, dur: st.dur, intensity: st.intensity, px: 0, py: 0, tilt: id === 'curalor' ? 0.1 : 0.3 });
    if (st.kind === 'prism' && done) host.dataset.view = String(next);
    else if (st.kind === 'prism') { host.classList.add('fade'); host.dataset.view = String(next); }
    else if (!env.reduced && st.kind === 'cells') { await cellsSwap(host, to, st); host.dataset.view = String(next); host._cv && host._cv.remove(); }
    else { host.classList.add('fade'); host.dataset.view = String(next); } // reduced motion / no WebGL: a plain cross-fade
  } finally {
    host._busy = false; btn && btn.removeAttribute('aria-busy');
    if (btn) btn.querySelector('span').textContent = `${+host.dataset.view + 1}/2`;
  }
}

export function initWork() {
  const { gsap, ScrollTrigger } = window;
  const track = $('#work-track'), sec = $('#work'), pin = $('#work-pin');
  track.innerHTML = SELECTED.map(panel).join('');
  const panels = $$('.wp', track), n = panels.length;
  $('#work-total').textContent = String(n).padStart(2, '0');
  const cur = $('#work-cur'), prog = $('#work-prog'), nameEl = $('#work-name');
  let active = -1;
  const setIdx = (i) => {
    i = clamp(i, 0, n - 1);
    if (i === active) return;
    active = i;
    cur.textContent = String(i + 1).padStart(2, '0');
    if (nameEl) nameEl.textContent = byId(SELECTED[i]).name;
    panels.forEach((p, k) => p.classList.toggle('is-active', k === i));
    pin.style.setProperty('--glow', byId(SELECTED[i]).accent);
    firstView(panels[i]);
  };
  /* the first time a scene is reached, give its picture one deliberate "image moment" */
  const seenFirst = new Set();
  function firstView(p) {
    const id = p.dataset.id;
    if (seenFirst.has(id) || env.reduced) return; seenFirst.add(id);
    const st = STYLE[id], host = $('.wp__img', p);
    if (id === 'curalor') gsap.fromTo(host, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.9, ease: 'power3.out', delay: 0.15 });
    if (st && st.kind === 'prism' && host) {
      const im = $('.i1', host);
      const run = () => prismSwap({ host, from: im, to: im, dur: id === 'bmw' ? 1.4 : 2.0, intensity: id === 'bmw' ? 0.9 : 0.55, tilt: 0.3 });
      im.complete ? run() : im.addEventListener('load', run, { once: true });
    }
  }
  const rail = env.reduced || innerWidth < 900;
  sec.classList.toggle('work--rail', rail);
  track.addEventListener('click', (e) => { const b = e.target.closest('[data-alt]'); if (b) swapView(b.closest('.wp'), b); });

  /* upcoming pictures load before they are needed, so nothing flashes in while the track moves */
  const warm = () => $$('img', track).forEach((im, k) => { im.loading = 'eager'; setTimeout(() => im.decode && im.decode().catch(() => {}), 120 * k); });
  addEventListener('load', () => setTimeout(() => (window.requestIdleCallback || setTimeout)(warm, { timeout: 4000 }), 3000), { once: true });

  /* section entrance: heading resolves line by line, the track rises out of the dark */
  const head = $('.work__title', sec);
  if (!env.reduced) {
    gsap.from($$('.work__title .ln > span', sec), { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: sec, start: 'top 75%', once: true } });
    gsap.from($('.work__viewport', sec), { opacity: 0, y: 60, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 70%', once: true } });
  }

  if (rail) { /* native snap rail: phones, tablets and reduced motion */
    const vp = $('.work__viewport');
    const upd = () => { const c = vp.scrollLeft + vp.clientWidth / 2; let best = 0, bd = 1e9; panels.forEach((p, i) => { const d = Math.abs(p.offsetLeft + p.offsetWidth / 2 - c); if (d < bd) { bd = d; best = i; } }); setIdx(best); prog.style.transform = `scaleX(${(best + 1) / n})`; };
    vp.addEventListener('scroll', upd, { passive: true }); upd();
    const step = (d) => vp.scrollBy({ left: d * (panels[0].offsetWidth + 16), behavior: env.reduced ? 'auto' : 'smooth' });
    $('#work-prev').onclick = () => step(-1); $('#work-next').onclick = () => step(1);
    vp.tabIndex = 0; vp.setAttribute('role', 'group'); vp.setAttribute('aria-label', 'Selected projects, scroll horizontally');
    $$('.wp__go, .wp__alt', vp).forEach((a) => { a.removeAttribute('aria-hidden'); a.removeAttribute('tabindex'); });
    return;
  }

  const dist = () => Math.max(0, track.scrollWidth - pin.clientWidth);
  const tween = gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: sec, start: 'top top', end: () => '+=' + dist() * 1.05, pin: pin, scrub: 0.7, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (s) => { setIdx(Math.round(s.progress * (n - 1))); prog.style.transform = `scaleX(${(s.progress * (n - 1) + 1) / n})`; }
    }
  });
  const st = tween.scrollTrigger;
  setIdx(0);

  /* depth: images drift against the track, text and numerals drift the other way */
  panels.forEach((p) => {
    const sc = { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true };
    $$('.wp__img img', p).forEach((im) => gsap.fromTo(im, { xPercent: -3 }, { xPercent: 3, ease: 'none', scrollTrigger: sc }));
    gsap.fromTo($('.wp__txt', p), { x: 70 }, { x: -70, ease: 'none', scrollTrigger: sc });
    gsap.fromTo($('.wp__num', p), { x: -110 }, { x: 110, ease: 'none', scrollTrigger: sc });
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
  /* alt-view buttons are only reachable by keyboard for the active scene */
  $$('.wp__alt', track).forEach((b) => b.removeAttribute('tabindex'));
}
