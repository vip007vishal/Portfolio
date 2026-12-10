import { DISCIPLINES, PROCESS } from './data.js';
import { $, $$, esc, byId, env } from './util.js';
import { scrollTo } from './scroll.js';

/* CREATIVE CAPABILITIES: nine live demonstrations, read by scrolling.

   Wide screens: the nine entries scroll past a sticky stage. Whichever entry crosses the middle of the screen is on
   stage; one demonstration exists at a time.
   Phones and short screens: there is no sticky stage and nothing is moved around the DOM. Every entry owns a slot
   directly beneath its title; a demonstration is built there as it approaches and then stays, so nothing above the
   reader ever changes height. Only the active one runs.

   Every demonstration is built into a fresh layer of its own. Transitions only ever animate that layer, so an
   interrupted entrance cannot leave a clip, filter or transform behind for the next one. */

const LOAD = { fullstack: () => import('./demos-a.js'), frontend: () => import('./demos-a.js'), uiux: () => import('./demos-a.js'), visual: () => import('./demos-a.js'), motion: () => import('./demos-b.js'), video: () => import('./demos-b.js'), photo: () => import('./demos-b.js'), threed: () => import('./demos-3d.js'), cgi: () => import('./demos-3d.js') };
/* honest one-line description of what each demonstration is */
const NOTE = {
  fullstack: 'A local simulation of the request path. Nothing is sent over the network.',
  frontend: 'Live HTML and CSS: container queries rearrange the page as the width changes.',
  threed: 'A procedural sculpture modelled in code, rendered live. Not a project asset.',
  uiux: 'A clickable prototype with sample data. It is not connected to a real system.',
  visual: 'Set in this site’s own typefaces. Every control changes the layout live.',
  cgi: 'Passes rendered live from a procedural scene; the composite is built from them.',
  motion: 'Playback is driven by GSAP, and the curve shown is the easing actually applied.',
  video: 'An image-based edit: no video footage is used. Trim, scrub and toggle tracks.',
  photo: 'Live grading on a project screenshot, with a before / after divider.'
};
/* Every discipline arrives in a way that belongs to it, not one shared wipe. `h` is a brand-new layer each time. */
const sel = (h, q) => [...h.querySelectorAll(q)];
const reveal = (g, h, from, to, vars) => g.fromTo(h, { opacity: 0, ...from }, { opacity: 1, ...to, ...vars, clearProps: 'clipPath,filter,transform,opacity' });
const ENTER = {
  fullstack: (h, g) => reveal(g, h, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }, { duration: 0.75, ease: 'power3.inOut' }),          // the data path resolves left to right
  frontend: (h, g) => { reveal(g, h, { scaleX: 0.9, transformOrigin: '50% 0' }, { scaleX: 1 }, { duration: 0.6, ease: 'expo.out' }); g.from(sel(h, '.fe__nav, .fe__hero, .fe__fig, .fe__cards article'), { y: 22, opacity: 0, stagger: 0.07, duration: 0.55, delay: 0.12, ease: 'power3.out', clearProps: 'transform,opacity' }); }, // the page lays itself out
  uiux: (h, g) => { reveal(g, h, { xPercent: 6 }, { xPercent: 0 }, { duration: 0.55, ease: 'power3.out' }); g.from(sel(h, '.ux__steps li'), { opacity: 0, y: 8, stagger: 0.06, duration: 0.4, delay: 0.1, clearProps: 'transform,opacity' }); }, // one screen into the next
  visual: (h, g) => reveal(g, h, { clipPath: 'polygon(0% 0%, 0% 0%, -25% 100%, 0% 100%)', scale: 1.03 }, { clipPath: 'polygon(0% 0%, 125% 0%, 100% 100%, 0% 100%)', scale: 1 }, { duration: 0.8, ease: 'power3.inOut' }), // a slanted, grid-aligned wipe
  motion: (h, g) => { reveal(g, h, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)' }, { duration: 0.7, ease: 'power3.out' }); g.from(sel(h, '.mo__kf b'), { scale: 0, stagger: 0.12, duration: 0.5, delay: 0.35, ease: 'back.out(2.5)' }); }, // keyframes pop in on the timeline
  video: (h, g) => { reveal(g, h, { clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0% 0 0%)' }, { duration: 0.7, ease: 'expo.out' }); g.from(sel(h, '.vd__row'), { xPercent: -6, opacity: 0, stagger: 0.08, duration: 0.5, delay: 0.2, ease: 'power3.out', clearProps: 'transform,opacity' }); }, // the cut opens from the playhead
  photo: (h, g) => reveal(g, h, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)' }, { duration: 0.75, ease: 'power3.inOut' }),            // a mask slides through the picture
  threed: (h, g) => reveal(g, h, { scale: 0.93, rotationX: 9, transformPerspective: 900 }, { scale: 1, rotationX: 0 }, { duration: 0.7, ease: 'expo.out' }), // a camera move
  cgi: (h, g) => reveal(g, h, { clipPath: 'circle(0% at 50% 45%)', filter: 'brightness(1.8) saturate(1.6)' }, { clipPath: 'circle(78% at 50% 45%)', filter: 'brightness(1) saturate(1)' }, { duration: 0.85, ease: 'power2.out' }) // an iris, like a lens opening
};
const fallbackSvg = '<svg viewBox="0 0 400 300" fill="none" stroke="#d6ccff" stroke-width="1.4" role="img" aria-label="Wireframe sculpture (3D unavailable on this device)"><polygon points="200,50 286,100 286,200 200,250 114,200 114,100"/><path d="M200 150V250M200 150L114 100M200 150L286 100"/></svg>';

export function initCraft() {
  const { gsap } = window;
  const sec = $('#craft'), list = $('#craft-list'), stage = $('#craft-stage');
  const proof = (d) => d.proof.map((p) => `<button type="button" data-open="${p}">${esc(byId(p).name)}</button>`).join('');
  list.innerHTML = DISCIPLINES.map((d, i) => `<li class="craft__item${i ? '' : ' is-active'}" data-li="${d.id}">
      <h3><button class="craft__btn" type="button" data-d="${d.id}" aria-current="${i === 0}"><span class="mono">${d.n}</span><span>${esc(d.title)}</span></button></h3>
      <p class="craft__body">${esc(d.body)}</p>
      <div class="cs__proof"><span class="mono">Seen in</span>${proof(d)}</div>
      <div class="craft__slot cs__demo" data-slot role="group" aria-label="${esc(d.title)} demonstration"></div>
      <p class="craft__slotnote mono">${NOTE[d.id]}</p>
    </li>`).join('');
  stage.innerHTML = `<header class="cs__head"><p class="mono cs__idx" id="cs-idx" aria-live="polite"></p><i class="cs__bar" aria-hidden="true"><i id="cs-bar"></i></i></header>
    <div class="cs__demo" id="craft-demo" role="group" aria-label="Live demonstration"></div>
    <p class="cs__note mono" id="cs-note"></p>`;
  stage.removeAttribute('aria-live');

  const items = $$('.craft__item', list), btns = $$('.craft__btn', list), slots = $$('[data-slot]', list), host = $('#craft-demo');
  const flowQuery = matchMedia('(max-width: 900px), (max-height: 560px)');
  const recs = DISCIPLINES.map(() => ({ demo: null, layer: null }));
  let flow = flowQuery.matches, active = 0, near = false, onScreen = false, lock = null, settle = 0, chain = Promise.resolve(), raf = 0;

  const slotFor = (i) => (flow ? slots[i] : host);
  const wanted = (i) => i === active || (flow && Math.abs(i - active) === 1);   // phones also prepare the neighbours

  function paintCopy() {
    const d = DISCIPLINES[active];
    items.forEach((li, k) => li.classList.toggle('is-active', k === active));
    btns.forEach((b, k) => b.setAttribute('aria-current', String(k === active)));
    $('#cs-idx').textContent = `${d.n} / 09 · ${d.title}`;
    $('#cs-note').textContent = NOTE[d.id];
    $('#cs-bar').style.transform = `scaleX(${(active + 1) / DISCIPLINES.length})`;
  }
  /* only the demonstration on stage, on screen and in a visible tab is allowed to run */
  function sync() { recs.forEach((r, k) => { if (r.demo) (k === active && onScreen && !document.hidden ? r.demo.start() : r.demo.stop()); }); }

  function destroy(rec) {
    const { demo, layer } = rec;
    rec.demo = rec.layer = null;
    if (demo) demo.destroy();
    if (layer) { gsap.killTweensOf(layer); layer.remove(); }
  }
  function retire(rec, animate) {               // the outgoing layer fades under the incoming one, then is torn down
    const { demo, layer } = rec;
    if (!layer) return;
    rec.demo = rec.layer = null;
    if (demo) demo.stop();
    const done = () => { if (demo) demo.destroy(); layer.remove(); };
    if (!animate) return done();
    layer.inert = true; layer.classList.add('is-out');
    gsap.killTweensOf(layer);
    gsap.to(layer, { opacity: 0, duration: 0.25, ease: 'power1.in', onComplete: done });
  }

  /* Builds are serialised. Each one re-checks that it is still wanted after every await, so a slow or superseded
     load can never overwrite a newer selection. */
  const mount = (i) => (chain = chain.then(() => build(i)).catch((err) => console.warn('Demonstration lifecycle error', err)));
  async function build(i) {
    const rec = recs[i], slot = slotFor(i), id = DISCIPLINES[i].id;
    if (!near || !wanted(i) || (rec.layer && rec.layer.parentNode === slot)) return sync();
    slot.setAttribute('aria-busy', 'true');
    let mod = null, demo = null, failure = null, layer = null;
    try {
      mod = await LOAD[id]();
      if (!wanted(i)) { slot.removeAttribute('aria-busy'); return; }
      layer = document.createElement('div'); layer.className = `cs__layer cs__layer--${id}`; layer.style.opacity = 0;
      slot.appendChild(layer);
      demo = await mod[id](layer);
    } catch (err) { failure = err; console.info('Demonstration unavailable (' + (err && err.message) + ')'); }
    slot.removeAttribute('aria-busy');
    if (!wanted(i) || slot !== slotFor(i)) { if (demo) demo.destroy(); if (layer) layer.remove(); return; }
    if (!layer) { layer = document.createElement('div'); layer.className = 'cs__layer'; slot.appendChild(layer); }
    if (failure) {
      const gl = failure.code === 'WEBGL';
      layer.innerHTML = `<div class="d d-fallback">${gl ? fallbackSvg : ''}<p class="mono">${gl ? 'This demonstration needs WebGL, which is not available on this device.' : 'This demonstration could not be loaded.'}</p>${gl ? '' : '<button class="btn btn--line" type="button" data-retry>Try again</button>'}</div>`;
      const rb = $('[data-retry]', layer); if (rb) rb.onclick = () => { destroy(rec); mount(i); };
    }
    rec.demo = demo; rec.layer = layer;
    const animate = !env.reduced && onScreen;
    if (!flow) recs.forEach((r) => r !== rec && retire(r, animate));
    if (animate && !failure) ENTER[id](layer, gsap); else layer.style.opacity = '';
    sync();
  }
  function prepare() {
    if (!near) return;
    mount(active);
    if (flow) [active + 1, active - 1].forEach((k) => k >= 0 && k < recs.length && mount(k));
  }

  function setActive(i, immediate) {
    if (i === active) return;
    active = i;
    paintCopy(); sync();
    clearTimeout(settle);
    if (immediate || env.reduced) prepare();
    else settle = setTimeout(prepare, 130);     // a fast scroll passes several entries: only build where it comes to rest
  }

  /* ---- which entry is being read: the last one whose top has passed the reading line ---- */
  const line = () => innerHeight * (flow ? 0.55 : 0.5);
  function read() {
    raf = 0;
    const y = line();
    let k = 0;
    items.forEach((li, j) => { if (li.getBoundingClientRect().top <= y) k = j; });
    if (lock !== null) { if (k === lock) lock = null; else return; }                // a clicked entry stays put until the page reaches it
    if (k === active) return;
    const edge = items[Math.max(k, active)].getBoundingClientRect().top;
    if (Math.abs(k - active) === 1 && Math.abs(edge - y) < 14) return;               // hysteresis on the boundary
    setActive(k);
  }
  const queueRead = () => { if (!raf && onScreen) raf = requestAnimationFrame(read); };
  addEventListener('scroll', queueRead, { passive: true });
  addEventListener('resize', queueRead);
  const release = () => (lock = null);
  ['wheel', 'touchstart', 'pointerdown'].forEach((t) => addEventListener(t, release, { passive: true, capture: true }));

  function goTo(i, immediate) {
    const r = items[i].getBoundingClientRect();
    const offset = flow ? 76 : line() - Math.min(r.height * 0.5, innerHeight * 0.3);   // entry lands across the reading line
    lock = i;
    scrollTo(Math.round(r.top + scrollY - offset), { duration: 0.9, immediate: immediate || env.reduced });
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.craft__btn'); if (!b) return;
    const i = btns.indexOf(b);
    near = true; onScreen = true;
    setActive(i, true); prepare(); goTo(i);
  });
  list.addEventListener('keydown', (e) => {
    const i = btns.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (i >= 0 && d) { e.preventDefault(); btns[(i + d + btns.length) % btns.length].focus(); }
  });

  function applyLayout() {
    flow = flowQuery.matches;
    sec.classList.toggle('is-flow', flow);
    chain = chain.then(() => { recs.forEach(destroy); });
    prepare();
    /* the two layouts have different heights: keep the visitor on the discipline they were reading */
    const keep = active;                                  // taken now, before a scroll read sees the new layout
    if (onScreen) requestAnimationFrame(() => { setActive(keep, true); goTo(keep, true); });
  }
  sec.classList.toggle('is-flow', flow);
  flowQuery.addEventListener('change', applyLayout);

  new IntersectionObserver(([e]) => { near = e.isIntersecting || near; if (e.isIntersecting) prepare(); }, { rootMargin: '600px 0px' }).observe($('.craft__grid'));
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) { near = true; read(); prepare(); } sync(); }).observe($('.craft__grid'));
  document.addEventListener('visibilitychange', sync);
  paintCopy();
}

