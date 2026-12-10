import { esc, $, $$, img, byId, techById, statusDot, env, clamp } from './util.js';
import { scrollTo } from './scroll.js';
import { prismSwap, prismCancel, imageBox } from './prism.js';
import { attachGlass } from './glass.js';

/* SELECTED WORK: an exhibition read by ordinary vertical scrolling. A sticky stage on the left holds six scenes, one per
   project, each composed from that project's own idea; the information column on the right scrolls past and decides
   which scene is on stage. No horizontal hijacking, no snapping, and the stage lets go naturally at the end. */

const SELECTED = ['bmw', 'autosphere', 'pixtruct', 'curalor', 'sep', 'morrow'];
const go = '<svg viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M0 6h18m-5-5 5 5-5 5"/></svg>';

/* how each project changes its second view (the same screenshots as the project file, never decorative repeats) */
const STYLE = {
  bmw:        { kind: 'light', label: 'Light' },
  autosphere: { kind: 'cells', cols: 7, rows: 1, order: 'seq', grow: 'up', dur: 0.9, label: 'Index' },
  pixtruct:   { kind: 'build', label: 'Build' },
  curalor:    { kind: 'prism', intensity: 0.65, dur: 1.9, label: 'Refract' },
  sep:        { kind: 'layers', label: 'Layers' },
  morrow:     { kind: 'cells', cols: 1, rows: 7, order: 'seq', grow: 'y', dur: 1.1, label: 'Shutter' }
};
/* facts shown on the stage; every one is stated in that project's own data */
const SPEC = { autosphere: [['185', 'Vehicles'], ['12', 'Categories'], ['3D', 'Interactive models']] };
const NOTES = { bmw: ['Twelve-light studio rig', '17-keyframe camera timeline', 'ACES filmic tone mapping'] };
const FIG = { bmw: 'FIG. 01 · REAL-TIME 3D', pixtruct: 'VOXEL RENDERER · CUSTOM', morrow: 'DEMO CONTENT · NO BOOKING SERVICE' };
const FLOW = ['Timetable', 'Halls', 'Seating', 'Report'];
const COLS = 16, ROWS = 10;

const A = (p) => img(p.images[0]), B = (p) => img(p.images[1]);
const cssUrl = (path) => `url("${new URL(path, document.baseURI).href}")`;   // custom properties resolve against the stylesheet, so give them absolute URLs
const plate = (p, cls) => `<div class="xp ${cls}" data-view="0"><img class="i1" data-src="${A(p)}" alt="" decoding="async"><img class="i2" data-src2="${B(p)}" alt="" decoding="async"></div>`;

const SCENE = {
  bmw: (p) => `<div class="xs__glass" data-gl>
      <img class="xb__img" data-src="${A(p)}" data-src2="${B(p)}" alt="" decoding="async" data-glass-layer>
      <i class="xb__scrim" data-glass-layer></i>
      <p class="xb__mega" data-glass-layer>M4 CS</p>
    </div>
    <span class="xb__sweep" aria-hidden="true"></span>
    <ul class="xb__notes mono" aria-hidden="true">${NOTES.bmw.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <span class="xb__hint mono" aria-hidden="true"><i></i>Drag the glass</span>`,
  autosphere: (p) => `<div class="xa__slats" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((k) => `<i style="--k:${k}"></i>`).join('')}</div>
    ${plate(p, 'xa__plate')}
    <dl class="xa__spec mono">${SPEC.autosphere.map(([v, k]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`,
  pixtruct: () => `<div class="xv__grid" aria-hidden="true"></div>
    <div class="xv" aria-hidden="true" style="--cols:${COLS};--rows:${ROWS}">${Array.from({ length: COLS * ROWS }, (_, c) => `<i style="--x:${c % COLS};--y:${(c / COLS) | 0}"></i>`).join('')}</div>`,
  curalor: (p) => `<p class="xr__word" aria-hidden="true">Curalor</p>
    ${plate(p, 'xr__arch')}
    <div class="xr__card" aria-hidden="true"><img data-src2="${B(p)}" alt="" decoding="async"></div><i class="xr__ring" aria-hidden="true"></i>`,
  sep: (p) => `<div class="xe__back" aria-hidden="true"><img data-src2="${B(p)}" alt="" decoding="async"></div>
    ${plate(p, 'xe__frame')}
    <svg class="xe__paths" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M4 34 C30 34 30 20 50 20 S70 6 96 6"/><path d="M4 6 C30 6 30 20 50 20 S70 34 96 34" class="p2"/></svg>
    <ol class="xe__flow mono" aria-label="Data flow">${FLOW.map((t) => `<li>${t}</li>`).join('')}</ol>`,
  morrow: (p) => `<div class="xm__strip" aria-hidden="true"><div class="xm__reel">${[0, 1, 0, 1, 0, 1, 0, 1].map((k) => `<i data-f="${k}"></i>`).join('')}</div></div>
    ${plate(p, 'xm__main')}`
};

