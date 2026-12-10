import { h, range, seg, bindSeg, bindRange, clamp } from './demo-kit.js';
import { img } from './util.js';

/* Every demo is (host) => { stop(), start(), destroy() }. They build real DOM, run only on demand and clean up after themselves. */

/* 01 · FULL-STACK: a request travelling through the stack (a local simulation: nothing is sent anywhere) */
export function fullstack(host) {
  const { gsap } = window;
  const nodes = [['Interface', 'React'], ['API', 'HTTP · JSON'], ['Logic', 'validate · allocate'], ['Database', 'PostgreSQL'], ['Response', '201 Created']];
  const root = h(`<div class="d d-fs">
    <div class="fs__pipe" id="fs-pipe">${nodes.map(([a, b], i) => `<div class="fs__n" data-i="${i}"><b>${a}</b><span class="mono">${b}</span></div>`).join('')}<i class="fs__pkt" aria-hidden="true"></i></div>
    <div class="fs__cols">
      <div><p class="mono fs__lbl">Request</p><pre class="fs__code" id="fs-req" aria-live="off">POST /api/halls/allocate\n{ "exam": "DBMS", "students": 60 }</pre></div>
      <div><p class="mono fs__lbl">Response</p><pre class="fs__code" id="fs-res">waiting…</pre></div>
    </div>
    <div class="fs__db"><p class="mono fs__lbl">table: allocations</p><table><thead><tr><th>id</th><th>exam</th><th>hall</th><th>seats</th><th>status</th></tr></thead><tbody id="fs-rows"><tr><td>101</td><td>OS</td><td>B1</td><td>48</td><td>allocated</td></tr><tr><td>102</td><td>NET</td><td>C2</td><td>72</td><td>allocated</td></tr></tbody></table></div>
    <div class="d__bar"><button class="d-btn" type="button" id="fs-run">Send request</button><span class="mono d__state" id="fs-st" role="status">idle</span></div>
  </div>`);
  host.appendChild(root);
  const pipe = root.querySelector('#fs-pipe'), pkt = root.querySelector('.fs__pkt'), els = [...root.querySelectorAll('.fs__n')];
  const st = root.querySelector('#fs-st'), res = root.querySelector('#fs-res'), rows = root.querySelector('#fs-rows'), btn = root.querySelector('#fs-run'), req = root.querySelector('#fs-req');
  const REQ = req.textContent;
  let tl = null, id = 103;
  /* layout offsets, not bounding boxes: an entrance transform or the lifted active node must not skew the packet */
  const centre = (el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 });
  let at = 0;
  const place = (i) => { at = i; const c = centre(els[i]); gsap.set(pkt, { x: c.x - 7, y: c.y - 7, rotation: 45 }); };
  const setNode = (i, msg) => { at = i; els.forEach((e, k) => e.classList.toggle('on', k === i)); st.textContent = msg; };
  function run() {
    if (tl) return;
    btn.disabled = true; res.textContent = 'waiting…'; req.textContent = REQ;
    rows.querySelectorAll('.new').forEach((r) => r.remove());
    const rid = id++;
    tl = gsap.timeline({ onComplete: () => { tl = null; btn.disabled = false; btn.textContent = 'Send again'; st.textContent = 'done · 214 ms (simulated)'; } });
    place(0); setNode(0, 'user presses “Allocate”');
    const hop = (i, msg, extra) => tl.add(() => setNode(i, msg)).to(pkt, { x: centre(els[i]).x - 7, y: centre(els[i]).y - 7, duration: 0.55, ease: 'power2.inOut' }, '<').add(extra || (() => {}), '>').to({}, { duration: 0.35 });
    hop(1, 'API validates the payload');
    hop(2, 'logic picks halls with free capacity', () => { root.querySelector('#fs-req').textContent = `POST /api/halls/allocate\n{ "exam": "DBMS", "students": 60 }\n→ hall A2 · 60 seats free`; });
    hop(3, 'row inserted in PostgreSQL', () => {
      const tr = h(`<table><tr class="new"><td>${rid}</td><td>DBMS</td><td>A2</td><td>60</td><td>allocated</td></tr></table>`).querySelector('tr');
      rows.appendChild(tr); gsap.from(tr, { backgroundColor: 'rgba(255,122,77,.55)', duration: 1.2 }); gsap.from(tr.children, { opacity: 0, y: 8, stagger: 0.05, duration: 0.4 });
    });
    tl.add(() => setNode(4, 'response travels back')).to(pkt, { x: centre(els[0]).x - 7, y: centre(els[0]).y - 7, duration: 0.8, ease: 'power2.inOut' }, '<')
      .add(() => { res.textContent = `201 Created\n{ "id": ${rid}, "hall": "A2",\n  "seats": 60, "status": "allocated" }`; setNode(0, 'interface shows the result'); });
  }
  btn.addEventListener('click', run);
  /* the hop targets are fixed when a request starts; if the pipe is re-laid out mid-flight, finish it and re-seat */
  let size = '';
  const ro = new ResizeObserver(() => { const s = pipe.offsetWidth + 'x' + pipe.offsetHeight; if (s === size) return; const first = !size; size = s; if (tl && !first) tl.progress(1); place(tl ? at : 0); });
  ro.observe(pipe);
  return { start() { tl && tl.play(); }, stop() { tl && tl.pause(); }, destroy() { ro.disconnect(); tl && tl.kill(); root.remove(); } };
}

