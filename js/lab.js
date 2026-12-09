import { $, $$, env, whenVisible, mulberry, clamp, lerp } from './util.js';

const EXPS = [
  { id: 'type', title: 'Magnetic type', tags: 'Variable font · DOM', cap: 'Move across the letters' },
  { id: 'flock', title: 'Flock', tags: 'Canvas 2D · Boids', cap: 'Hover to guide · press to scatter' },
  { id: 'ripple', title: 'Ripple field', tags: 'WebGL · GLSL', cap: 'Move to disturb the surface' },
  { id: 'voxel', title: 'Voxel builder', tags: 'Canvas 2D · Isometric', cap: 'Click or drag to stack blocks' }
];

function fit(stage, cv) {
  const ctx = cv.getContext('2d');
  const o = { ctx, w: 0, h: 0 };
  const s = () => { const b = stage.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2); o.w = b.width; o.h = b.height; cv.width = b.width * d; cv.height = b.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  new ResizeObserver(s).observe(stage); s();
  return o;
}
function pointer(stage) {
  const p = { x: -999, y: -999, down: false };
  stage.addEventListener('pointermove', (e) => { const b = stage.getBoundingClientRect(); p.x = e.clientX - b.left; p.y = e.clientY - b.top; });
  stage.addEventListener('pointerleave', () => { p.x = p.y = -999; p.down = false; });
  stage.addEventListener('pointerdown', () => (p.down = true)); addEventListener('pointerup', () => (p.down = false));
  return p;
}
function loop(stage, step) {
  let raf = 0, on = false, last = performance.now();
  const f = (t) => { raf = requestAnimationFrame(f); step(Math.min((t - last) / 16.7, 3), t / 1000); last = t; };
  const start = () => { if (!on && !env.reduced) { on = true; last = performance.now(); raf = requestAnimationFrame(f); } else if (env.reduced) step(1, 0); };
  const stop = () => { on = false; cancelAnimationFrame(raf); };
  whenVisible(stage, start, stop, '60px');
}

/* 1 · variable-font magnetism */
function type(stage) {
  stage.innerHTML = '<div class="lt__type"><p></p></div>';
  const p = $('p', stage);
  p.innerHTML = '<span class="sr-only">Interface as material</span>' + 'Interface as material'.split(' ').map((w) => '<span class="wordgrp" aria-hidden="true">' + [...w].map((c) => '<span>' + c + '</span>').join('') + '</span>').join(' ');
  const sp = $$('.wordgrp > span', p);
  let raf = 0;
  const apply = (x, y) => sp.forEach((s) => { const b = s.getBoundingClientRect(); const d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y); s.style.fontWeight = Math.round(lerp(800, 200, clamp(d / 220, 0, 1))); });
  stage.addEventListener('pointermove', (e) => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => apply(e.clientX, e.clientY)); });
  stage.addEventListener('pointerleave', () => sp.forEach((s) => (s.style.fontWeight = 200)));
}

/* 2 · boids */
function flock(stage) {
  const cv = document.createElement('canvas'); stage.append(cv);
  const o = fit(stage, cv), ptr = pointer(stage), r = mulberry(3);
  const N = env.lowPower ? 90 : 170, A = [];
  for (let i = 0; i < N; i++) A.push({ x: r() * 600, y: r() * 400, vx: r() - 0.5, vy: r() - 0.5 });
  loop(stage, (dt) => {
    const { ctx, w, h } = o;
    ctx.fillStyle = 'rgba(12,10,19,.22)'; ctx.fillRect(0, 0, w, h);
    for (const a of A) {
      let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, n = 0;
      for (const b of A) { if (a === b) continue; const dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy; if (d < 4000) { n++; ax += b.vx; ay += b.vy; cx += b.x; cy += b.y; if (d < 400) { sx -= dx; sy -= dy; } } }
      if (n) { a.vx += ((ax / n - a.vx) * 0.04 + (cx / n - a.x) * 0.0008 + sx * 0.004) * dt; a.vy += ((ay / n - a.vy) * 0.04 + (cy / n - a.y) * 0.0008 + sy * 0.004) * dt; }
      if (ptr.x > -900) { const dx = ptr.x - a.x, dy = ptr.y - a.y, d = Math.hypot(dx, dy) + 1; const k = (ptr.down ? -1 : 1) * 60 / d / d * (ptr.down ? 8 : 1); a.vx += dx * k * 0.02 * dt; a.vy += dy * k * 0.02 * dt; }
      const sp = Math.hypot(a.vx, a.vy) || 1, m = clamp(sp, 1.2, 3.4); a.vx = (a.vx / sp) * m; a.vy = (a.vy / sp) * m;
      a.x += a.vx * dt; a.y += a.vy * dt;
      if (a.x < -10) a.x = w + 10; if (a.x > w + 10) a.x = -10; if (a.y < -10) a.y = h + 10; if (a.y > h + 10) a.y = -10;
      ctx.fillStyle = sp > 2.6 ? '#ff9a78' : '#d6ccff';
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.vy, a.vx)); ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, 3); ctx.lineTo(-4, -3); ctx.fill(); ctx.restore();
    }
  });
}

