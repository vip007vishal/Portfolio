import { h, range, seg, bindSeg, bindRange, drag, clamp, fmtT } from './demo-kit.js';
import { img } from './util.js';

/* 07 · ANIMATION & MOTION: keyframes, a draggable playhead, and an easing curve that is the animation's real easing */
export function motion(host) {
  const { gsap } = window;
  const eases = [['power2.inOut', 'Smooth'], ['expo.out', 'Snap'], ['back.out(1.7)', 'Overshoot'], ['elastic.out(1,0.4)', 'Elastic'], ['steps(6)', 'Steps']];
  const KEYS = [{ t: 0, p: 0 }, { t: 0.45, p: 0.5 }, { t: 1, p: 1 }];   // time (0..1) and position along the path (0..1)
  const root = h(`<div class="d d-mo">
    <div class="mo__grid">
      <div class="mo__view"><svg viewBox="0 0 400 220" aria-label="An object travelling along a curved path" role="img"><path id="mo-path" d="M30 170 C100 170 110 50 200 60 S320 170 370 50" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="4 6"/><g id="mo-keys"></g><g id="mo-ball"><circle r="13"/><circle r="5" class="c"/></g></svg></div>
      <div class="mo__curve"><svg viewBox="0 -40 120 160" aria-label="Easing curve of the current segment" role="img"><path d="M10 110H110M10 110V10" stroke="currentColor" stroke-opacity=".3" fill="none"/><path id="mo-c" fill="none" stroke="currentColor" stroke-width="2"/><circle id="mo-cd" r="4"/></svg><p class="mono" id="mo-en">power2.inOut</p></div>
    </div>
    <div class="mo__tl" id="mo-tl" role="slider" tabindex="0" aria-label="Timeline playhead" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <div class="mo__ruler">${Array.from({ length: 11 }, (_, i) => `<i style="left:${i * 10}%"></i>`).join('')}</div>
      <div class="mo__kf">${KEYS.map((k) => `<b style="left:${k.t * 100}%"></b>`).join('')}</div>
      <div class="mo__ph" id="mo-ph"><i></i></div>
    </div>
    <div class="d__tools">${seg('ez', 'Easing preset', eases, 'power2.inOut')}</div>
    <div class="d__bar"><button class="d-btn d-btn--sm" id="mo-play" type="button">Play</button><button class="d-btn d-btn--ghost d-btn--sm" id="mo-re" type="button">Replay</button><span class="mono d__state" id="mo-t">0.00 s · segment 1/2</span></div>
  </div>`);
  host.appendChild(root);
  const path = root.querySelector('#mo-path'), ball = root.querySelector('#mo-ball'), L = path.getTotalLength();
  const ph = root.querySelector('#mo-ph'), tl = root.querySelector('#mo-tl'), tt = root.querySelector('#mo-t'), cd = root.querySelector('#mo-cd'), cpath = root.querySelector('#mo-c'), en = root.querySelector('#mo-en');
  root.querySelector('#mo-keys').innerHTML = KEYS.map((k) => { const pt = path.getPointAtLength(k.p * L); return `<rect x="${pt.x - 5}" y="${pt.y - 5}" width="10" height="10" transform="rotate(45 ${pt.x} ${pt.y})" fill="currentColor" fill-opacity=".8"/>`; }).join('');
  let easeName = 'power2.inOut', ease = gsap.parseEase(easeName), tw = null;
  const S = { t: 0 }, DUR = 2.4;
  const drawCurve = () => { let d = ''; for (let i = 0; i <= 60; i++) { const x = i / 60; d += `${i ? 'L' : 'M'}${10 + x * 100} ${110 - ease(x) * 100} `; } cpath.setAttribute('d', d); };
  /* overshooting eases leave the 0..1 range: carry the object past the end of the path instead of clamping it */
  function along(p) {
    const q = clamp(p, 0, 1), pt = path.getPointAtLength(q * L);
    if (p === q) return pt;
    const n = path.getPointAtLength(p > 1 ? L - 1 : 1), d = (p - q) * L;
    return { x: pt.x + (pt.x - n.x) * Math.abs(d), y: pt.y + (pt.y - n.y) * Math.abs(d) };
  }
  function render() {
    let k = 0; while (k < KEYS.length - 2 && S.t > KEYS[k + 1].t) k++;
    const a = KEYS[k], b = KEYS[k + 1], x = clamp((S.t - a.t) / (b.t - a.t), 0, 1), e = ease(x);
    const p = a.p + (b.p - a.p) * e, pt = along(p);
    ball.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
    ph.style.left = S.t * 100 + '%'; tl.setAttribute('aria-valuenow', Math.round(S.t * 100));
    cd.setAttribute('cx', 10 + x * 100); cd.setAttribute('cy', 110 - e * 100);
    tt.textContent = `${(S.t * DUR).toFixed(2)} s · segment ${k + 1}/2`;
  }
  const play = (from) => { tw && tw.kill(); if (from != null) S.t = from; if (S.t >= 1) S.t = 0; root.querySelector('#mo-play').textContent = 'Pause'; tw = gsap.to(S, { t: 1, duration: DUR * (1 - S.t), ease: 'none', onUpdate: render, onComplete: () => (root.querySelector('#mo-play').textContent = 'Play') }); };
  const pause = () => { tw && tw.kill(); tw = null; root.querySelector('#mo-play').textContent = 'Play'; };
  root.querySelector('#mo-play').addEventListener('click', () => (tw && !tw.paused() && tw.progress() < 1 ? pause() : play()));   // a finished or scrolled-away tween counts as stopped
  root.querySelector('#mo-re').addEventListener('click', () => play(0));
  bindSeg(root, 'ez', (v) => { easeName = v; ease = gsap.parseEase(v); en.textContent = v; drawCurve(); render(); });
  drag(tl, (x) => { S.t = clamp(x, 0, 1); render(); }, pause);
  tl.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 0.03 : e.key === 'ArrowLeft' ? -0.03 : 0; if (d) { e.preventDefault(); pause(); S.t = clamp(S.t + d, 0, 1); render(); } });
  drawCurve(); render();
  return { start() { tw && tw.resume(); }, stop() { tw && tw.pause(); }, destroy() { tw && tw.kill(); root.remove(); } };
}