/* A small project assembles itself as the process advances: one scene, five stages. */
const DOTS = [[160, 60], [330, 40], [470, 78], [590, 52], [250, 250], [420, 262], [560, 240], [700, 90], [820, 60], [900, 150], [760, 250], [180, 150]];
const SCENE = [
  /* 1 discover: references scatter in and the outline of the thing to be built is found */
  `<g data-k="0">${DOTS.map(([x, y], i) => `<circle class="ln-f" cx="${x}" cy="${y}" r="${3 + (i % 3)}" fill="#5b30d9"/>`).join('')}<rect class="ln-d" pathLength="1" x="120" y="30" width="500" height="240" stroke="#15121c" stroke-width="1.5"/></g>`,
  /* 2 concept: one strong idea */
  `<g data-k="1"><circle class="ln-f" cx="270" cy="130" r="70" fill="#7c4dff" fill-opacity=".16"/><path class="ln-d" pathLength="1" d="M200 130a70 70 0 1 0 140 0a70 70 0 1 0-140 0" stroke="#5b30d9" stroke-width="2.5"/><path class="ln-d" pathLength="1" d="M360 200L520 70" stroke="#15121c" stroke-width="2"/></g>`,
  /* 3 design: layout, type and rhythm */
  `<g data-k="2"><path class="ln-d" pathLength="1" d="M287 30V270M453 30V270M120 150H620" stroke="#15121c" stroke-opacity=".25"/><rect class="ln-f" x="150" y="62" width="250" height="18" fill="#15121c"/><rect class="ln-f" x="150" y="92" width="170" height="18" fill="#15121c" fill-opacity=".55"/><rect class="ln-d" pathLength="1" x="150" y="190" width="130" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="ln-d" pathLength="1" x="300" y="190" width="130" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="ln-d" pathLength="1" x="450" y="190" width="140" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="ln-f" x="470" y="62" width="120" height="100" fill="#7c4dff" fill-opacity=".85"/></g>`,
  /* 4 engineer: structure and data behind the surface */
  `<g data-k="3"><rect class="ln-d" pathLength="1" x="720" y="40" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><rect class="ln-d" pathLength="1" x="720" y="130" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><rect class="ln-d" pathLength="1" x="720" y="220" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><path class="ln-d" pathLength="1" d="M620 70H720M620 150H720M620 230H680V250H720" stroke="#5b30d9" stroke-width="2"/><path class="ln-d" pathLength="1" d="M820 100V130M820 190V220" stroke="#5b30d9" stroke-width="2"/><circle class="ln-f" cx="620" cy="70" r="5" fill="#5b30d9"/><circle class="ln-f" cx="620" cy="150" r="5" fill="#5b30d9"/><circle class="ln-f" cx="620" cy="230" r="5" fill="#5b30d9"/><path class="ln-d" pathLength="1" d="M742 70h40M742 160h60M742 250h28" stroke="#15121c" stroke-opacity=".5"/></g>`,
  /* 5 refine: the details that make it feel finished */
  `<g data-k="4"><path class="ln-d" pathLength="1" d="M150 120H400" stroke="#ff7a4d" stroke-width="3"/><rect class="ln-d" pathLength="1" x="108" y="18" width="524" height="264" stroke="#7c4dff" stroke-width="2"/><path class="ln-d" pathLength="1" d="M940 24l12 14 24-30" stroke="#ff7a4d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`
];
const STAGE_NAMES = ['Discover', 'Concept', 'Design', 'Engineer', 'Refine'];

