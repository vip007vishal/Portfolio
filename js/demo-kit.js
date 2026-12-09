/* Small helpers shared by the nine capability demonstrations. */
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export const range = (id, label, min, max, val, step = 1, unit = '') =>
  `<label class="ctl" for="${id}"><span class="mono">${label}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-unit="${unit}"><output class="mono" for="${id}">${val}${unit}</output></label>`;

export const seg = (name, label, opts, sel) =>
  `<div class="seg" role="radiogroup" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === sel}" data-${name}="${v}">${t}</button>`).join('')}</div>`;

/* radiogroup behaviour for .seg: arrow keys move, click selects */
export function bindSeg(root, name, on) {
  const segs = root.querySelectorAll(`[data-${name}]`);
  const set = (b, focus) => { segs.forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); if (focus) b.focus(); on(b.dataset[name]); };
  segs.forEach((b, i) => {
    b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
    b.addEventListener('click', () => set(b));
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); set(segs[(i + d + segs.length) % segs.length], true); }
    });
  });
}

/* keeps <output> in step with its range input */
export function bindRange(root, id, on) {
  const i = root.querySelector('#' + id), o = i.parentElement.querySelector('output');
  const f = () => { o.textContent = i.value + (i.dataset.unit || ''); on(+i.value); };
  i.addEventListener('input', f);
  return i;
}

/* pointer drag with capture; fn gets (x, y) relative to el's box in 0..1 */
export function drag(el, fn, start, end) {
  let on = false;
  const pos = (e) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  el.addEventListener('pointerdown', (e) => { if (e.button > 0) return; on = true; el.setPointerCapture(e.pointerId); start && start(e); fn(...pos(e), e); });
  el.addEventListener('pointermove', (e) => { if (on) fn(...pos(e), e); });
  const up = (e) => { if (!on) return; on = false; end && end(e); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const fmtT = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