function scene(id, i) {
  const p = byId(id);
  return `<div class="xs xs--${id}" data-id="${id}" data-i="${i}" style="--accent:${p.accent}" role="img" aria-label="${esc(p.name)}: ${esc(p.kind)}">
    ${SCENE[id](p)}${FIG[id] ? `<span class="xs__fig mono" aria-hidden="true">${FIG[id]}</span>` : ''}
    <span class="xs__broken mono" aria-hidden="true">${esc(p.name)}</span></div>`;
}

function chapter(id, i) {
  const p = byId(id), n = String(i + 1).padStart(2, '0');
  const stack = p.stack.slice(0, 6).map((s) => `<span>${esc(techById(s).label)}</span>`).join('');
  const alt = STYLE[id] ? `<button class="xc__alt mono" type="button" data-alt="${id}" aria-label="Show the other view of ${esc(p.name)}"><i aria-hidden="true"></i>${STYLE[id].label} <span aria-hidden="true">1/2</span></button>` : '';
  return `<li class="xc" data-id="${id}" data-i="${i}" style="--accent:${p.accent}" aria-label="${esc(p.name)}">
    <div class="xc__in">
      <p class="xc__idx mono"><span>${n}</span><i aria-hidden="true"></i>${esc(p.kind)}</p>
      <h3 class="xc__t"><a href="#project-${p.id}" data-open="${p.id}">${esc(p.name)}</a></h3>
      <p class="xc__st mono">${statusDot(p.status)}</p>
      <p class="xc__tag">${esc(p.tagline)}</p>
      <p class="xc__desc">${esc(p.desc)}</p>
      <p class="xc__stack mono">${stack}</p>
      <div class="xc__act">${alt}<a class="xc__go mono" href="#project-${p.id}" data-open="${p.id}">Open the project file ${go}</a></div>
    </div></li>`;
}

/* ---- canvas cell transition (Pixtruct blocks, Morrow shutter, AutoSphere index) ------------------------------ */
/* draws `src` exactly where the visible <img> is: inside its own (parallax-enlarged) box, cropped by its object-position */
function drawCover(ctx, src, w, h, clip, box) {
  const iw = src.naturalWidth, ih = src.naturalHeight, bw = box.bw * w, bh = box.bh * h, s = Math.max(bw / iw, bh / ih), dw = iw * s, dh = ih * s;
  ctx.save(); ctx.beginPath(); ctx.rect(clip[0], clip[1], clip[2], clip[3]); ctx.clip();
  ctx.drawImage(src, box.bx * w + (bw - dw) * box.px, box.by * h + (bh - dh) * box.py, dw, dh);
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
  const box = imageBox(host, to), { cols, rows } = st, cw = r.width / cols, ch = r.height / rows, N = cols * rows;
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
          drawCover(ctx, to, r.width, r.height, [x + (cw - w) / 2, st.grow === 'up' ? y + ch - h + 0.5 : y + (ch - h) / 2, w, h], box);
        }
      },
      onComplete: () => { res(); }
    });
    host._cv = cv;
  });
}

const loaded = (im) => (im.complete && im.naturalWidth ? Promise.resolve(true) : new Promise((r) => { im.loading = 'eager'; im.addEventListener('load', () => r(true), { once: true }); im.addEventListener('error', () => r(false), { once: true }); if (im.complete) r(!!im.naturalWidth); }));


/* ---- second views ---------------------------------------------------------------------------------------------- */
function setSrc(im, key) { if (im && im.dataset[key] && !im.getAttribute('src')) im.src = im.dataset[key]; }

async function ensureAlt(sc, p) {
  const ims = $$('[data-src2]', sc);
  ims.forEach((im) => setSrc(im, 'src2'));
  sc.style.setProperty('--imB', cssUrl(B(p)));
  const res = await Promise.all(ims.map(loaded));
  return res.every(Boolean);
}

