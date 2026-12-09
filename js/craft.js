import { DISCIPLINES, PROCESS } from './data.js';
import { $, $$, esc, byId, env } from './util.js';

/* the nine demonstrations are separate chunks, fetched only when a visitor reaches the section */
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
/* Every discipline arrives in a way that belongs to it, not one shared wipe. */
const sel = (h, q) => [...h.querySelectorAll(q)];
const ENTER = {
  fullstack: (h, g) => g.fromTo(h, { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0)', duration: 0.75, ease: 'power3.inOut', clearProps: 'clipPath,transform' }),                                // the data path resolves left to right
  frontend: (h, g) => { g.fromTo(h, { opacity: 0, scaleX: 0.9, transformOrigin: '50% 0' }, { opacity: 1, scaleX: 1, duration: 0.6, ease: 'expo.out', clearProps: 'transform' }); g.from(sel(h, '.fe__nav, .fe__hero, .fe__fig, .fe__cards article'), { y: 22, opacity: 0, stagger: 0.07, duration: 0.55, delay: 0.12, ease: 'power3.out' }); }, // the page lays itself out
  threed: (h, g) => g.fromTo(h, { opacity: 0, scale: 0.93, rotationX: 9, transformPerspective: 900, y: 0 }, { opacity: 1, scale: 1, rotationX: 0, duration: 0.7, ease: 'expo.out', clearProps: 'transform' }),                       // a camera move
  uiux: (h, g) => { g.fromTo(h, { opacity: 0, xPercent: 6 }, { opacity: 1, xPercent: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform' }); g.from(sel(h, '.ux__steps li'), { opacity: 0, y: 8, stagger: 0.06, duration: 0.4, delay: 0.1 }); }, // one screen into the next
  visual: (h, g) => g.fromTo(h, { opacity: 0, clipPath: 'polygon(0 0, 0 0, -25% 100%, 0 100%)', scale: 1.03 }, { opacity: 1, clipPath: 'polygon(0 0, 125% 0, 100% 100%, 0 100%)', scale: 1, duration: 0.8, ease: 'power3.inOut', clearProps: 'clipPath,transform' }), // a slanted, grid-aligned wipe
  cgi: (h, g) => g.fromTo(h, { opacity: 0, clipPath: 'circle(0% at 50% 45%)', filter: 'brightness(1.8) saturate(1.6)' }, { opacity: 1, clipPath: 'circle(78% at 50% 45%)', filter: 'brightness(1) saturate(1)', duration: 0.85, ease: 'power2.out', clearProps: 'clipPath,filter' }), // an iris, like a lens opening
  motion: (h, g) => { g.fromTo(h, { opacity: 0, clipPath: 'inset(100% 0 0 0)' }, { opacity: 1, clipPath: 'inset(0% 0 0 0)', duration: 0.7, ease: 'power3.out', clearProps: 'clipPath' }); g.from(sel(h, '.mo__kf b'), { scale: 0, stagger: 0.12, duration: 0.5, delay: 0.35, ease: 'back.out(2.5)' }); }, // keyframes pop in on the timeline
  video: (h, g) => { g.fromTo(h, { opacity: 0, clipPath: 'inset(0 50% 0 50%)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0%)', duration: 0.7, ease: 'expo.out', clearProps: 'clipPath' }); g.from(sel(h, '.vd__row'), { xPercent: -6, opacity: 0, stagger: 0.08, duration: 0.5, delay: 0.2, ease: 'power3.out' }); }, // the cut opens from the playhead
  photo: (h, g) => g.fromTo(h, { opacity: 0, clipPath: 'inset(0 0 0 100%)' }, { opacity: 1, clipPath: 'inset(0 0 0 0%)', duration: 0.75, ease: 'power3.inOut', clearProps: 'clipPath' })                                                    // a mask slides through the picture
};
const fallbackSvg = '<svg viewBox="0 0 400 300" fill="none" stroke="#d6ccff" stroke-width="1.4" role="img" aria-label="Wireframe sculpture (3D unavailable on this device)"><polygon points="200,50 286,100 286,200 200,250 114,200 114,100"/><path d="M200 150V250M200 150L114 100M200 150L286 100"/></svg>';

export function initCraft() {
  const { gsap } = window;
  const list = $('#craft-list'), stage = $('#craft-stage');
  list.innerHTML = DISCIPLINES.map((d, i) => `<li data-li="${d.id}"><button class="craft__btn" type="button" data-d="${d.id}" aria-current="${i === 0}" aria-controls="craft-stage"><span class="mono">${d.n}</span><span>${esc(d.title)}</span></button></li>`).join('');
  stage.innerHTML = `<header class="cs__head"><p class="mono cs__idx" id="cs-idx"></p><p class="cs__body" id="cs-body"></p></header>
    <div class="cs__demo" id="craft-demo" aria-busy="false"></div>
    <p class="cs__note mono" id="cs-note"></p>
    <div class="cs__proof" id="cs-proof"></div>`;
  stage.removeAttribute('aria-live');
  const host = $('#craft-demo'), btns = $$('.craft__btn', list);
  let demo = null, token = 0, visible = false, current = null, started = false, build = Promise.resolve();

  const setCopy = (d) => {
    $('#cs-idx').textContent = `${d.n} / 09 · ${d.title}`;
    $('#cs-body').textContent = d.body;
    $('#cs-note').textContent = NOTE[d.id];
    $('#cs-proof').innerHTML = `<span class="mono">Seen in</span>${d.proof.map((p) => `<button type="button" data-open="${p}">${esc(byId(p).name)}</button>`).join('')}`;
  };
  const place = () => { /* phones: the stage opens inside the chosen row, like an accordion */
    const narrow = matchMedia('(max-width: 900px)').matches, li = list.querySelector(`[data-li="${current}"]`);
    if (narrow && li) li.appendChild(stage); else if (stage.parentElement !== $('.craft__grid')) $('.craft__grid').appendChild(stage);
  };
  async function show(id, first = false) {
    if (id === current && demo && !first) return;
    const my = ++token, d = DISCIPLINES.find((x) => x.id === id);
    current = id;
    btns.forEach((b) => b.setAttribute('aria-current', String(b.dataset.d === id)));
    setCopy(d); place();
    const animate = !first && !env.reduced && demo;
    host.setAttribute('aria-busy', 'true');
    if (animate) await gsap.to(host, { opacity: 0, y: 14, duration: 0.2, ease: 'power2.in' });
    if (my !== token) return;
    /* Builds run one at a time. Two overlapping builds would both claim the shared 3D canvas, and a stale one tearing
       down could remove it from the demonstration that is actually on screen. */
    let next = null, failure = null;
    build = build.then(async () => {
      if (my !== token) return;                      // superseded while waiting: never even start
      if (demo) { demo.destroy(); demo = null; }
      host.innerHTML = '';
      try { next = await (await LOAD[id]())[id](host); }
      catch (err) { failure = err; console.info('Demonstration unavailable (' + (err && err.message) + ')'); }
      if (my !== token && next) { next.destroy(); next = null; }
    });
    await build;
    if (my !== token) return;
    if (failure) {
      const gl = failure.code === 'WEBGL';
      host.innerHTML = `<div class="d d-fallback">${gl ? fallbackSvg : ''}<p class="mono">${gl ? 'This demonstration needs WebGL, which is not available on this device.' : 'This demonstration could not be loaded.'}</p>${gl ? '' : '<button class="btn btn--line" type="button" data-retry>Try again</button>'}</div>`;
      const rb = host.querySelector('[data-retry]'); if (rb) rb.onclick = () => { current = null; show(id); };
      host.setAttribute('aria-busy', 'false'); gsap.set(host, { opacity: 1, y: 0 });
      return;
    }
    demo = next; host.setAttribute('aria-busy', 'false');
    if (!env.reduced && !first) ENTER[id](host, gsap);
    else gsap.set(host, { opacity: 1, y: 0 });
    if (demo && visible && !document.hidden) demo.start();
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('.craft__btn'); if (b) show(b.dataset.d); });
  list.addEventListener('keydown', (e) => {
    const i = btns.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (i >= 0 && d) { e.preventDefault(); btns[(i + d + btns.length) % btns.length].focus(); }
  });
  matchMedia('(max-width: 900px)').addEventListener('change', place);

  /* build the first demonstration only when the section is near, and run only the visible one */
  const io = new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !started) { started = true; show(DISCIPLINES[0].id, true); }
    else if (demo) (visible && !document.hidden ? demo.start() : demo.stop());
  }, { rootMargin: '200px 0px' });
  io.observe(host);
  document.addEventListener('visibilitychange', () => { if (demo) (document.hidden || !visible ? demo.stop() : demo.start()); });
  setCopy(DISCIPLINES[0]); current = DISCIPLINES[0].id;
}

