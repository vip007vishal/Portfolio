import { $, $$, env, clamp, lerp, byId, img, esc } from './util.js';

/* HAND-OFF: Cosmos -> Selected Work, as one picture.
   The emphasised words of the last statement gather into a point of light, the point opens like an aperture onto the
   first project's picture, and that frame then settles exactly onto the Selected Work stage. Nothing is animated over
   time: every frame is computed from the scroll position, so it reverses exactly and never takes over scrolling.
   The frame uses the same file, crop, scrim and title as the real BMW scene, so the final swap is invisible. */

const ease = (t) => t * t * (3 - 2 * t);
const seg = (v, a, b) => clamp((v - a) / (b - a), 0, 1);

export function initHandoff() {
  if (env.reduced) return;                                                     // reduced motion: the flow goes straight to the exhibition
  const root = document.documentElement, cos = $('#cosmos'), stick = $('#cosmos-stick'), work = $('#work'), stage = $('#work-stage');
  const q = $('.q--last', cos);
  if (!cos || !stage || !q) return;
  const p = byId('bmw');

  const el = document.createElement('div');
  el.className = 'portal'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<i class="portal__spark"></i><div class="portal__frame"><img class="portal__img" alt="" decoding="async">
    <i class="xb__scrim"></i><p class="xb__mega">M4 CS</p>
    <p class="portal__meta mono"><span>Selected work · 01 / 06</span><b>${esc(p.name)}</b><span>${esc(p.kind)}</span></p></div>`;
  document.body.appendChild(el);
  const frame = $('.portal__frame', el), pic = $('.portal__img', el), meta = $('.portal__meta', el), spark = $('.portal__spark', el);

  /* the picture is fetched and decoded long before it is needed; until then the transition simply does not happen */
  let ready = false;
  const load = (src) => {
    ready = false; pic.src = src;
    pic.decode().then(() => { ready = true; render(); }).catch(() => { /* failed: the page scrolls on to Selected Work as normal */ });
  };
  load(img(p.images[0]));

  const extras = $$('.q__idx, .q__facts', q);
  let words = null, point = [0, 0], on = false, skip = false;

  function measure() {                                                         // layout boxes of the wrappers; the words inside are GSAP's
    const all = $$('.wd', q);
    all.forEach((w) => (w.style.transform = ''));
    const box = all.map((w) => { const r = w.getBoundingClientRect(), o = stick.getBoundingClientRect(); return { w, em: !!w.closest('em'), x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top }; });
    const em = box.filter((b) => b.em);
    point = [em.reduce((s, b) => s + b.x, 0) / em.length, em.reduce((s, b) => s + b.y, 0) / em.length];
    words = box;
  }
  function dissolve(a) {
    for (const b of words) {
      const t = b.em ? ease(a) : 0;
      b.w.style.transform = a && b.em ? `translate(${(point[0] - b.x) * t}px, ${(point[1] - b.y) * t}px) scale(${1 - 0.96 * ease(Math.min(1, a * 1.6))})` : '';
      b.w.style.opacity = a ? String(1 - (b.em ? seg(a, 0.35, 0.85) : seg(a, 0, 0.45))) : '';
    }
    extras.forEach((r) => (r.style.visibility = a > 0.35 ? 'hidden' : ''));
  }
  function off() {
    if (!on) return;
    on = false; el.classList.remove('is-on'); root.classList.remove('portal-on'); stage.style.opacity = '';
    if (words) dissolve(0);
    words = null;
  }

  function render() {
    const vw = root.clientWidth, vh = innerHeight;
    const c = cos.getBoundingClientRect(), span = c.height - stick.offsetHeight;
    const prog = span > 0 ? -c.top / span : 0;
    const land = clamp((vh - work.getBoundingClientRect().top) / (vh * 0.96), 0, 1);       // 1 = the work section has arrived
    if (prog < 0.885 || land >= 1) { skip = false; return off(); }
    if (!on) {
      const live = $('.xs--bmw .xb__img', stage)?.getAttribute('src');                    // the visitor may have switched its view
      if (live && live !== pic.getAttribute('src')) load(live);
      if (!ready || skip) { skip = true; return; }                                       // never start with an unloaded picture
      on = true; el.classList.add('is-on'); root.classList.add('portal-on');
      dispatchEvent(new Event('work:lead'));
      measure();
    }
    const a = seg(prog, 0.885, 0.93), open = ease(seg(prog, 0.918, 0.99)), settle = ease(seg(land, 0, 0.9));
    dissolve(a);

    const [px, py] = point;
    spark.style.transform = `translate(${px}px, ${py}px) scale(${0.3 + 0.9 * seg(a, 0.35, 1)})`;
    spark.style.opacity = String(seg(a, 0.45, 0.9) * (1 - seg(open, 0, 0.35)));

    const to = stage.getBoundingClientRect();
    /* travel towards where the stage will be when the frame arrives (land = 0.9), not where it is now: the picture
       then moves one way only, and rides the real stage from there on */
    const rest = to.top + (Math.min(land, 0.9) - 0.9) * 0.96 * vh;
    const x = lerp(0, to.left, settle), y = land < 0.9 ? lerp(0, rest, settle) : to.top;
    Object.assign(frame.style, { left: x + 'px', top: y + 'px', width: lerp(vw, to.width, settle) + 'px', height: lerp(vh, to.height, settle) + 'px' });
    const reach = Math.hypot(Math.max(px, vw - px), Math.max(py, vh - py)) + 2;
    frame.style.clipPath = open >= 1 || land > 0 ? 'none' : `circle(${open * reach}px at ${px}px ${py}px)`;
    frame.style.visibility = open > 0 || land > 0 ? 'visible' : 'hidden';
    pic.style.transform = `scale(${1 + 0.16 * (1 - Math.max(open, settle))})`;
    meta.style.opacity = String(seg(open, 0.65, 1) * (1 - seg(land, 0, 0.35)));
    el.style.opacity = String(1 - seg(land, 0.9, 1));                                    // identical pictures by now
    stage.style.opacity = land < 0.9 ? '0' : '';                                         // only ever one copy on screen
  }

  addEventListener('scroll', render, { passive: true });
  addEventListener('resize', () => { if (on) measure(); render(); });
  render();
}