/* 02 · CREATIVE FRONTEND: a real responsive page, art-directed live (container queries do the rearranging) */
export function frontend(host) {
  const root = h(`<div class="d d-fe">
    <div class="d__tools">
      ${seg('dev', 'Preview width', [['desktop', 'Desktop'], ['tablet', 'Tablet'], ['mobile', 'Mobile']], 'desktop')}
      ${seg('mode', 'Stage', [['rough', 'Rough'], ['polished', 'Polished']], 'polished')}
      ${range('fe-ts', 'Type scale', 80, 130, 100, 1, '%')}
      <label class="chk"><input type="checkbox" id="fe-guides"><span class="mono">Guides</span></label>
    </div>
    <div class="fe__stage d__grow"><div class="fe__scaler"><div class="fe__frame" data-dev="desktop">
      <div class="fe__page" id="fe-page">
        <nav class="fe__nav"><b>Morrow</b><span>Menu</span><span>Story</span><span>Visit</span></nav>
        <header class="fe__hero"><h4 class="fe__h">A slow morning, <em>framed.</em></h4><p>Linen, plate, pour, share. Photography leads; the layout steps aside.</p><span class="fe__cta">Reserve a table</span></header>
        <figure class="fe__fig"><img src="${img('morrow-2')}" alt="" loading="lazy" width="1600" height="900"></figure>
        <section class="fe__cards"><article><i></i><b>Pour</b><p>Single origin, brewed slowly.</p></article><article><i></i><b>Plate</b><p>Seasonal, simply done.</p></article><article><i></i><b>Share</b><p>Long tables, no rush.</p></article></section>
        <div class="fe__guides" aria-hidden="true">${'<i></i>'.repeat(12)}</div>
      </div>
    </div></div></div>
    <p class="d__cap mono" id="fe-cap">Desktop · 12 columns · cards in a row</p>
  </div>`);
  host.appendChild(root);
  const frame = root.querySelector('.fe__frame'), page = root.querySelector('#fe-page'), cap = root.querySelector('#fe-cap');
  const view = root.querySelector('.fe__stage'), scaler = root.querySelector('.fe__scaler');
  /* A transform does not change layout width, so the container queries see a true desktop, tablet or phone width on any screen. */
  const fit = () => {
    const flow = !!host.closest('.is-flow'), W = frame.offsetWidth, H = frame.offsetHeight;
    if (!W || !H) return;
    const k = Math.min(1, (view.clientWidth - 24) / W, flow ? 1 : (view.clientHeight - 24) / H);
    scaler.style.width = W * k + 'px'; scaler.style.height = H * k + 'px'; frame.style.transform = `scale(${k})`;
  };
  const ro = new ResizeObserver(fit); ro.observe(view); ro.observe(frame);
  const caps = { desktop: 'Desktop · 12 columns · cards in a row', tablet: 'Tablet · image drops under the text · cards in a row', mobile: 'Mobile · single column · cards stack' };
  bindSeg(root, 'dev', (v) => { frame.dataset.dev = v; cap.textContent = caps[v]; });
  bindSeg(root, 'mode', (v) => page.classList.toggle('is-rough', v === 'rough'));
  bindRange(root, 'fe-ts', (v) => page.style.setProperty('--ts', v / 100));
  root.querySelector('#fe-guides').addEventListener('change', (e) => page.classList.toggle('show-guides', e.target.checked));
  return { start() {}, stop() {}, destroy() { ro.disconnect(); root.remove(); } };
}