/* A small project assembles itself as the process advances: one scene, five stages. */
const DOTS = [[160, 60], [330, 40], [470, 78], [590, 52], [250, 250], [420, 262], [560, 240], [700, 90], [820, 60], [900, 150], [760, 250], [180, 150]];
const SCENE = [
  /* 1 discover: references scatter in and the outline of the thing to be built is found */
  `<g data-k="0">${DOTS.map(([x, y], i) => `<circle class="f" cx="${x}" cy="${y}" r="${3 + (i % 3)}" fill="#5b30d9"/>`).join('')}<rect class="d" pathLength="1" x="120" y="30" width="500" height="240" stroke="#15121c" stroke-width="1.5"/></g>`,
  /* 2 concept: one strong idea */
  `<g data-k="1"><circle class="f" cx="270" cy="130" r="70" fill="#7c4dff" fill-opacity=".16"/><path class="d" pathLength="1" d="M200 130a70 70 0 1 0 140 0a70 70 0 1 0-140 0" stroke="#5b30d9" stroke-width="2.5"/><path class="d" pathLength="1" d="M360 200L520 70" stroke="#15121c" stroke-width="2"/></g>`,
  /* 3 design: layout, type and rhythm */
  `<g data-k="2"><path class="d" pathLength="1" d="M287 30V270M453 30V270M120 150H620" stroke="#15121c" stroke-opacity=".25"/><rect class="f" x="150" y="62" width="250" height="18" fill="#15121c"/><rect class="f" x="150" y="92" width="170" height="18" fill="#15121c" fill-opacity=".55"/><rect class="d" pathLength="1" x="150" y="190" width="130" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="d" pathLength="1" x="300" y="190" width="130" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="d" pathLength="1" x="450" y="190" width="140" height="62" stroke="#15121c" stroke-width="1.5"/><rect class="f" x="470" y="62" width="120" height="100" fill="#7c4dff" fill-opacity=".85"/></g>`,
  /* 4 engineer: structure and data behind the surface */
  `<g data-k="3"><rect class="d" pathLength="1" x="720" y="40" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><rect class="d" pathLength="1" x="720" y="130" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><rect class="d" pathLength="1" x="720" y="220" width="200" height="60" stroke="#15121c" stroke-width="1.5"/><path class="d" pathLength="1" d="M620 70H720M620 150H720M620 230H680V250H720" stroke="#5b30d9" stroke-width="2"/><path class="d" pathLength="1" d="M820 100V130M820 190V220" stroke="#5b30d9" stroke-width="2"/><circle class="f" cx="620" cy="70" r="5" fill="#5b30d9"/><circle class="f" cx="620" cy="150" r="5" fill="#5b30d9"/><circle class="f" cx="620" cy="230" r="5" fill="#5b30d9"/><path class="d" pathLength="1" d="M742 70h40M742 160h60M742 250h28" stroke="#15121c" stroke-opacity=".5"/></g>`,
  /* 5 refine: the details that make it feel finished */
  `<g data-k="4"><path class="d" pathLength="1" d="M150 120H400" stroke="#ff7a4d" stroke-width="3"/><rect class="d" pathLength="1" x="108" y="18" width="524" height="264" stroke="#7c4dff" stroke-width="2"/><path class="d" pathLength="1" d="M940 24l12 14 24-30" stroke="#ff7a4d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`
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
      $$('.d', g).forEach((e) => { e.style.strokeDasharray = 1; e.style.strokeDashoffset = 1 - ease; });
      $$('.f', g).forEach((e, i, all) => { e.style.opacity = Math.min(1, Math.max(0, ease * 1.4 - (i / all.length) * 0.4)); });
    });
    const cur = Math.min(4, Math.floor(p * 5));
    tag.textContent = `${String(cur + 1).padStart(2, '0')} · ${STAGE_NAMES[cur]}`;
  };
  const absTop = (el) => el.getBoundingClientRect().top + window.scrollY;   // measured against the live viewport, so a 1080p screen starts when the scene appears
  const steps = $('#process-steps');
  steps.innerHTML = PROCESS.map((s) => `<li class="ps"><div class="ps__n" aria-hidden="true">${s.n}</div><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p><ul>${s.out.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></li>`).join('');
  const els = $$('.ps', steps);
  if (env.reduced) { els.forEach((e) => e.classList.add('is-on')); paint(0.999); return; }
  paint(0);
  gsap.set('#process-fg', { scaleX: 0, svgOrigin: '0 30' });
  gsap.to('#process-fg', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: scene, invalidateOnRefresh: true, start: () => absTop(scene) - innerHeight * 0.88, end: () => Math.max(absTop(scene) - innerHeight * 0.88 + innerHeight * 0.7, absTop($('#process-track')) + $('#process-track').offsetHeight - innerHeight * 0.62), scrub: 0.4, onUpdate: (s) => { els.forEach((e, i) => e.classList.toggle('is-on', s.progress >= i / els.length - 0.02)); paint(s.progress); } } });
}