export function initProcess() {
  const { gsap, ScrollTrigger } = window;
  const scene = $('#process-scene'), tag = $('#process-stage');
  scene.innerHTML = SCENE.join('');
  const groups = $$('g[data-k]', scene);
  const paint = (p) => {
    groups.forEach((g, k) => {
      const t = Math.min(1, Math.max(0, p * 5 - k)), ease = 1 - Math.pow(1 - t, 3);
      g.style.opacity = t > 0 ? 1 : 0;
      $$('.ln-d', g).forEach((e) => { e.style.strokeDasharray = 1; e.style.strokeDashoffset = 1 - ease; });
      $$('.ln-f', g).forEach((e, i, all) => { e.style.opacity = Math.min(1, Math.max(0, ease * 1.4 - (i / all.length) * 0.4)); });
    });
    const cur = Math.min(4, Math.floor(p * 5));
    tag.textContent = `${String(cur + 1).padStart(2, '0')} · ${STAGE_NAMES[cur]}`;
  };
  const steps = $('#process-steps');
  steps.innerHTML = PROCESS.map((s) => `<li class="ps"><div class="ps__n" aria-hidden="true">${s.n}</div><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p><ul>${s.out.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></li>`).join('');
  const els = $$('.ps', steps);
  if (env.reduced) { els.forEach((e) => e.classList.add('is-on')); paint(0.999); return; }

  const run = $('#process-run'), stick = $('#process-stick'), track = $('#process-track'), box = scene.parentElement;
  const narrow = matchMedia('(max-width: 960px)');
  const bar = 72;                                                            // room kept for the top bar

  /* wide screens: give the drawing whatever height the steps leave, so the whole composition fits the window */
  function fit() {
    run.classList.remove('is-compact');
    run.style.removeProperty('--scene-h'); stick.style.removeProperty('--stick-top');
    if (narrow.matches) return;
    const chrome = () => stick.offsetHeight - scene.getBoundingClientRect().height;
    let room = innerHeight - bar - chrome() - 12;
    if (room < 150) { run.classList.add('is-compact'); room = innerHeight - bar - chrome() - 12; }
    run.style.setProperty('--scene-h', Math.max(96, Math.min(352, room)) + 'px');
    const h = stick.offsetHeight;
    run.style.setProperty('--stick-h', h + 'px');
    stick.style.setProperty('--stick-top', Math.max(bar, Math.round((innerHeight - h) / 2)) + 'px');
  }
  fit();
  ScrollTrigger.addEventListener('refreshInit', fit);

  /* the range is measured from what is on screen:
     wide   - from the composition rising past 55% of the window until just before it is released
     narrow - while the steps pass under the drawing, which stays stuck at the top for all of it */
  const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
  const stickTop = () => parseFloat(getComputedStyle(stick).top) || bar;
  const readLine = () => box.offsetHeight + (innerHeight - box.offsetHeight) * 0.6;
  const start = () => (narrow.matches ? topOf(track) - readLine() : topOf(run) - innerHeight * 0.55);
  const end = () => (narrow.matches
    ? topOf(track) + track.offsetHeight - readLine()
    : topOf(run) + run.offsetHeight - stick.offsetHeight - stickTop() - innerHeight * 0.12);

  paint(0);
  gsap.set('#process-fg', { scaleX: 0, svgOrigin: '0 30' });
  gsap.to('#process-fg', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: run, invalidateOnRefresh: true, start, end, scrub: 0.4, onUpdate: (s) => { els.forEach((e, i) => e.classList.toggle('is-on', s.progress >= i / els.length - 0.02)); paint(s.progress); } } });
}