/* 08 · VIDEO EDITING: a working timeline: trim, toggle tracks, scrub, play a short image-based sequence */
export function video(host) {
  const DUR = 12;
  const clips = [
    { id: 'a', track: 0, a: 0, b: 4.2, src: img('curalor-thumb'), name: 'Opening' },
    { id: 'b', track: 0, a: 4.2, b: 8, src: img('bmw-thumb'), name: 'Showroom' },
    { id: 'c', track: 0, a: 8, b: 12, src: img('morrow-thumb'), name: 'Close' },
    { id: 't1', track: 1, a: 0.8, b: 3.8, text: 'Selected work', name: 'Title 1' },
    { id: 't2', track: 1, a: 8.6, b: 11.4, text: 'Vishal V P', name: 'Title 2' }
  ];
  const on = [true, true, true];
  const root = h(`<div class="d d-vd">
    <div class="vd__mon d__grow"><div class="d__fit vd__fit"><div class="vd__pic" id="vd-pic"><img alt="" id="vd-img" width="640" height="360"><span class="vd__title" id="vd-title"></span><em class="vd__none mono" id="vd-none">No clip at playhead</em></div></div><p class="mono vd__tc" id="vd-tc">00:00.0</p></div>
    <div class="vd__tl" id="vd-tl" tabindex="0" role="slider" aria-label="Timeline playhead. Arrow keys step, space plays." aria-valuemin="0" aria-valuemax="${DUR}" aria-valuenow="0">
      <div class="vd__ruler">${Array.from({ length: DUR + 1 }, (_, i) => `<i style="left:${(i / DUR) * 100}%"><s>${i % 2 ? '' : i}</s></i>`).join('')}</div>
      ${['V1', 'V2 · titles', 'A1'].map((n, t) => `<div class="vd__row" data-row="${t}"><button class="vd__eye mono" type="button" data-eye="${t}" aria-pressed="true" aria-label="Toggle track ${n}">${n}</button><div class="vd__lane" data-lane="${t}"></div></div>`).join('')}
      <div class="vd__ph" id="vd-ph"><i></i></div>
    </div>
    <div class="d__bar"><button class="d-btn d-btn--sm" id="vd-play" type="button">Play</button><span class="mono d__state" id="vd-info" role="status">Select a clip; drag its edges to trim.</span></div>
  </div>`);
  host.appendChild(root);
  const lanes = [...root.querySelectorAll('.vd__lane')], tl = root.querySelector('#vd-tl'), ph = root.querySelector('#vd-ph');
  const pic = root.querySelector('#vd-img'), title = root.querySelector('#vd-title'), none = root.querySelector('#vd-none'), tc = root.querySelector('#vd-tc'), info = root.querySelector('#vd-info'), playBtn = root.querySelector('#vd-play');
  const pct = (s) => (s / DUR) * 100;
  let T = 0, raf = 0, playing = false, last = 0, sel = null;
  /* audio lane: a deterministic waveform */
  const wave = () => { let d = ''; for (let i = 0; i < 120; i++) { const a = Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1)) * 0.8 + 0.12; d += `M${i * 3} ${20 - a * 18}V${20 + a * 18}`; } return `<svg viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.6"/></svg>`; };
  lanes[2].innerHTML = `<div class="vd__aud">${wave()}</div>`;
  function draw() {
    lanes.slice(0, 2).forEach((ln, t) => {
      ln.innerHTML = clips.filter((c) => c.track === t).map((c) => `<div class="vd__clip ${sel === c.id ? 'sel' : ''}" data-c="${c.id}" style="left:${pct(c.a)}%;width:${pct(c.b - c.a)}%" tabindex="0" role="button" aria-label="${c.name}, ${c.a.toFixed(1)} to ${c.b.toFixed(1)} seconds"><span>${c.name}</span><u data-h="a"></u><u data-h="b"></u></div>`).join('');
    });
  }
  function frame() {
    const v = on[0] && clips.find((c) => c.track === 0 && T >= c.a && T < c.b);
    const t = on[1] && clips.find((c) => c.track === 1 && T >= c.a && T < c.b);
    none.style.display = v ? 'none' : 'block'; pic.classList.toggle('empty', !v);
    if (v) { if (pic.getAttribute('src') !== v.src) pic.src = v.src; const k = (T - v.a) / (v.b - v.a); pic.style.transform = `scale(${1 + k * 0.1})`; }
    title.textContent = t ? t.text : ''; title.classList.toggle('on', !!t);
    ph.firstElementChild.style.left = pct(T) + '%'; tc.textContent = fmtT(T); tl.setAttribute('aria-valuenow', T.toFixed(1));
    lanes[2].classList.toggle('off', !on[2]);
  }
  const loop = (now) => { raf = requestAnimationFrame(loop); T += (now - last) / 1000; last = now; if (T >= DUR) T = 0; frame(); };
  const play = () => { if (playing) return; playing = true; last = performance.now(); raf = requestAnimationFrame(loop); playBtn.textContent = 'Pause'; };
  const pause = () => { playing = false; cancelAnimationFrame(raf); playBtn.textContent = 'Play'; };
  playBtn.addEventListener('click', () => (playing ? pause() : play()));
  root.querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => { const t = +b.dataset.eye; on[t] = !on[t]; b.setAttribute('aria-pressed', String(on[t])); root.querySelector(`[data-row="${t}"]`).classList.toggle('off', !on[t]); frame(); }));
  /* scrubbing on the ruler and the lanes' empty space; clip handles trim */
  const body = tl;
  const laneX = (e) => { const r = lanes[0].getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * DUR; };
  let trim = null;
  tl.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('u'), clipEl = e.target.closest('.vd__clip');
    if (clipEl) { sel = clipEl.dataset.c; const c = clips.find((x) => x.id === sel); info.textContent = `${c.name} · in ${c.a.toFixed(1)} s · out ${c.b.toFixed(1)} s`; }
    if (handle) { trim = { c: clips.find((x) => x.id === sel), side: handle.dataset.h }; tl.setPointerCapture(e.pointerId); pause(); draw(); return; }
    if (e.target.closest('.vd__eye')) return;
    pause(); T = laneX(e); trim = { scrub: true }; tl.setPointerCapture(e.pointerId); frame(); draw();
  });
  tl.addEventListener('pointermove', (e) => {
    if (!trim) return;
    if (trim.scrub) { T = laneX(e); frame(); return; }
    const x = laneX(e), c = trim.c;
    if (trim.side === 'a') c.a = clamp(x, 0, c.b - 1); else c.b = clamp(x, c.a + 1, DUR);
    info.textContent = `${c.name} · in ${c.a.toFixed(1)} s · out ${c.b.toFixed(1)} s`;
    const el = root.querySelector(`[data-c="${c.id}"]`); el.style.left = pct(c.a) + '%'; el.style.width = pct(c.b - c.a) + '%'; frame();
  });
  const done = () => { trim = null; };
  tl.addEventListener('pointerup', done); tl.addEventListener('pointercancel', done);
  tl.addEventListener('keydown', (e) => {
    const clip = e.target.closest('.vd__clip');
    if (clip && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault(); sel = clip.dataset.c;
      const c = clips.find((x) => x.id === sel);
      pause(); T = c.a; draw(); frame(); info.textContent = `${c.name} · in ${c.a.toFixed(1)} s · out ${c.b.toFixed(1)} s`;
      tl.querySelector(`[data-c="${sel}"]`).focus();
      return;
    }
    if (e.target !== tl) return;
    if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); }
    const d = e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0; if (d) { e.preventDefault(); pause(); T = clamp(T + d, 0, DUR - 0.01); frame(); }
  });
  draw(); frame();
  let resume = false;   // if it was playing when it left the screen, it carries on when it returns
  return { start() { if (resume) { resume = false; play(); } }, stop() { if (playing) { resume = true; pause(); } }, destroy() { resume = false; pause(); root.remove(); } };
}