/* 04 · UI / UX: a clickable prototype of an exam-seating task (sample data) */
export function uiux(host) {
  const { gsap } = window;
  const exams = [['Database Systems', '130 students', 'DBMS'], ['Operating Systems', '96 students', 'OS'], ['Computer Networks', '72 students', 'CN']];
  const halls = [['Hall A', 60], ['Hall B', 48], ['Hall C', 72], ['Hall D', 40]];
  const root = h(`<div class="d d-ux">
    <ol class="ux__steps mono" aria-label="Task progress"><li class="on">Exams</li><li>Halls</li><li>Review</li><li>Done</li></ol>
    <div class="ux__app" id="ux-app"></div>
    <p class="d__cap mono" id="ux-cap" role="status">State: choosing an exam. Sample data, not a real system.</p>
  </div>`);
  host.appendChild(root);
  const app = root.querySelector('#ux-app'), steps = [...root.querySelectorAll('.ux__steps li')], cap = root.querySelector('#ux-cap');
  const S = { exam: 0, sel: new Set([0]) };
  let screen = 0;
  const need = () => parseInt(exams[S.exam][1], 10), have = () => [...S.sel].reduce((a, i) => a + halls[i][1], 0);
  const views = [
    () => `<h4>Upcoming exams</h4><ul class="ux__list">${exams.map((e, i) => `<li><div><b>${e[0]}</b><span class="mono">${e[1]}</span></div><button class="d-btn d-btn--sm" type="button" data-plan="${i}">Plan seating</button></li>`).join('')}</ul>`,
    () => `<h4>Choose halls <span class="mono">${exams[S.exam][2]}</span></h4><ul class="ux__halls">${halls.map((hl, i) => `<li><label><input type="checkbox" data-hall="${i}" ${S.sel.has(i) ? 'checked' : ''}><span><b>${hl[0]}</b><em class="mono">${hl[1]} seats</em></span></label></li>`).join('')}</ul>
      <div class="ux__meter"><i style="width:${Math.min(100, (have() / need()) * 100)}%"></i></div><p class="mono ux__sum" id="ux-sum">${have()} of ${need()} seats ${have() >= need() ? '· enough capacity' : '· add a hall'}</p>
      <div class="d__bar"><button class="d-btn d-btn--ghost d-btn--sm" type="button" data-back>Back</button><button class="d-btn d-btn--sm" type="button" data-next id="ux-next" ${have() >= need() ? '' : 'disabled'}>Review</button></div>`,
    () => `<h4>Review allocation</h4><div class="ux__grid" aria-hidden="true">${Array.from({ length: 60 }, (_, i) => `<i class="${i < Math.round(need() / 3) ? 'f' : ''}"></i>`).join('')}</div><p class="mono ux__sum">${exams[S.exam][0]} · ${need()} students · ${[...S.sel].map((i) => halls[i][0]).join(', ')}</p>
      <div class="d__bar"><button class="d-btn d-btn--ghost d-btn--sm" type="button" data-back>Change halls</button><button class="d-btn d-btn--sm" type="button" data-next>Confirm</button></div>`,
    () => `<div class="ux__done"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><path d="M12 21l6 6 11-13"/></svg><h4>Seating allocated</h4><p class="mono">${need()} seats · ${S.sel.size} hall${S.sel.size > 1 ? 's' : ''}</p><button class="d-btn d-btn--sm" type="button" data-restart>Plan another exam</button></div>`
  ];
  const note = ['State: choosing an exam. Sample data, not a real system.', 'State: halls selected change the capacity meter; Review stays disabled until capacity is enough.', 'State: reviewing before committing.', 'State: success. The task is complete.'];
  function go(n, dir = 1) {
    if (n < 0 || n >= views.length) return;
    while (app.children.length > 1) { gsap.killTweensOf(app.firstElementChild); app.firstElementChild.remove(); }
    const old = app.firstElementChild;
    if (old) { old.inert = true; gsap.killTweensOf(old); }
    const next = h(`<div class="ux__scr">${views[n]()}</div>`);
    app.appendChild(next);
    screen = n; steps.forEach((s, i) => s.classList.toggle('on', i <= n)); cap.textContent = note[n];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { old && old.remove(); return; }
    gsap.fromTo(next, { xPercent: 12 * dir, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
    old && gsap.to(old, { xPercent: -12 * dir, opacity: 0, duration: 0.3, onComplete: () => old.remove() });
    const parts = next.querySelectorAll('li, .ux__grid i, .ux__meter');
    if (parts.length) gsap.from(parts, { y: 10, opacity: 0, duration: 0.4, stagger: 0.04, delay: 0.1 });
  }
  app.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t || t.closest('.ux__scr') !== app.lastElementChild) return;
    if (t.dataset.plan != null) { S.exam = +t.dataset.plan; S.sel = new Set([0]); go(1); }
    else if (t.hasAttribute('data-next')) go(screen + 1);
    else if (t.hasAttribute('data-back')) go(screen - 1, -1);
    else if (t.hasAttribute('data-restart')) go(0, -1);
  });
  app.addEventListener('change', (e) => {
    const c = e.target.closest('[data-hall]'); if (!c || c.closest('.ux__scr') !== app.lastElementChild) return;
    c.checked ? S.sel.add(+c.dataset.hall) : S.sel.delete(+c.dataset.hall);
    const scr = app.lastElementChild, meter = scr.querySelector('.ux__meter i'), sum = scr.querySelector('#ux-sum'), nx = scr.querySelector('#ux-next');
    gsap.to(meter, { width: Math.min(100, (have() / need()) * 100) + '%', duration: 0.4 });
    sum.textContent = `${have()} of ${need()} seats ${have() >= need() ? '· enough capacity' : '· add a hall'}`; nx.disabled = have() < need();
  });
  go(0);
  return { start() {}, stop() {}, destroy() { root.remove(); } };
}

