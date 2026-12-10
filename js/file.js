import { PROJECTS, STATUS, TECH, FILTERS } from './data.js';
import { $, $$, esc, img, iconSvg, statusDot, byId, techById, env } from './util.js';
import { lockScroll, unlockScroll } from './scroll.js';

const root = $('#file'), sheet = $('#file-sheet'), body = $('#file-body'), scrim = $('.file__scrim', root);
let current = null, opener = null, closing = false;

const arrow = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8"/></svg>';

function render(p) {
  const i = PROJECTS.indexOf(p);
  const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length], next = PROJECTS[(i + 1) % PROJECTS.length];
  const shots = p.images.slice(p.art ? 0 : 1);
  const cats = p.cats.map((c) => FILTERS.find((f) => f.id === c)?.label).filter(Boolean).join(' · ');
  body.style.setProperty('--accent', p.accent);
  body.innerHTML = `
    <div class="file__hero"><img src="${img(p.images[0])}" alt="${esc(p.name)} preview" width="1600" height="${p.art ? 1000 : 900}"></div>
    <div class="file__main">
      <header class="file__top" data-f>
        <p class="mono file__kind">${esc(p.kind)} · ${esc(cats)}</p>
        <h2 class="file__title" id="file-title">${esc(p.name)}</h2>
        <p class="file__tag">${esc(p.tagline)}</p>
        <div class="file__actions">
          ${p.live ? `<a class="btn btn--solid" href="${esc(p.live)}" target="_blank" rel="noopener">Visit live site ${arrow}</a>` : ''}
          ${p.repo ? `<a class="btn btn--line" href="${esc(p.repo)}" target="_blank" rel="noopener">View repository ${arrow}</a>` : ''}
          <span class="mono file__status">${statusDot(p.status)}</span>
        </div>
      </header>
      <div class="file__grid">
        <div data-f>
          <h3 class="mono file__h">Overview</h3><p class="file__text">${esc(p.desc)}</p>
          <h3 class="mono file__h">Objective</h3><p class="file__text">${esc(p.objective)}</p>
          <h3 class="mono file__h" style="margin-top:2.2rem">Key features</h3>
          <ul class="file__feat">${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        </div>
        <div data-f>
          <h3 class="mono file__h">Technology</h3>
          <ul class="file__stack">${p.stack.map((s) => { const t = techById(s); return t ? `<li>${iconSvg(t)}${esc(t.label)}</li>` : ''; }).join('')}</ul>
          ${p.note ? `<p class="file__note">${esc(p.note)}</p>` : ''}
          <h3 class="mono file__h" style="margin:2.2rem 0 1rem">${p.art ? 'Concept art' : 'In the browser'}</h3>
          <div class="file__shots ${shots.length < 2 ? 'is-one' : ''}">${shots.map((s) => `<img src="${img(s)}" alt="${esc(p.name)} ${p.art ? 'illustration' : 'screenshot'}" loading="lazy" width="1600" height="${p.art ? 1000 : 900}">`).join('')}</div>
          ${p.art ? '<p class="file__note">Original illustration drawn for this portfolio, because the project has no public deployment to capture.</p>' : ''}
        </div>
      </div>
      <nav class="file__rel" data-f aria-label="More projects">
        <button type="button" data-go="${prev.id}"><span class="mono">← Previous</span><span>${esc(prev.name)}</span></button>
        <button type="button" data-go="${next.id}" style="text-align:right"><span class="mono">Next →</span><span>${esc(next.name)}</span></button>
      </nav>
    </div>`;
  sheet.scrollTop = 0;
}

export function openProject(id, ev = {}) {
  const p = byId(id);
  if (!p) return;
  const { gsap } = window;
  const swap = !root.hidden && !closing;
  opener = swap ? opener : document.activeElement;
  current = p; render(p);
  history.replaceState(null, '', '#project-' + id);
  if (swap) { if (!env.reduced) gsap.from('[data-f]', { y: 30, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08 }); return; }
  root.hidden = false; lockScroll(); sheet.setAttribute('data-lenis-prevent', '');
  closing = false;
  if (env.reduced) { scrim.style.opacity = 1; sheet.style.clipPath = 'none'; sheet.focus({ preventScroll: true }); return; }
  gsap.killTweensOf([sheet, scrim]);
  const x = ev.x ?? innerWidth * 0.7, y = ev.y ?? innerHeight * 0.5;
  const sb = sheet.getBoundingClientRect();
  gsap.set(sheet, { clipPath: `circle(0px at ${x - sb.left}px ${y - sb.top}px)` });
  gsap.to(scrim, { opacity: 1, duration: 0.6 });
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40;
  gsap.to(sheet, { clipPath: `circle(${r}px at ${x - sb.left}px ${y - sb.top}px)`, duration: 1, ease: 'expo.inOut', onComplete: () => { sheet.style.clipPath = 'none'; } });
  gsap.from('.file__hero img', { scale: 1.25, duration: 1.4, ease: 'expo.out', delay: 0.15 });
  gsap.from('[data-f]', { y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1, delay: 0.45 });
  sheet.focus({ preventScroll: true });
}

export function closeProject() {
  if (root.hidden || closing) return;
  const { gsap } = window;
  const done = () => {
    root.hidden = true; sheet.style.clipPath = ''; scrim.style.opacity = ''; closing = false; unlockScroll();
    history.replaceState(null, '', location.pathname + location.search);
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  };
  if (env.reduced) return done();
  closing = true;
  gsap.killTweensOf([sheet, scrim]);                       // Close works even while the sheet is still opening
  gsap.to(scrim, { opacity: 0, duration: 0.6 });
  gsap.fromTo(sheet, { clipPath: 'inset(0 0 0 0%)' }, { clipPath: 'inset(0 0 0 100%)', duration: 0.8, ease: 'expo.inOut', onComplete: done });
}

export function initFile() {
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeProject();
    const g = e.target.closest('[data-go]'); if (g) openProject(g.dataset.go);
  });
  addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.key === 'Escape') closeProject();
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = $$('a[href], button', sheet).filter((n) => n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  /* deep links, e.g. index.html#project-pixtruct */
  const m = location.hash.match(/^#project-(.+)$/);
  if (m && byId(m[1])) setTimeout(() => openProject(m[1]), 900);
  /* anything marked data-open opens a file */
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (!o) return;
    e.preventDefault();
    openProject(o.dataset.open, { x: e.clientX || undefined, y: e.clientY || undefined });
  });
}