/* 3 · raw WebGL fragment shader (context is created only once the tile is on screen) */
function ripple(stage) {
  const cv = document.createElement('canvas'); stage.append(cv);
  const ptr = pointer(stage);
  let gl = null, failed = false, uR, uP, uT, sx = 0.5, sy = 0.5, W = 1, H = 1;
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;uniform vec2 uR,uP;uniform float uT;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){vec2 uv=gl_FragCoord.xy/uR;vec2 q=(uv-.5)*vec2(uR.x/uR.y,1.);vec2 m=(uP/uR-.5)*vec2(uR.x/uR.y,1.);
  float d=length(q-m);float w=sin(d*38.-uT*3.)*exp(-d*5.)*.07;
  vec2 pp=q*3.+vec2(w*6.)+uT*.05;float f=n(pp)+.5*n(pp*2.1-uT*.08)+.25*n(pp*4.3);
  vec3 a=vec3(.05,.04,.09),b=vec3(.48,.30,1.),c=vec3(.84,.8,1.);
  vec3 col=mix(a,b,smoothstep(.3,1.,f));col=mix(col,c,smoothstep(.85,1.4,f+w*8.));
  col+=vec3(1.,.48,.3)*exp(-d*9.)*.35;gl_FragColor=vec4(col,1.);}`;
  const rs = () => { const b = stage.getBoundingClientRect(); W = cv.width = Math.max(2, b.width * 0.75); H = cv.height = Math.max(2, b.height * 0.75); if (gl) gl.viewport(0, 0, W, H); };
  new ResizeObserver(rs).observe(stage); rs();
  function init() {
    gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) { failed = true; stage.insertAdjacentHTML('beforeend', '<p class="lt__cap mono" style="top:1rem;bottom:auto">WebGL unavailable on this device.</p>'); return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uR = gl.getUniformLocation(pr, 'uR'); uP = gl.getUniformLocation(pr, 'uP'); uT = gl.getUniformLocation(pr, 'uT');
    gl.viewport(0, 0, W, H);
  }
  loop(stage, (dt, t) => {
    if (failed) return; if (!gl) { init(); if (!gl) return; }
    const b = stage.getBoundingClientRect();
    if (ptr.x > -900) { sx = lerp(sx, ptr.x / b.width, 0.15); sy = lerp(sy, 1 - ptr.y / b.height, 0.15); } else { sx = 0.5 + Math.cos(t * 0.5) * 0.25; sy = 0.5 + Math.sin(t * 0.7) * 0.2; }
    gl.uniform2f(uR, W, H); gl.uniform2f(uP, sx * W, sy * H); gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
}

/* 4 · isometric voxel builder */
function voxel(stage) {
  const cv = document.createElement('canvas'); stage.append(cv);
  const o = fit(stage, cv), ptr = pointer(stage), G = 9, hgt = Array.from({ length: G }, () => new Array(G).fill(0));
  const r = mulberry(8);
  for (let i = 0; i < 14; i++) hgt[Math.floor(r() * G)][Math.floor(r() * G)] = 1 + Math.floor(r() * 4);
  const bar = document.createElement('div'); bar.className = 'lt__cap'; bar.style.cssText = 'right:1rem;left:auto;pointer-events:auto;display:flex;gap:.6rem';
  bar.innerHTML = '<button class="tag" type="button" data-a="rand">Randomise</button><button class="tag" type="button" data-a="clear">Clear</button>';
  stage.append(bar);
  bar.addEventListener('click', (e) => { const a = e.target.dataset.a; if (!a) return; for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) hgt[i][j] = a === 'clear' ? 0 : r() < 0.4 ? Math.floor(r() * 6) : 0; });
  let sz = 30, ox = 0, oy = 0, hot = null, lastCell = '';
  const iso = (i, j, k) => [ox + (i - j) * sz, oy + (i + j) * sz * 0.5 - k * sz * 0.9];
  function cell(x, y) { let best = null; for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const [cx, cy] = iso(i, j, hgt[i][j]); const dx = x - cx, dy = y - cy - sz * 0.45; if (Math.abs(dx) / sz + Math.abs(dy) / (sz * 0.5) < 1.05) best = [i, j]; } return best; }
  const add = () => { if (!hot) return; const key = hot.join(); if (key === lastCell) return; lastCell = key; hgt[hot[0]][hot[1]] = Math.min(8, hgt[hot[0]][hot[1]] + 1); };
  stage.addEventListener('pointerdown', () => { lastCell = ''; add(); });
  loop(stage, () => {
    const { ctx, w, h } = o; sz = Math.min(w / (G * 2.2), h / (G * 1.2)); ox = w / 2; oy = h * 0.5 - G * sz * 0.35;
    ctx.clearRect(0, 0, w, h);
    hot = ptr.x > -900 ? cell(ptr.x, ptr.y) : null; if (ptr.down) add(); else lastCell = '';
    for (let s = 0; s < 2 * G; s++) for (let i = 0; i < G; i++) { const j = s - i; if (j < 0 || j >= G) continue;
      const hh = hgt[i][j], isHot = hot && hot[0] === i && hot[1] === j;
      for (let k = 0; k <= Math.max(hh, 0); k++) {
        if (k === 0 && hh > 0) continue;
        const top = k === hh || (hh === 0 && k === 0);
        const [x, y] = iso(i, j, k), hl = isHot && top;
        const base = hh === 0 ? [29, 25, 48] : [124 + k * 12, 77 + k * 14, 255];
        const c = (m) => `rgb(${Math.min(255, base[0] * m)|0},${Math.min(255, base[1] * m)|0},${Math.min(255, base[2] * m)|0})`;
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,10,19,.55)';
        ctx.fillStyle = hl ? '#ff9a78' : c(1.1); ctx.beginPath(); ctx.moveTo(x, y - sz * 0.5); ctx.lineTo(x + sz, y); ctx.lineTo(x, y + sz * 0.5); ctx.lineTo(x - sz, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (hh > 0) {
          ctx.fillStyle = c(0.62); ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x, y + sz * 0.5); ctx.lineTo(x, y + sz * 0.5 + sz * 0.9); ctx.lineTo(x - sz, y + sz * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = c(0.82); ctx.beginPath(); ctx.moveTo(x + sz, y); ctx.lineTo(x, y + sz * 0.5); ctx.lineTo(x, y + sz * 0.5 + sz * 0.9); ctx.lineTo(x + sz, y + sz * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    }
  });
}

export function initLab() {
  const grid = $('#lab-grid');
  grid.innerHTML = EXPS.map((e, i) => `<article class="lt" aria-label="${e.title} experiment"><div class="lt__bar"><h3>${String(i + 1).padStart(2, '0')} · ${e.title}</h3><span class="mono">${e.tags}</span></div><div class="lt__stage" id="lab-${e.id}"><p class="lt__cap mono">${e.cap}</p></div></article>`).join('');
  type($('#lab-type')); flock($('#lab-flock')); ripple($('#lab-ripple')); voxel($('#lab-voxel'));
}
