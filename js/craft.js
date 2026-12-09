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
const DEPTH = new Set(['threed', 'cgi']); // these two enter with a camera-like move, the rest with a wipe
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
  let demo = null, token = 0, visible = false, current = null, started = false;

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
    if (id === current && demo) return;
    const my = ++token, d = DISCIPLINES.find((x) => x.id === id);
    current = id;
    btns.forEach((b) => b.setAttribute('aria-current', String(b.dataset.d === id)));
    setCopy(d); place();
    const animate = !first && !env.reduced && demo;
    host.setAttribute('aria-busy', 'true');
    if (animate) await gsap.to(host, { opacity: 0, y: 14, duration: 0.2, ease: 'power2.in' });
    if (my !== token) return;
    if (demo) { demo.destroy(); demo = null; }
    host.innerHTML = '';
    let next = null;
    try { next = await (await LOAD[id]())[id](host); }
    catch (err) {
      console.info('Demonstration unavailable (' + err.message + ')');
      host.innerHTML = `<div class="d d-fallback">${fallbackSvg}<p class="mono">This demonstration needs WebGL, which is not available here.</p></div>`;
    }
    if (my !== token) { next && next.destroy(); return; }
    demo = next; host.setAttribute('aria-busy', 'false');
    if (!env.reduced && !first) {
      if (DEPTH.has(id)) gsap.fromTo(host, { opacity: 0, scale: 0.93, rotationX: 9, transformPerspective: 900, y: 0 }, { opacity: 1, scale: 1, rotationX: 0, duration: 0.7, ease: 'expo.out', clearProps: 'transform' });
      else gsap.fromTo(host, { opacity: 0, y: 14, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.6, ease: 'power3.out', clearProps: 'clipPath,transform' });
    } else gsap.set(host, { opacity: 1, y: 0 });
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

export function initProcess() {
  const { gsap, ScrollTrigger } = window;
  const steps = $('#process-steps');
  steps.innerHTML = PROCESS.map((s) => `<li class="ps"><div class="ps__n" aria-hidden="true">${s.n}</div><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p><ul>${s.out.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></li>`).join('');
  const els = $$('.ps', steps);
  if (env.reduced) { els.forEach((e) => e.classList.add('is-on')); return; }
  gsap.set('#process-fg', { scaleX: 0, svgOrigin: '0 30' });
  gsap.to('#process-fg', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#process-track', start: 'top 70%', end: 'bottom 55%', scrub: 0.4, onUpdate: (s) => els.forEach((e, i) => e.classList.toggle('is-on', s.progress >= i / els.length - 0.02)) } });
}