/* 09 · PHOTO EDITING: live grading with a before/after divider */
export function photo(host) {
  const root = h(`<div class="d d-ph">
    <div class="d__fit ph__fit"><div class="ph__view" id="ph-v" style="--pos:50%">
      <div class="ph__after" id="ph-a"><img src="${img('morrow-1')}" alt="Morrow café photograph, graded live" width="1600" height="900"><i class="ph__warm" id="ph-warm"></i><i class="ph__vig" id="ph-vig"></i></div>
      <div class="ph__before"><img src="${img('morrow-1')}" alt="" width="1600" height="900"></div>
      <span class="ph__tag ph__tag--b mono">Before</span><span class="ph__tag ph__tag--a mono">After</span>
      <div class="ph__div" id="ph-d"><i></i></div>
    </div></div>
    <div class="d__tools d__tools--grid">
      ${range('ph-ex', 'Exposure', -100, 100, 0)}${range('ph-co', 'Contrast', -100, 100, 0)}${range('ph-sa', 'Saturation', -100, 100, 0)}${range('ph-wa', 'Warmth', -100, 100, 0)}${range('ph-vi', 'Vignette', 0, 100, 0)}${range('ph-cp', 'Compare', 0, 100, 50, 1, '%')}
    </div>
    <div class="d__bar"><button class="d-btn d-btn--ghost d-btn--sm" id="ph-reset" type="button">Reset</button><span class="mono d__state">Live grading demonstration on a project screenshot.</span></div>
  </div>`);
  host.appendChild(root);
  const v = root.querySelector('#ph-v'), a = root.querySelector('#ph-a'), warm = root.querySelector('#ph-warm'), vig = root.querySelector('#ph-vig');
  const val = { ex: 0, co: 0, sa: 0, wa: 0, vi: 0 };
  const apply = () => {
    a.querySelector('img').style.filter = `brightness(${1 + val.ex / 160}) contrast(${1 + val.co / 100}) saturate(${1 + val.sa / 100})`;
    warm.style.background = val.wa >= 0 ? 'rgb(255,150,60)' : 'rgb(70,130,255)'; warm.style.opacity = Math.abs(val.wa) / 140;
    vig.style.opacity = val.vi / 100;
  };
  const ids = { 'ph-ex': 'ex', 'ph-co': 'co', 'ph-sa': 'sa', 'ph-wa': 'wa', 'ph-vi': 'vi' };
  const inputs = Object.entries(ids).map(([id, k]) => bindRange(root, id, (x) => { val[k] = x; apply(); }));
  const cmp = bindRange(root, 'ph-cp', (x) => v.style.setProperty('--pos', x + '%'));
  drag(v, (x) => { const p = Math.round(clamp(x, 0, 1) * 100); cmp.value = p; cmp.dispatchEvent(new Event('input')); });
  root.querySelector('#ph-reset').addEventListener('click', () => { [...inputs].forEach((i) => { i.value = 0; i.dispatchEvent(new Event('input')); }); cmp.value = 50; cmp.dispatchEvent(new Event('input')); });
  apply();
  return { start() {}, stop() {}, destroy() { root.remove(); } };
}