async function swapPlate(sc, st, id) {
  const host = $('.xp', sc);
  if (!host) return;
  const cur = +host.dataset.view, next = 1 - cur;
  const from = $(cur ? '.i2' : '.i1', host), to = $(next ? '.i2' : '.i1', host);
  const [okFrom, okTo] = await Promise.all([loaded(from), loaded(to)]);
  if (!okTo) throw new Error('missing');
  let done = false;
  if (st.kind === 'prism' && okFrom) done = await prismSwap({ host, from, to, dur: st.dur, intensity: st.intensity, tilt: id === 'curalor' ? 0.1 : 0.3 });
  if (st.kind === 'prism' && done) host.dataset.view = String(next);
  else if (!env.reduced && st.kind === 'cells') { try { await cellsSwap(host, to, st); host.dataset.view = String(next); } finally { host._cv && host._cv.remove(); host._cv = null; } }
  else { host.classList.add('fade'); host.dataset.view = String(next); }   // layers, reduced motion or no WebGL: a plain cross-fade
}

export function initWork() {
  const { gsap, ScrollTrigger } = window;
  const sec = $('#work'), stage = $('#work-stage'), list = $('#work-list');
  stage.innerHTML = SELECTED.map(scene).join('');
  list.innerHTML = SELECTED.map(chapter).join('');
  const scenes = $$('.xs', stage), chaps = $$('.xc', list), n = scenes.length;
  const view = SELECTED.map(() => 0);
  const cur = $('#work-cur'), nameEl = $('#work-name'), fill = $('#work-prog');
  $('#work-total').textContent = String(n).padStart(2, '0');
  const idx = $('#work-index');
  idx.innerHTML = SELECTED.map((id, k) => `<li><button type="button" data-tick="${k}" aria-label="Project ${k + 1} of ${n}: ${esc(byId(id).name)}"><b class="mono">${String(k + 1).padStart(2, '0')}</b><span class="mono">${esc(byId(id).name)}</span></button></li>`).join('');
  const ticks = $$('[data-tick]', idx);

  /* ---- pictures: the active scene and the next one only, never all twelve at once ---- */
  const ready = new Map();
  function loadScene(i) {
    if (i < 0 || i >= n) return Promise.resolve(false);
    if (ready.has(i)) return ready.get(i);
    const sc = scenes[i], p = byId(SELECTED[i]);
    sc.style.setProperty('--imA', cssUrl(A(p)));
    const ims = $$('[data-src]', sc);
    ims.forEach((im) => setSrc(im, 'src'));
    const probe = new Image(); probe.src = A(p);            // the cell mosaic and the film reel paint from CSS, so test the file itself
    const pr = Promise.all([...ims.map(loaded), loaded(probe)]).then((r) => {
      const ok = r.every(Boolean);
      if (!ok) sc.classList.add('is-broken');
      return ok;
    });
    ready.set(i, pr);
    return pr;
  }

  /* ---- the Liquid Glass tile lives on the BMW scene only; it exists while that scene is on stage ---- */
  const glass = { inst: null, want: false, busy: false };
  async function glassOn() {
    glass.want = true;
    if (glass.inst || glass.busy) return;
    const host = $('[data-gl]', scenes[0]); if (!host) return;
    glass.busy = true;
    await loadScene(0);
    if (glass.want) {
      const inst = await attachGlass(host, { look: 'prism', mode: 'drag' });
      if (inst && !glass.want) inst.destroy(); else glass.inst = inst;
    }
    glass.busy = false;
    if (!glass.want && glass.inst) glassOff();
  }
  function glassOff() { glass.want = false; if (glass.inst) { glass.inst.destroy(); glass.inst = null; } }

  /* ---- scene entrances: each project arrives in its own way ---- */
  const ENTER = {
    bmw: (sc) => { const tl = gsap.timeline(); tl.fromTo($('.xs__glass', sc), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'expo.inOut', clearProps: 'clipPath' })
        .fromTo($('.xb__sweep', sc), { xPercent: 0 }, { xPercent: 370, duration: 1.5, ease: 'power2.inOut' }, 0.05)
        .from($$('.xb__notes li', sc), { opacity: 0, y: 14, duration: 0.7, stagger: 0.12, ease: 'power3.out' }, 0.7); return tl; },
    autosphere: (sc) => { const tl = gsap.timeline(); tl.from($$('.xa__slats i', sc), { scaleY: 0, duration: 0.95, stagger: 0.07, ease: 'expo.out', transformOrigin: '50% 100%' })
        .from($('.xa__plate', sc), { opacity: 0, x: 70, duration: 1.1, ease: 'expo.out' }, 0.3).from($$('.xa__spec div', sc), { opacity: 0, y: 12, duration: 0.6, stagger: 0.1 }, 0.8); return tl; },
    pixtruct: (sc) => assemble(sc),
    curalor: (sc) => { const tl = gsap.timeline(); tl.fromTo($('.xr__arch', sc), { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.7, ease: 'power3.out', clearProps: 'clipPath' })
        .from($('.xr__word', sc), { opacity: 0, letterSpacing: '0.08em', duration: 1.8, ease: 'power2.out' }, 0).from($('.xr__card', sc), { opacity: 0, y: 40, duration: 1.2, ease: 'power3.out' }, 0.7)
        .from($('.xr__ring', sc), { scale: 0.7, opacity: 0, duration: 1.4, ease: 'expo.out' }, 0.3); return tl; },
    sep: (sc) => { const tl = gsap.timeline(); tl.fromTo($('.xe__frame', sc), { clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 1.2, ease: 'expo.out', clearProps: 'clipPath' })
        .from($('.xe__back', sc), { opacity: 0, y: 50, duration: 1.2, ease: 'power3.out' }, 0.15).fromTo($$('.xe__paths path', sc), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.2 }, 0.4)
        .from($$('.xe__flow li', sc), { opacity: 0, y: 12, duration: 0.5, stagger: 0.12 }, 0.9); return tl; },
    morrow: (sc) => { const tl = gsap.timeline(); tl.fromTo($('.xm__main', sc), { clipPath: 'inset(44% 0 44% 0)' }, { clipPath: 'inset(0% 0 0% 0)', duration: 1.5, ease: 'power3.inOut', clearProps: 'clipPath' })
        .from($('.xm__strip', sc), { opacity: 0, duration: 2.2, ease: 'power2.out' }, 0); return tl; }
  };
  function assemble(sc) {
    const cells = $$('.xv i', sc);
    return gsap.fromTo(cells, { opacity: 0, scale: 0.15, y: () => gsap.utils.random(-70, -16) }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(1.5)', stagger: { amount: 1.05, from: 'random' }, clearProps: 'transform,opacity' });
  }
  const CLEAR = '.xs__glass,.xb__sweep,.xb__notes li,.xa__slats i,.xa__plate,.xa__spec div,.xv i,.xr__arch,.xr__word,.xr__card,.xr__ring,.xe__frame,.xe__back,.xe__paths path,.xe__flow li,.xm__main,.xm__strip';

  let active = -1, token = 0;
  const live = new Array(n).fill(null);
  async function show(i) {
    if (i === active) return;
    const prev = active; active = i;
    const my = ++token, sc = scenes[i], id = SELECTED[i];
    nameEl.textContent = byId(id).name; cur.textContent = String(i + 1).padStart(2, '0');
    chaps.forEach((c, k) => c.classList.toggle('is-active', k === i));
    scenes.forEach((s, k) => s.classList.toggle('is-live', k === i));
    ticks.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    stage.style.setProperty('--glow', byId(id).accent);
    const ok = await Promise.race([loadScene(i), new Promise((r) => setTimeout(() => r(null), 900))]);   // never an empty frame, never a stall
    if (my !== token) return;
    loadScene(i + 1);
    setTimeout(() => active === i && SELECTED[i] && ensureAlt(sc, byId(id)), 1400);
    scenes.forEach((s, k) => { if (k !== i && k !== prev) { s.style.visibility = 'hidden'; s.style.opacity = 0; } });
    if (prev >= 0 && prev !== i) {
      const ps = scenes[prev];
      if (env.reduced) { ps.style.visibility = 'hidden'; ps.style.opacity = 0; } else gsap.to(ps, { opacity: 0, duration: 0.5, ease: 'power2.in', overwrite: true, onComplete: () => { if (active !== prev) ps.style.visibility = 'hidden'; } });
      if (prev === 0) glassOff();
    }
    live[i] && live[i].progress(1).kill();   // finish, don't freeze: a killed from() tween would become the next one's end state
    gsap.killTweensOf(sc); $$(CLEAR, sc).forEach((e) => gsap.killTweensOf(e));
    gsap.set(sc, { visibility: 'visible', opacity: 1, overwrite: true });
    if (env.reduced) { if (i === 0) glassOn(); return; }
    live[i] = ENTER[id] ? ENTER[id](sc) : null;
    if (i === 0) setTimeout(() => active === 0 && glassOn(), 900);
    void ok;
  }
  scenes.forEach((s, k) => { s.style.visibility = 'hidden'; s.style.opacity = 0; });

  /* ---- which project is "current" is decided by the information column crossing the middle of the screen ---- */
  chaps.forEach((c, i) => ScrollTrigger.create({ trigger: c, start: () => (innerWidth < 900 && innerHeight > 520 ? 'top 72%' : 'top 58%'), end: () => (innerWidth < 900 && innerHeight > 520 ? 'bottom 72%' : 'bottom 58%'), onToggle: (s) => s.isActive && show(i) }));
  ScrollTrigger.create({ trigger: list, start: 'top 58%', end: 'bottom 58%', onUpdate: (s) => (fill.style.transform = `scaleY(${clamp(s.progress, 0.02, 1)})`) });
  ScrollTrigger.create({ trigger: sec, start: 'top 140%', once: true, onEnter: () => loadScene(0) });
  /* the glass is an expensive WebGL context: it goes away whenever the exhibition is off screen */
  ScrollTrigger.create({ trigger: $('.xhb'), start: 'top bottom', end: 'bottom top', onLeave: glassOff, onLeaveBack: glassOff, onEnter: () => active === 0 && glassOn(), onEnterBack: () => active === 0 && glassOn() });
  show(0);
  addEventListener('work:lead', () => show(0));                     // the hand-off from Cosmos lands on project 01

  /* ---- controls ---- */
  const toChapter = (k) => { const c = chaps[k]; const y = c.getBoundingClientRect().top + scrollY - Math.max(0, (innerHeight - c.offsetHeight) / 2) + 2; scrollTo(y, { immediate: env.reduced }); };
  ticks.forEach((t) => t.addEventListener('click', () => toChapter(+t.dataset.tick)));
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-alt]'); if (!b || b._busy) return;
    const i = SELECTED.indexOf(b.dataset.alt), id = b.dataset.alt, sc = scenes[i], st = STYLE[id], p = byId(id);
    if (i !== active) toChapter(i);
    b._busy = true; b.setAttribute('aria-busy', 'true');
    try {
      await loadScene(i);
      if (!(await ensureAlt(sc, p))) { b.hidden = true; return; }       // the other view is missing: keep the one we have
      const next = 1 - view[i];
      if (st.kind === 'light') {
        const im = $('.xb__img', sc), src = next ? im.dataset.src2 : im.dataset.src;
        const sweep = $('.xb__sweep', sc);
        if (!env.reduced) gsap.fromTo(sweep, { xPercent: 0 }, { xPercent: 370, duration: 1.1, ease: 'power2.inOut' });
        await new Promise((r) => setTimeout(r, env.reduced ? 0 : 380));
        im.src = src; await loaded(im); glass.inst && glass.inst.refresh();
      } else if (st.kind === 'build') {
        sc.style.setProperty('--imA', cssUrl(next ? B(p) : A(p)));
        if (!env.reduced) await assemble(sc);
      } else await swapPlate(sc, st, id);
      view[i] = next;
    } catch (_) { b.hidden = true; } finally { b._busy = false; b.removeAttribute('aria-busy'); b.querySelector('span').textContent = `${view[i] + 1}/2`; }
  });
  addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey || !$('#file').hidden) return;
    if (!document.activeElement || !idx.contains(document.activeElement)) return;     // only while the project index itself has focus
    const k = clamp(active + (e.key === 'ArrowDown' ? 1 : -1), 0, n - 1); e.preventDefault(); toChapter(k); ticks[k].focus();
  });

  /* ---- section entrance: heading resolves line by line ---- */
  if (!env.reduced) gsap.from($$('.work__title .ln > span', sec), { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: sec, start: 'top 88%', once: true } });
  /* late layout shifts (fonts, images) must not leave stale trigger positions */
  if (window.ResizeObserver) new ResizeObserver(() => ScrollTrigger.refresh()).observe(list);
}
