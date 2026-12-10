import { $, $$, env, mulberry, clamp, lerp } from './util.js';

/* CREATIVE LABORATORY: four experiments with one lifecycle.
   Each factory builds into its stage and returns { start, stop, destroy, actions }. Nothing is built until its stage
   is close to the viewport; start/stop follow visibility (of the stage and of the tab) and never reset state;
   destroy removes every listener, observer, frame and GPU object it created. */

const EXPS = [
  { id: 'type', title: 'Magnetic type', tags: 'Variable font · DOM', desc: 'Each letter reads its distance from your pointer and sets its own weight.', hint: 'Move across the letters', keys: 'Arrow keys move the field.', actions: [['reset', 'Reset']] },
  { id: 'flock', title: 'Flock', tags: 'Canvas 2D · Boids', desc: 'Separation, alignment and cohesion, searched through a spatial grid.', hint: 'Hover to guide · press to scatter', keys: 'Arrow keys steer, space scatters.', actions: [['scatter', 'Scatter']] },
  { id: 'ripple', title: 'Ripple field', tags: 'WebGL · GLSL', desc: 'A height field lit in a fragment shader. Every press drops a wave into it.', hint: 'Move to disturb · press for a wave', keys: 'Arrow keys move, space drops a wave.', actions: [['drop', 'Drop a wave']] },
  { id: 'voxel', title: 'Voxel builder', tags: 'Canvas 2D · Isometric', desc: 'A depth-sorted isometric grid with per-face light and picking.', hint: 'Click or drag to stack · shift-click removes', keys: 'Arrow keys move, Enter adds, Backspace removes.', actions: [['rand', 'Randomise'], ['clear', 'Clear']] }
];