/* 05 · VISUAL DESIGN: a typographic poster studio using the site's own fonts */
export function visual(host) {
  const pal = { ink: ['#0c0a13', '#ece8df', '#7c4dff', 'Ink & violet'], bone: ['#ece8df', '#15121c', '#5b30d9', 'Bone & ink'], ember: ['#15121c', '#ff7a4d', '#d6ccff', 'Ember'], lav: ['#7c4dff', '#0c0a13', '#d6ccff', 'Violet field'] };
  const root = h(`<div class="d d-vs">
    <div class="d__fit vs__fit"><div class="vs__poster" id="vs-p" style="--bg:#0c0a13;--fg:#ece8df;--ac:#7c4dff;--w:700;--sz:1;--tr:-.04;--al:left">
      <div class="vs__grid" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
      <p class="vs__k mono">Issue 09 · Type &amp; grid</p>
      <h4 class="vs__t"><span>Type</span><span>sets</span><span>the <em>mood.</em></span></h4>
      <p class="vs__f mono" id="vs-f">Bricolage Grotesque · wght 700 · scale 1.00</p>
    </div></div>
    <div class="d__tools d__tools--col">
      ${range('vs-w', 'Weight', 200, 800, 700, 10)}
      ${range('vs-s', 'Scale', 70, 130, 100, 1, '%')}
      ${range('vs-t', 'Tracking', -8, 4, -4, 1)}
      ${seg('al', 'Alignment', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], 'left')}
      ${seg('pal', 'Palette', Object.entries(pal).map(([k, v]) => [k, v[3]]), 'ink')}
      <label class="chk"><input type="checkbox" id="vs-g"><span class="mono">Grid</span></label>
    </div></div>`);
  host.appendChild(root);
  const P = root.querySelector('#vs-p'), f = root.querySelector('#vs-f');
  const upd = () => { const w = P.style.getPropertyValue('--w'), s = (+P.style.getPropertyValue('--sz')).toFixed(2); f.textContent = `Bricolage Grotesque · wght ${w} · scale ${s}`; };
  bindRange(root, 'vs-w', (v) => { P.style.setProperty('--w', v); upd(); });
  bindRange(root, 'vs-s', (v) => { P.style.setProperty('--sz', v / 100); upd(); });
  bindRange(root, 'vs-t', (v) => P.style.setProperty('--tr', v / 100));
  bindSeg(root, 'al', (v) => P.style.setProperty('--al', v));
  bindSeg(root, 'pal', (v) => { const c = pal[v]; P.style.setProperty('--bg', c[0]); P.style.setProperty('--fg', c[1]); P.style.setProperty('--ac', c[2]); });
  root.querySelector('#vs-g').addEventListener('change', (e) => P.classList.toggle('show-grid', e.target.checked));
  return { start() {}, stop() {}, destroy() { root.remove(); } };
}
