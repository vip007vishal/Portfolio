import { PROJECTS, TECH, GROUPS, SELF } from './data.js';
import { $, $$, esc, iconSvg, statusDot, env, whenVisible, mulberry, clamp, lerp } from './util.js';
import { openProject } from './file.js';

const LAV = '#d6ccff', EMBER = '#ff7a4d', VIOLET = '#9a78ff';
const SHORT = { 'Virtual Company Simulator': 'Company Simulator', 'Recruitment Management System': 'Recruitment CRM', 'DocShield / SecureDoc AI': 'DocShield', 'Smart Exam Planner': 'Exam Planner', '3D BMW Website': 'BMW 3D', 'Jeevan Dhara 365': 'Jeevan Dhara' };

export function initTech() {
  const wrap = $('#tech-wrap'), cv = $('#tech-canvas'), ctx = cv.getContext('2d');
  const legend = $('#tech-legend'), panel = $('#tech-panel'), hint = $('#tech-hint');

  /* ---------- graph ---------- */
  const projects = [...PROJECTS.map((p) => ({ id: p.id, name: p.name, stack: p.stack, accent: p.accent, p })), { id: SELF.id, name: SELF.name, stack: SELF.stack, accent: SELF.accent, self: true }];
  const nodes = [];
  const rnd = mulberry(5);
  const gi = Object.fromEntries(GROUPS.map((g, i) => [g.id, i]));
  const centers = GROUPS.map((_, i) => { const a = (i / GROUPS.length) * Math.PI * 2; return [Math.cos(a) * 0.74, (i % 2 ? 1 : -1) * 0.22, Math.sin(a) * 0.74]; });
  GROUPS.forEach((g) => {
    const mem = TECH.filter((t) => t.group === g.id);
    mem.forEach((t, k) => {
      const y = 1 - (k + 0.5) / mem.length * 2, rad = Math.sqrt(1 - y * y), th = k * 2.399963 + gi[g.id];
      const c = centers[gi[g.id]], s = 0.1 + 0.09 * Math.min(mem.length, 8) / 8;
      nodes.push({ kind: 'tech', id: t.id, t, label: t.label, x: c[0] + Math.cos(th) * rad * s * 1.5, y: c[1] + y * s * 1.6, z: c[2] + Math.sin(th) * rad * s * 1.5, r: 17, links: [] });
    });
  });
  projects.forEach((p, k) => {
    const n = projects.length, y = 1 - (k + 0.5) / n * 2, rad = Math.sqrt(1 - y * y), th = k * 2.399963;
    nodes.push({ kind: 'proj', id: p.id, p, label: SHORT[p.name] || p.name, x: Math.cos(th) * rad * 1.3, y: y * 1.05, z: Math.sin(th) * rad * 1.3, r: 10, links: [] });
  });
  nodes.forEach((n, i) => (n.i = i));
  const byKey = new Map(nodes.map((n) => [n.kind + ':' + n.id, n]));
  const edges = [];
  projects.forEach((p) => p.stack.forEach((tid) => { const a = byKey.get('tech:' + tid), b = byKey.get('proj:' + p.id); if (a && b) { edges.push([a, b]); a.links.push(b); b.links.push(a); } }));
  const centersN = GROUPS.map((g, i) => ({ g, c: centers[i] }));
  TECH.forEach((t) => { const n = byKey.get('tech:' + t.id); if (n) n.path = t.icon && window.ICONS && window.ICONS[t.icon] ? new Path2D(window.ICONS[t.icon]) : null; });

  /* ---------- state ---------- */
  let W = 0, H = 0, dpr = 1, R = 200;
  let yaw = 0.6, pitch = -0.25, vy = 0, vp = 0;
  let sel = null, hover = null, dragging = false, moved = 0, running = false, raf = 0, last = 0;
  const proj = []; // projected positions this frame

  function size() {
    const b = wrap.getBoundingClientRect(); W = b.width; H = b.height; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W * 0.36, H * 0.37) * (W < 700 ? 1.05 : 1);
  }
  const ro = new ResizeObserver(() => { size(); if (!running) draw(0); }); ro.observe(wrap);

  const related = () => {
    if (!sel) return null;
    const n = byKey.get(sel.kind + ':' + sel.id);
    return { n, set: new Set([n, ...n.links]) };
  };

  function project() {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = 3.4;
    const cx = W * (W > 960 ? 0.42 : 0.5), cyy = H * 0.5;
    nodes.forEach((n, i) => {
      const x1 = n.x * cy + n.z * sy, z1 = -n.x * sy + n.z * cy;
      const y2 = n.y * cp - z1 * sp, z2 = n.y * sp + z1 * cp;
      const s = f / (f - z2);
      proj[i] = { n, x: cx + x1 * R * s, y: cyy + y2 * R * s, s, z: z2 };
    });
  }

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    project();
    const rel = related();
    const P = (n) => proj[n.i];
    /* group halos + labels */
    ctx.font = '500 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
    centersN.forEach(({ g, c }) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = 3.4;
      const x1 = c[0] * cy + c[2] * sy, z1 = -c[0] * sy + c[2] * cy, y2 = c[1] * cp - z1 * sp, z2 = c[1] * sp + z1 * cp, s = f / (f - z2);
      const px = W * (W > 960 ? 0.42 : 0.5) + x1 * R * s, py = H * 0.5 + y2 * R * s;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, R * 0.34 * s);
      grad.addColorStop(0, 'rgba(124,77,255,.16)'); grad.addColorStop(1, 'rgba(124,77,255,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, R * 0.34 * s, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(214,204,255,${rel ? 0.18 : 0.38})`;
      ctx.fillText(g.label.toUpperCase(), px, py - R * 0.27 * s);
    });
    /* edges */
    ctx.lineWidth = 1;
    edges.forEach(([a, b]) => {
      const A = P(a), B = P(b);
      let al = 0.05 + 0.04 * ((A.z + B.z + 2) / 4);
      let col = '154,120,255', hi = false;
      if (rel) {
        const on = rel.set.has(a) && rel.set.has(b) && (a === rel.n || b === rel.n);
        al = on ? 0.75 : 0.015; if (on) { col = '255,170,130'; hi = true; }
      } else if (hover && (a === hover || b === hover)) { al = 0.6; col = '255,170,130'; hi = true; }
      ctx.strokeStyle = `rgba(${col},${al})`;
      ctx.beginPath(); ctx.moveTo(A.x, A.y);
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - 18 * Math.min(A.s, B.s);
      ctx.quadraticCurveTo(mx, my, B.x, B.y); ctx.stroke();
      if (hi && !env.reduced) { /* an energy pulse travels the highlighted connection */
        const t = ((performance.now() / 1700) + (a.i * 0.37 + b.i * 0.21)) % 1, u = 1 - t;
        const px = u * u * A.x + 2 * u * t * mx + t * t * B.x, py = u * u * A.y + 2 * u * t * my + t * t * B.y;
        ctx.fillStyle = '#ffd2bf'; ctx.shadowColor = '#ff7a4d'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(px, py, 2.2 * Math.min(A.s, B.s), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      }
    });
    /* nodes, far to near */
    const order = proj.slice().sort((a, b) => a.z - b.z);
    order.forEach((q) => {
      const n = q.n, isSel = rel && rel.n === n, isRel = rel && rel.set.has(n) && !isSel, dim = rel && !rel.set.has(n), isHov = hover === n;
      const depth = clamp((q.z + 1.4) / 2.6, 0.25, 1);
      const a = dim ? 0.14 : 0.35 + depth * 0.65;
      const r = n.r * q.s * (isHov || isSel ? 1.25 : 1);
      ctx.globalAlpha = a;
      if (n.kind === 'tech') {
        ctx.fillStyle = isSel ? VIOLET : '#1d1930'; ctx.strokeStyle = isSel || isRel || isHov ? LAV : 'rgba(214,204,255,.45)'; ctx.lineWidth = isSel ? 2 : 1;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = isSel ? '#fff' : LAV;
        if (n.path) { ctx.save(); ctx.translate(q.x - r * 0.56, q.y - r * 0.56); ctx.scale((r * 1.12) / 24, (r * 1.12) / 24); ctx.fill(n.path); ctx.restore(); }
        else { ctx.font = `500 ${Math.max(7, r * 0.7)}px "JetBrains Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.t.glyph || n.label.slice(0, 2), q.x, q.y + 1); ctx.textBaseline = 'alphabetic'; }
        if (isHov || isSel || (isRel && rel.n.kind === 'proj')) { ctx.font = '500 11px "Bricolage Grotesque", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ece8df'; ctx.fillText(n.label, q.x, q.y + r + 15); }
      } else {
        ctx.strokeStyle = EMBER; ctx.fillStyle = isSel ? EMBER : 'rgba(255,122,77,.22)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.38, 0, 7); ctx.fillStyle = EMBER; ctx.fill();
        if (!dim || isHov) { ctx.font = '500 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = isSel || isRel || isHov ? '#ffd2bf' : 'rgba(255,200,180,.75)'; ctx.fillText(n.label.toUpperCase(), q.x, q.y - r - 8); }
      }
      ctx.globalAlpha = 1;
    });
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((t - last) / 16.7, 3); last = t;
    if (!dragging) { yaw += vy * dt; pitch = clamp(pitch + vp * dt, -0.9, 0.7); vy *= 0.94; vp *= 0.94; if (!env.reduced && !hover) yaw += 0.0016 * dt; }
    draw(dt);
  }
  const play = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  let inView = false;
  whenVisible(wrap, () => { inView = true; play(); }, () => { inView = false; pause(); }, '80px');
  document.addEventListener('visibilitychange', () => (document.hidden || !inView ? pause() : play()));

  /* ---------- pointer ---------- */
  const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const pick = (x, y) => { let best = null, bd = 1e9; proj.forEach((q) => { const d = Math.hypot(q.x - x, q.y - y); if (d < q.n.r * q.s + 8 && d < bd) { bd = d; best = q.n; } }); return best; };
  let px = 0, py = 0;
  cv.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; [px, py] = at(e); cv.setPointerCapture(e.pointerId); wrap.classList.add('is-drag'); vy = vp = 0; });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = at(e);
    if (dragging) { const dx = x - px, dy = y - py; moved += Math.abs(dx) + Math.abs(dy); yaw += dx * 0.006; pitch = clamp(pitch + dy * 0.004, -0.9, 0.7); vy = dx * 0.0006; vp = dy * 0.0004; px = x; py = y; }
    else { const h = pick(x, y); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : ''; } }
    if (!running) draw(0);
  });
  const up = (e) => {
    if (!dragging) return; dragging = false; wrap.classList.remove('is-drag');
    if (moved < 6) { const [x, y] = at(e); const h = pick(x, y); h ? select(h.kind, h.id) : select(null); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { dragging = false; wrap.classList.remove('is-drag'); });
  cv.addEventListener('pointerleave', () => { hover = null; cv.style.cursor = ''; });

  /* ---------- legend + panel ---------- */
  legend.innerHTML = GROUPS.map((g) => `<div class="tg"><h3 class="mono">${esc(g.label)}</h3><div class="tg__chips">${TECH.filter((t) => t.group === g.id).map((t) => `<button class="chip" type="button" data-t="${t.id}" aria-pressed="false">${iconSvg(t)}${esc(t.label)}</button>`).join('')}</div></div>`).join('');
  const chips = $$('.chip', legend);
  /* smooth scrolling would swallow the wheel over these two scrollers, so hand it back while they overflow */
  const scrollers = [legend, panel];
  const nested = () => scrollers.forEach((n) => n.toggleAttribute('data-lenis-prevent', n.scrollHeight > n.clientHeight + 1 && getComputedStyle(n).overflowY !== 'visible'));
  const nro = new ResizeObserver(nested); scrollers.forEach((n) => nro.observe(n));

  function select(kind, id) {
    sel = kind && !(sel && sel.kind === kind && sel.id === id) ? { kind, id } : null;
    chips.forEach((c) => { const on = sel && sel.kind === 'tech' && sel.id === c.dataset.t; c.setAttribute('aria-pressed', String(!!on)); c.classList.toggle('is-dim', !!(sel && sel.kind === 'tech' && !on && false)); });
    renderPanel();
    if (!running) draw(0);
  }

  function renderPanel() {
    if (!sel) { panel.classList.remove('is-on'); hint.style.opacity = 1; return; }
    hint.style.opacity = 0;
    const n = byKey.get(sel.kind + ':' + sel.id);
    if (n.kind === 'tech') {
      const g = GROUPS.find((x) => x.id === n.t.group).label;
      const ps = n.links.filter((l) => !l.p.self);
      const self = n.links.find((l) => l.p.self);
      panel.innerHTML = `<button class="tp__x mono" type="button" data-x aria-label="Close panel">✕</button>
        <div class="tp__head"><span class="tp__ic">${iconSvg(n.t)}</span><div><h3 class="tp__t">${esc(n.t.label)}</h3><span class="mono tp__g">${esc(g)}</span></div></div>
        <p class="tp__use">${esc(n.t.use)}</p>
        <p class="mono tp__h">${ps.length ? `Used in ${ps.length} project${ps.length > 1 ? 's' : ''}` : 'Not yet in a published project'}${self ? ' · and this site' : ''}</p>
        <div class="tp__list">${ps.map((l) => `<button type="button" data-p="${l.id}"><span>${esc(l.p.name)}</span><i style="--c:${l.p.accent}"></i></button>`).join('')}</div>`;
    } else {
      const p = n.p.p, st = p ? statusDot(p.status) : '';
      panel.innerHTML = `<button class="tp__x mono" type="button" data-x aria-label="Close panel">✕</button>
        <div class="tp__head"><span class="tp__ic" style="border-color:${EMBER}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="${EMBER}"/></svg></span><div><h3 class="tp__t">${esc(n.p.name)}</h3><span class="mono tp__g">${p ? esc(p.kind) : 'The site you are on'}</span></div></div>
        ${p ? `<p class="tp__use">${esc(p.tagline)}</p><p class="mono" style="display:flex;gap:.5rem;align-items:center">${st}</p>` : '<p class="tp__use">Three.js, GSAP and Canvas, built without a framework. The hero, this graph and the laboratory are all hand-written.</p>'}
        <p class="mono tp__h">Built with</p>
        <div class="tp__list">${n.links.map((l) => `<button type="button" data-t="${l.id}"><span>${esc(l.label)}</span></button>`).join('')}</div>
        ${p ? `<button class="btn btn--line" type="button" data-p="${p.id}" style="--h:2.8rem;justify-self:start">Open the project file</button>` : ''}`;
    }
    panel.classList.add('is-on');
    panel.scrollTop = 0;
    requestAnimationFrame(nested);
  }

  panel.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) return select(null);
    const p = e.target.closest('[data-p]'); if (p) return openProject(p.dataset.p, { x: e.clientX, y: e.clientY });
    const t = e.target.closest('[data-t]'); if (t) { sel = null; select('tech', t.dataset.t); }
  });
  legend.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) select('tech', c.dataset.t); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel && $('#file').hidden) select(null); });
  renderPanel(); size(); draw(0);
}