/* ---- shared plumbing ---------------------------------------------------------------------------------------------- */
function frameLoop(step) {
  let raf = 0, on = false, last = 0;
  const tick = (t) => { if (!on) return; raf = requestAnimationFrame(tick); const ms = t - last; last = t; step(clamp(ms / 16.7, 0, 3), t / 1000, ms); };
  return {
    get on() { return on; },
    start() { if (on) return; on = true; last = performance.now(); raf = requestAnimationFrame(tick); },
    stop() { on = false; cancelAnimationFrame(raf); }
  };
}
/* a canvas that always matches its stage; `onSize(surface, oldW, oldH)` fires after each real change */
function surface(stage, signal, cap, onSize) {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); stage.appendChild(cv);
  const o = { cv, w: 0, h: 0 };
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(devicePixelRatio || 1, cap);
    if (!w || !h) return;
    const pw = Math.round(w * d), ph = Math.round(h * d);
    if (cv.width === pw && cv.height === ph) return;
    const ow = o.w, oh = o.h;
    o.w = w; o.h = h; o.d = d; cv.width = pw; cv.height = ph;
    onSize && onSize(o, ow, oh);                       // `o` is passed in: the first call happens before the caller has it
  };
  const ro = new ResizeObserver(size); ro.observe(stage);
  signal.addEventListener('abort', () => { ro.disconnect(); cv.remove(); });
  size();
  return o;
}
const local = (stage, e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/* ---- 1 · magnetic type ------------------------------------------------------------------------------------------- */
function type(stage, signal) {
  stage.insertAdjacentHTML('beforeend', '<div class="lt__type"><p></p></div>');
  const box = stage.lastElementChild, p = $('p', box);
  p.innerHTML = '<span class="sr-only">Interface as material</span>' + 'Interface as material'.split(' ').map((w) => '<span class="wordgrp" aria-hidden="true">' + [...w].map((c) => '<span>' + c + '</span>').join('') + '</span>').join(' ');
  const letters = $$('.wordgrp > span', p);
  const REST = 320;
  const weight = letters.map(() => REST), target = letters.map(() => REST);
  let centres = [], radius = 200, field = null;
  /* every letter keeps a fixed cell, so changing its weight can never push its neighbours or re-wrap the line */
  const measure = () => {
    letters.forEach((s) => { s.style.width = ''; s.style.fontWeight = 620; });
    const widths = letters.map((s) => s.offsetWidth);
    letters.forEach((s, i) => { s.style.width = widths[i] + 'px'; s.style.fontWeight = weight[i]; });
    const b = stage.getBoundingClientRect();
    centres = letters.map((s) => { const r = s.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; });
    radius = clamp(parseFloat(getComputedStyle(p).fontSize) * 2.1, 110, 260);
  };
  const retarget = () => letters.forEach((_, i) => {
    if (!field) { target[i] = REST; return; }
    const k = clamp(1 - Math.hypot(centres[i][0] - field[0], centres[i][1] - field[1]) / radius, 0, 1);
    target[i] = lerp(200, 800, k * k * (3 - 2 * k));
  });
  const loop = frameLoop((dt) => {
    let moving = false;
    const k = env.reduced ? 1 : 1 - Math.pow(0.8, dt);
    letters.forEach((s, i) => {
      if (Math.abs(target[i] - weight[i]) < 0.6) weight[i] = target[i]; else { weight[i] += (target[i] - weight[i]) * k; moving = true; }
      s.style.fontWeight = Math.round(weight[i]);
    });
    if (!moving) loop.stop();                                               // settles, then costs nothing
  });
  const aim = (xy) => { field = xy; retarget(); loop.start(); };
  const on = (n, f) => stage.addEventListener(n, f, { signal });
  on('pointermove', (e) => aim(local(stage, e)));
  on('pointerdown', (e) => aim(local(stage, e)));
  on('pointerleave', () => aim(null));
  on('pointercancel', () => aim(null));
  on('pointerup', (e) => { if (e.pointerType !== 'mouse') aim(null); });
  on('keydown', (e) => {
    const d = ARROWS[e.key]; if (!d) return; e.preventDefault();
    const at = field || [stage.clientWidth / 2, stage.clientHeight / 2];
    aim([clamp(at[0] + d[0] * 32, 0, stage.clientWidth), clamp(at[1] + d[1] * 32, 0, stage.clientHeight)]);
  });
  on('blur', () => aim(null));
  const ro = new ResizeObserver(() => { measure(); retarget(); loop.start(); }); ro.observe(stage);
  signal.addEventListener('abort', () => { ro.disconnect(); loop.stop(); box.remove(); });
  document.fonts.ready.then(() => { if (!signal.aborted) measure(); });
  measure();
  return { start() { retarget(); loop.start(); }, stop() { loop.stop(); }, actions: { reset: () => aim(null) } };
}

/* ---- 2 · boids ----------------------------------------------------------------------------------------------------- */
function flock(stage, signal) {
  const r = mulberry(3), A = [];
  const MAX = env.lowPower ? 80 : 180;
  let limit = MAX, ptr = null, down = false, burst = 0, running = false, ctx = null, o = null;
  const wantedCount = (w, h) => Math.round(clamp((w * h) / 1300, 45, limit));
  const populate = (w, h) => {
    const n = wantedCount(w, h);
    while (A.length < n) { const a = r() * Math.PI * 2; A.push({ x: r() * w, y: r() * h, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8 }); }
    A.length = n;
  };
  surface(stage, signal, 1.5, (s, ow, oh) => {
    o = s; ctx = o.cv.getContext('2d'); ctx.setTransform(o.d, 0, 0, o.d, 0, 0);
    if (ow) A.forEach((a) => { a.x *= o.w / ow; a.y *= o.h / oh; });
    populate(o.w, o.h);
    if (o.painted && !running) draw(true);              // a resize clears the canvas: repaint if the loop will not
  });
  const CELL = 56, VIEW = 56 * 56, NEAR = 22 * 22;
  const grid = new Map();
  function update(dt) {
    const { w, h } = o;
    grid.clear();
    for (const a of A) { const k = ((a.x / CELL) | 0) * 1000 + ((a.y / CELL) | 0); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(a); }
    for (const a of A) {
      let sx = 0, sy = 0, vx = 0, vy = 0, cx = 0, cy = 0, n = 0;
      const gx = (a.x / CELL) | 0, gy = (a.y / CELL) | 0;
      for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) {
        const cell = grid.get(i * 1000 + j); if (!cell) continue;
        for (const b of cell) {
          if (a === b) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy;
          if (d > VIEW) continue;
          n++; vx += b.vx; vy += b.vy; cx += b.x; cy += b.y;
          if (d < NEAR) { const push = 1 - d / NEAR; sx -= (dx / (Math.sqrt(d) + 0.01)) * push; sy -= (dy / (Math.sqrt(d) + 0.01)) * push; }
        }
      }
      if (n) {
        a.vx += ((vx / n - a.vx) * 0.055 + (cx / n - a.x) * 0.0011 + sx * 0.16) * dt;
        a.vy += ((vy / n - a.vy) * 0.055 + (cy / n - a.y) * 0.0011 + sy * 0.16) * dt;
      }
      if (ptr) {
        const dx = ptr[0] - a.x, dy = ptr[1] - a.y, d = Math.hypot(dx, dy) + 0.01;
        if (down || burst > 0) { if (d < 170) { const f = (1 - d / 170) * 1.1 * dt; a.vx -= (dx / d) * f; a.vy -= (dy / d) * f; } }
        else if (d < 260) { const f = 0.07 * dt, orbit = d < 60 ? -0.6 : 1; a.vx += (dx / d) * f * orbit - (dy / d) * f * 0.45; a.vy += (dy / d) * f * orbit + (dx / d) * f * 0.45; }
      }
      /* turn away from the walls instead of teleporting across them */
      const m = 30;
      if (a.x < m) a.vx += 0.12 * dt; else if (a.x > w - m) a.vx -= 0.12 * dt;
      if (a.y < m) a.vy += 0.12 * dt; else if (a.y > h - m) a.vy -= 0.12 * dt;
      const sp = Math.hypot(a.vx, a.vy) || 1, want = clamp(sp, 1.2, down || burst > 0 ? 4.4 : 2.8);
      a.vx *= want / sp; a.vy *= want / sp;
      a.x = clamp(a.x + a.vx * dt, 0, w); a.y = clamp(a.y + a.vy * dt, 0, h);
    }
    if (burst > 0) burst -= dt;
  }
  function draw(clear) {
    const { w, h } = o;
    ctx.fillStyle = clear ? '#0c0a13' : 'rgba(12,10,19,.38)'; ctx.fillRect(0, 0, w, h);
    for (const fast of [false, true]) {
      ctx.fillStyle = fast ? '#ff9a78' : '#d6ccff'; ctx.beginPath();
      for (const a of A) {
        const sp = Math.hypot(a.vx, a.vy) || 1;
        if ((sp > 2.85) !== fast) continue;
        const ux = a.vx / sp, uy = a.vy / sp;
        ctx.moveTo(a.x + ux * 6, a.y + uy * 6); ctx.lineTo(a.x - ux * 4 - uy * 2.8, a.y - uy * 4 + ux * 2.8); ctx.lineTo(a.x - ux * 4 + uy * 2.8, a.y - uy * 4 - ux * 2.8); ctx.closePath();
      }
      ctx.fill();
    }
    if (ptr) { ctx.strokeStyle = down || burst > 0 ? 'rgba(255,122,77,.7)' : 'rgba(214,204,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(ptr[0], ptr[1], 14, 0, 7); ctx.stroke(); }
  }
  const settle = (steps) => { for (let i = 0; i < steps; i++) update(1); draw(true); };
  let slow = 0, frames = 0;
  const loop = frameLoop((dt, t, ms) => {
    update(dt); draw(false);
    slow += ms; if (++frames === 90) { if (slow / frames > 24 && limit > 50) { limit = Math.round(limit * 0.75); populate(o.w, o.h); } slow = frames = 0; }
  });
  const on = (n, f) => stage.addEventListener(n, f, { signal });
  const scatter = (at) => { ptr = at || ptr || [o.w / 2, o.h / 2]; burst = 26; if (env.reduced) settle(24); };
  on('pointermove', (e) => { ptr = local(stage, e); if (env.reduced) settle(4); });
  on('pointerdown', (e) => { ptr = local(stage, e); down = true; if (env.reduced) settle(14); });
  on('pointerleave', () => { ptr = null; down = false; });
  on('pointercancel', () => { ptr = null; down = false; });
  on('pointerup', (e) => { down = false; if (e.pointerType !== 'mouse') ptr = null; });
  addEventListener('pointerup', () => (down = false), { signal });
  on('keydown', (e) => {
    const d = ARROWS[e.key];
    if (d) { e.preventDefault(); const at = ptr || [o.w / 2, o.h / 2]; ptr = [clamp(at[0] + d[0] * 28, 0, o.w), clamp(at[1] + d[1] * 28, 0, o.h)]; if (env.reduced) settle(6); }
    else if (e.key === ' ') { e.preventDefault(); scatter(); }
  });
  on('blur', () => (ptr = null));
  signal.addEventListener('abort', () => loop.stop());
  if (env.reduced) settle(140); else { for (let i = 0; i < 60; i++) update(1); draw(true); }
  o.painted = true;
  return {
    start() { running = true; if (!env.reduced) loop.start(); },
    stop() { running = false; loop.stop(); down = false; },
    actions: { scatter: () => { const c = ptr || [o.w / 2, o.h / 2]; scatter(c); if (!env.fine && !env.reduced) setTimeout(() => (ptr = null), 600); } }
  };
}

/* ---- 3 · raw WebGL height field ------------------------------------------------------------------------------------ */
const R_VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const R_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uR, uP;
uniform float uT, uHover;
uniform vec3 uD[6];                       // drops: x, y, age in seconds (negative = unused)
float height(vec2 q){
  float h = .020*sin(q.x*6.1 + uT*.7 + sin(q.y*3.2 + uT*.3))
          + .016*sin(q.y*8.3 - uT*.55 + sin(q.x*4.1 - uT*.2))
          + .010*sin((q.x+q.y)*11. + uT*.9);
  float d = length(q - uP);
  h += uHover * .022 * sin(d*34. - uT*6.) * exp(-d*5.5);
  for (int i = 0; i < 6; i++) {
    float a = uD[i].z;
    if (a < 0.) continue;
    float front = length(q - uD[i].xy) - a*.5;
    h += .030 * sin(front*34.) * exp(-front*front*55.) * exp(-a*1.1);
  }
  return h;
}
void main(){
  vec2 q = (gl_FragCoord.xy - .5*uR) / uR.y;
  float e = 1.5 / uR.y;
  float h = height(q);
  vec3 n = normalize(vec3(h - height(q + vec2(e, 0.)), h - height(q + vec2(0., e)), e*.42));
  vec3 L = normalize(vec3(-.45, .6, .66));
  float dif = clamp(dot(n, L), 0., 1.);
  float spec = pow(clamp(dot(reflect(-L, n), vec3(0., 0., 1.)), 0., 1.), 28.);
  vec3 col = mix(vec3(.035, .028, .07), vec3(.30, .18, .70), dif*dif);
  col += vec3(.84, .80, 1.) * spec * .75;
  col += vec3(.48, .30, 1.) * clamp(h*7., 0., 1.) * .45;
  col += vec3(1., .48, .30) * exp(-length(q - uP)*7.) * (.10 + .22*uHover);
  col += vec3(.62, .52, 1.) * pow(abs(cos(h*120.)), 40.) * .13;   // contour lines make the surface legible
  col *= 1. - .32*dot(q, q);
  gl_FragColor = vec4(col, 1.);
}`;

function ripple(stage, signal) {
  let gl = null, U = null, running = false, drawn = false;
  let sx = 0, sy = 0, hover = 0, target = null, clock = 0, nextAuto = 0.6;
  const drops = Array.from({ length: 6 }, () => [0, 0, -1]);
  let slot = 0;
  const fallback = (msg) => {
    stage.classList.add('is-fallback'); loop.stop(); gl = null;
    let p = $('.lt__fail', stage);
    if (!p) { p = document.createElement('p'); p.className = 'lt__fail mono'; stage.appendChild(p); }
    p.textContent = msg;
  };
  const o = surface(stage, signal, 1.5, (o) => { if (gl) { gl.viewport(0, 0, o.cv.width, o.cv.height); render(); } });
  function init() {
    try {
      const c = o.cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
      if (!c) return fallback('WebGL is not available in this browser, so this experiment is showing a still field.');
      const sh = (t, src) => { const s = c.createShader(t); c.shaderSource(s, src); c.compileShader(s); if (!c.getShaderParameter(s, c.COMPILE_STATUS)) throw new Error('compile: ' + c.getShaderInfoLog(s)); return s; };
      const pr = c.createProgram(), v = sh(c.VERTEX_SHADER, R_VS), f = sh(c.FRAGMENT_SHADER, R_FS);
      c.attachShader(pr, v); c.attachShader(pr, f); c.linkProgram(pr);
      if (!c.getProgramParameter(pr, c.LINK_STATUS)) throw new Error('link: ' + c.getProgramInfoLog(pr));
      c.useProgram(pr);
      const buf = c.createBuffer(); c.bindBuffer(c.ARRAY_BUFFER, buf); c.bufferData(c.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), c.STATIC_DRAW);
      const loc = c.getAttribLocation(pr, 'p'); c.enableVertexAttribArray(loc); c.vertexAttribPointer(loc, 2, c.FLOAT, false, 0, 0);
      U = { pr, buf, v, f };
      ['uR', 'uP', 'uT', 'uHover', 'uD'].forEach((n) => (U[n] = c.getUniformLocation(pr, n === 'uD' ? 'uD[0]' : n)));
      gl = c; gl.viewport(0, 0, o.cv.width, o.cv.height);
      stage.classList.remove('is-fallback'); const p = $('.lt__fail', stage); p && p.remove();
    } catch (err) {
      console.warn('Ripple field shader failed:', err.message);
      fallback('The shader could not be built on this graphics driver, so this experiment is showing a still field.');
    }
  }
  const data = new Float32Array(18);
  function render() {
    if (!gl) return;
    const W = o.cv.width, H = o.cv.height, aspect = W / H;
    drops.forEach((d, i) => data.set([(d[0] - 0.5) * aspect, 0.5 - d[1], d[2]], i * 3));
    gl.uniform2f(U.uR, W, H); gl.uniform2f(U.uP, (sx - 0.5) * aspect, 0.5 - sy);
    gl.uniform1f(U.uT, clock % 600); gl.uniform1f(U.uHover, hover); gl.uniform3fv(U.uD, data);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn = true;
  }
  const drop = (x, y) => { const d = drops[slot++ % 6]; d[0] = x; d[1] = y; d[2] = env.reduced ? 0.5 : 0; if (env.reduced) render(); };
  const loop = frameLoop((dt) => {
    const s = dt / 60; clock += s;
    drops.forEach((d) => { if (d[2] >= 0) { d[2] += s; if (d[2] > 3.2) d[2] = -1; } });
    const to = target || [0.5 + Math.cos(clock * 0.45) * 0.24, 0.5 + Math.sin(clock * 0.63) * 0.2];
    sx = lerp(sx, to[0], 0.12); sy = lerp(sy, to[1], 0.12); hover = lerp(hover, target ? 1 : 0.35, 0.08);
    if (!target && clock > nextAuto) { drop(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6); nextAuto = clock + 3.4; }
    render();
  });
  const norm = (e) => { const [x, y] = local(stage, e); return [x / stage.clientWidth, y / stage.clientHeight]; };
  const on = (n, f) => stage.addEventListener(n, f, { signal });
  const still = () => { if (env.reduced && target) { [sx, sy] = target; hover = 1; render(); } };
  on('pointermove', (e) => { target = norm(e); still(); });
  on('pointerdown', (e) => { target = norm(e); still(); drop(...target); });
  on('pointerleave', () => (target = null));
  on('pointerup', (e) => { if (e.pointerType !== 'mouse') target = null; });
  on('pointercancel', () => (target = null));
  on('keydown', (e) => {
    const d = ARROWS[e.key];
    if (d) { e.preventDefault(); const at = target || [sx, sy]; target = [clamp(at[0] + d[0] * 0.07, 0, 1), clamp(at[1] + d[1] * 0.07, 0, 1)]; still(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); drop(...(target || [0.5, 0.5])); }
  });
  on('blur', () => (target = null));
  o.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback('The graphics context was reset. Waiting for the browser to restore it.'); }, { signal });
  o.cv.addEventListener('webglcontextrestored', () => { init(); if (gl && running && !env.reduced) loop.start(); else render(); }, { signal });
  signal.addEventListener('abort', () => {
    loop.stop();
    if (gl && U) { gl.deleteBuffer(U.buf); gl.deleteShader(U.v); gl.deleteShader(U.f); gl.deleteProgram(U.pr); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); gl = null; }
  });
  sx = 0.62; sy = 0.45;
  init(); drop(0.38, 0.55); drops[0][2] = 0.5; render();
  return {
    start() { running = true; if (!gl) return; if (env.reduced) { if (!drawn) render(); } else loop.start(); },
    stop() { running = false; loop.stop(); },
    actions: { drop: () => drop(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6) }
  };
}

/* ---- 4 · isometric voxel builder ------------------------------------------------------------------------------------ */
function voxel(stage, signal) {
  const G = 8, MAX = 6;
  const hgt = Array.from({ length: G }, () => new Array(G).fill(0));
  const drop = new Map();                                   // newly placed blocks fall into place
  let seed = 8, hover = null, cursor = null, painting = false, lastKey = '', press = null;
  let U = 20, ox = 0, oy = 0, ctx = null, o = null;
  /* terraced towers around two or three centres reads as architecture, not noise */
  function compose() {
    const r = mulberry(seed++);
    for (const row of hgt) row.fill(0);
    const centres = Array.from({ length: 3 }, () => [r() * (G - 1), r() * (G - 1), 2 + r() * 4]);
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
      let v = 0;
      for (const [a, b, top] of centres) v = Math.max(v, top - Math.hypot(i - a, j - b) * 1.7);
      if (v > 0.6 && r() > 0.18) hgt[i][j] = Math.min(MAX, Math.round(v));
    }
  }
  const BH = () => U * 0.66;
  const top = (i, j, k) => { const x = ox + (i - j) * U, y = oy + (i + j) * U * 0.5 - k * BH(); return [[x, y], [x + U, y + U * 0.5], [x, y + U], [x - U, y + U * 0.5]]; };
  const faces = (i, j) => {
    const k = hgt[i][j], t = top(i, j, k), d = k * BH();
    const down = ([x, y]) => [x, y + d];
    return k ? [t, [t[3], t[2], down(t[2]), down(t[3])], [t[2], t[1], down(t[1]), down(t[2])]] : [t];
  };
  const inside = (poly, x, y) => { let c = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) c = !c; } return c; };
  /* visit cells back to front: whatever is drawn last under the pointer is what the pointer is on */
  const each = (fn) => { for (let s = 0; s <= 2 * (G - 1); s++) for (let i = Math.max(0, s - G + 1); i <= Math.min(G - 1, s); i++) fn(i, s - i); };
  const pick = (x, y) => { let hit = null; each((i, j) => { if (faces(i, j).some((f) => inside(f, x, y))) hit = [i, j]; }); return hit; };
  const path = (pts) => { ctx.beginPath(); pts.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  const RAMP = [[74, 55, 150], [96, 68, 196], [124, 77, 255], [154, 120, 255], [188, 168, 255], [255, 140, 100]];
  const rgb = (c, m) => `rgb(${Math.min(255, c[0] * m) | 0},${Math.min(255, c[1] * m) | 0},${Math.min(255, c[2] * m) | 0})`;
  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, o.w, o.h);
    const mark = hover || cursor;
    each((i, j) => {
      const k = hgt[i][j], f = faces(i, j), hot = mark && mark[0] === i && mark[1] === j;
      const lift = drop.get(i + ',' + j) || 0;
      const base = k ? RAMP[k - 1] : [30, 25, 50];
      ctx.lineWidth = 1; ctx.strokeStyle = k ? 'rgba(12,10,19,.65)' : 'rgba(214,204,255,.13)';
      if (k) { ctx.fillStyle = rgb(base, 0.46); path(f[1]); ctx.fill(); ctx.stroke(); ctx.fillStyle = rgb(base, 0.7); path(f[2]); ctx.fill(); ctx.stroke(); }
      /* course lines mark each level on the walls */
      if (k > 1) { ctx.strokeStyle = 'rgba(12,10,19,.35)'; ctx.beginPath(); for (let h = 1; h < k; h++) { const t = top(i, j, h); ctx.moveTo(...t[3]); ctx.lineTo(...t[2]); ctx.lineTo(...t[1]); } ctx.stroke(); ctx.strokeStyle = 'rgba(12,10,19,.65)'; }
      const cap = f[0].map(([x, y]) => [x, y - lift * BH()]);
      ctx.fillStyle = k ? rgb(base, 1.05) : rgb(base, (i + j) % 2 ? 1 : 0.82); path(cap); ctx.fill(); ctx.stroke();
      if (k) { ctx.strokeStyle = 'rgba(236,231,255,.38)'; ctx.beginPath(); ctx.moveTo(...cap[3]); ctx.lineTo(...cap[0]); ctx.lineTo(...cap[1]); ctx.stroke(); }
      if (hot) { ctx.fillStyle = 'rgba(255,122,77,.42)'; path(cap); ctx.fill(); ctx.strokeStyle = '#ffb99e'; ctx.lineWidth = 2; ctx.stroke(); }
    });
  }
  const loop = frameLoop((dt) => {
    drop.forEach((v, k) => { const n = v - 0.14 * dt; if (n <= 0) drop.delete(k); else drop.set(k, n); });
    draw();
    if (!drop.size) loop.stop();                            // otherwise it only redraws when something changes
  });
  surface(stage, signal, 2, (s) => {
    o = s; const { w, h } = o;
    ctx = o.cv.getContext('2d'); ctx.setTransform(o.d, 0, 0, o.d, 0, 0);
    U = Math.min((w * 0.94) / (2 * G), (h * 0.92) / (G + MAX * 0.66));
    ox = w / 2; oy = (h - U * G + MAX * BH() * 0.55) / 2;
    draw();
  });
  const change = (cell, by) => {
    if (!cell) return;
    const [i, j] = cell, k = clamp(hgt[i][j] + by, 0, MAX);
    if (k === hgt[i][j]) return;
    hgt[i][j] = k;
    if (by > 0 && !env.reduced) { drop.set(i + ',' + j, 1.2); loop.start(); } else draw();
  };
  const on = (n, f) => stage.addEventListener(n, f, { signal });
  const at = (e) => pick(...local(stage, e));
  on('pointerdown', (e) => {
    if (e.button === 1) return;
    cursor = null;
    if (e.pointerType === 'mouse') {                        // mouse: place at once, then drag to paint new cells
      const c = at(e); hover = c; painting = e.button === 0 && !e.shiftKey; lastKey = String(c);
      change(c, e.button === 2 || e.shiftKey ? -1 : 1); draw();
    } else press = { x: e.clientX, y: e.clientY };          // touch: wait to see whether this is a scroll
  });
  on('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    hover = at(e);
    if (painting && hover && String(hover) !== lastKey) { lastKey = String(hover); change(hover, 1); }
    draw();
  });
  on('pointerup', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 10) change(at(e), 1);
    press = null; painting = false;
  });
  on('pointercancel', () => { press = null; painting = false; });
  on('pointerleave', () => { hover = null; painting = false; draw(); });
  on('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerup', () => (painting = false), { signal });
  on('keydown', (e) => {
    const d = ARROWS[e.key];
    if (d) {                                                // screen directions mapped onto the isometric axes
      e.preventDefault();
      const [i, j] = cursor || [G >> 1, G >> 1];
      const step = { ArrowLeft: [0, 1], ArrowRight: [0, -1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      cursor = [clamp(i + step[0], 0, G - 1), clamp(j + step[1], 0, G - 1)]; hover = null; draw();
    } else if (cursor && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); change(cursor, 1); }
    else if (cursor && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); change(cursor, -1); }
  });
  on('blur', () => { cursor = null; draw(); });
  signal.addEventListener('abort', () => loop.stop());
  compose(); draw();
  return {
    start() { draw(); }, stop() { loop.stop(); drop.clear(); painting = false; },
    actions: {
      rand: () => { compose(); drop.clear(); if (!env.reduced) { for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) if (hgt[i][j]) drop.set(i + ',' + j, 0.6 + (i + j) * 0.12); loop.start(); } else draw(); },
      clear: () => { for (const row of hgt) row.fill(0); drop.clear(); draw(); }
    }
  };
}

const MAKE = { type, flock, ripple, voxel };

export function initLab() {
  const grid = $('#lab-grid');
  grid.innerHTML = EXPS.map((e, i) => `<article class="lt lt--${e.id}" aria-labelledby="lt-${e.id}">
      <header class="lt__head"><span class="lt__no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3 class="lt__title" id="lt-${e.id}">${e.title}</h3><span class="mono lt__tags">${e.tags}</span><p class="lt__desc">${e.desc}</p></header>
      <div class="lt__stage" id="lab-${e.id}" tabindex="0" role="application" aria-label="${e.title}. ${e.hint}. ${e.keys}"></div>
      <footer class="lt__foot"><p class="mono lt__hint">${e.hint}</p><div class="lt__actions">${e.actions.map(([a, t]) => `<button type="button" data-a="${a}">${t}</button>`).join('')}</div></footer>
    </article>`).join('');

  const items = EXPS.map((e) => ({ id: e.id, stage: $(`#lab-${e.id}`), api: null, ctrl: null, visible: false }));
  const make = (it) => {
    if (it.api) return;
    it.ctrl = new AbortController();
    try { it.api = MAKE[it.id](it.stage, it.ctrl.signal); }
    catch (err) {
      console.warn(`Experiment "${it.id}" could not start:`, err);
      it.ctrl.abort(); it.stage.innerHTML = '<p class="lt__fail mono">This experiment could not start in this browser.</p>';
      it.api = { start() {}, stop() {}, actions: {} };
    }
  };
  const sync = (it) => { if (it.api) (it.visible && !document.hidden ? it.api.start() : it.api.stop()); };

  const near = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const it = items.find((x) => x.stage === e.target); make(it); sync(it); near.unobserve(e.target); }), { rootMargin: '400px 0px' });
  const seen = new IntersectionObserver((es) => es.forEach((e) => { const it = items.find((x) => x.stage === e.target); it.visible = e.isIntersecting; if (it.visible) make(it); sync(it); }), { rootMargin: '40px 0px' });
  items.forEach((it) => { near.observe(it.stage); seen.observe(it.stage); });
  const onVis = () => items.forEach(sync);
  document.addEventListener('visibilitychange', onVis);

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.lt__actions [data-a]'); if (!b) return;
    const it = items.find((x) => x.stage === b.closest('.lt').querySelector('.lt__stage'));
    make(it); it.api.actions[b.dataset.a]?.();
  });

  const destroy = () => {
    near.disconnect(); seen.disconnect(); document.removeEventListener('visibilitychange', onVis);
    items.forEach((it) => { if (!it.api) return; it.api.stop(); it.ctrl.abort(); it.api = null; });
  };
  addEventListener('pagehide', (e) => { if (!e.persisted) destroy(); });
  return { destroy };
}
