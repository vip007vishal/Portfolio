import { $, env, clamp, mulberry } from './util.js';
import { scrollToSection } from './scroll.js';

/* COSMOS: one continuous flight through a star field, between the hero and the work.
   The stars have real 3D positions in a deep volume; the scroll position moves a perspective camera forward through
   them, so near stars sweep past while far ones barely move. Speed, trail length and lens angle all come from one
   curve, which makes the flight reverse exactly when scrolling back. Drawn with raw WebGL: points for the stars,
   short lines for their trails. The loop runs only while the section is on screen.

   THE ARRIVAL: as the camera slows, the stars drift into the exact centre and become one distant star. Selected Work
   sits pinned (CSS sticky, .gate) behind a closed circular aperture at that point; further scrolling opens it. */

const VS = `
attribute vec3 aPos;
attribute vec3 aLook;      // size, tint, tail (0 = head, 1 = end of the trail)
uniform float uZ, uDepth, uStreak, uFocal, uAspect, uRoll, uPx, uTime, uGather;
uniform vec2 uCam;
varying float vA, vT;
void main() {
  float d = mod(aPos.z - uZ, uDepth) + 0.2;                 // distance ahead of the camera; wraps for ever
  float c = cos(uRoll), s = sin(uRoll);
  vec2 v = mat2(c, s, -s, c) * (aPos.xy - uCam);
  float far = d + uStreak * aLook.z;                        // a trail reaches back to where the star was
  float g = smoothstep(0.0, 1.0, clamp((uGather - aLook.y * 0.35) / 0.65, 0.0, 1.0));   // each star leaves in its own time
  gl_Position = vec4(v.x * uFocal / uAspect * (1.0 - g), v.y * uFocal * (1.0 - g), 0.0, far);
  gl_PointSize = clamp(aLook.x * uPx / d, 1.0, 9.0 * uPx / 6.0) * (1.0 - 0.4 * g);
  float near = smoothstep(0.2, 2.2, d), depth = 1.0 - smoothstep(uDepth * 0.45, uDepth, d);
  float twinkle = 0.82 + 0.18 * sin(uTime * (0.7 + aLook.y) + aPos.x * 17.0);
  vA = near * depth * twinkle * (1.0 - smoothstep(0.35, 0.95, g)) * (1.0 - aLook.z * 0.92);   // its light passes into the centre
  vT = aLook.y;
}`;
const FS = `
precision mediump float;
uniform float uPoint;
varying float vA, vT;
void main() {
  float a = vA;
  if (uPoint > 0.5) a *= 1.0 - smoothstep(0.12, 0.5, length(gl_PointCoord - 0.5));
  vec3 col = vT < 0.55 ? mix(vec3(1.0, 0.97, 0.95), vec3(0.80, 0.74, 1.0), vT / 0.55)
                       : mix(vec3(0.80, 0.74, 1.0), vec3(0.55, 0.42, 1.0), (vT - 0.55) / 0.45);
  gl_FragColor = vec4(col * a, a);
}`;

const DEPTH = 46, TRAVEL = 150;
const K = 0.794;   // makes the speed continuous where acceleration turns into arrival
/* 0..1 of the section's scroll -> 0..1 of the distance: accelerates for most of the way, then settles */
const flight = (p) => {
  const a = p < 0.8 ? K * Math.pow(p / 0.8, 2.6) : K + (1 - K) * (1 - Math.pow(1 - (p - 0.8) / 0.2, 2.5));
  return 0.1 * p + 0.9 * a;
};
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function initCosmos() {
  const { ScrollTrigger } = window;
  const sec = $('#cosmos'); if (!sec || env.reduced) return null;       // reduced motion: the section is not shown (CSS)
  const stick = $('#cosmos-stick'), canvas = $('#cosmos-canvas');
  let gl = null, U = null, count = 0, W = 0, H = 0, dpr = 1, raf = 0, running = false, inView = false;
  let target = 0, p = 0, last = 0;

  /* ---- the arrival: one star, then the aperture ---- */
  const work = $('#work'), gate = work && work.closest('.gate');
  const star = document.createElement('canvas');
  star.className = 'cosmos-star'; star.setAttribute('aria-hidden', 'true');
  const sx = star.getContext('2d');
  const gated = !!(gate && sx);
  let q = 0, lit = false;
  const hold = () => (gated ? gate.offsetHeight - work.offsetHeight : 0);   // the scroll length of the reveal

  function aperture() {
    const s = stick.getBoundingClientRect();
    const cx = stick.clientWidth / 2, cy = s.top + s.height / 2;
    const t = clamp((q - 0.1) / 0.88, 0, 1);                                // a short dwell on the star first
    const reach = Math.hypot(cx, Math.max(cy, innerHeight - cy)) + 2;
    return { cx, cy, t, r: reach * Math.pow(t, 2.1) };
  }
  function clip() {
    if (!gated) return;
    if (q >= 0.999) { work.style.clipPath = ''; return; }
    const { cx, cy, r } = aperture(), box = work.getBoundingClientRect();
    work.style.clipPath = `circle(${r.toFixed(1)}px at ${(cx - box.left).toFixed(1)}px ${(cy - box.top).toFixed(1)}px)`;
  }
  const glow = (x, y, r0, r1, stops) => {
    const g = sx.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    sx.fillStyle = g; sx.beginPath(); sx.arc(x, y, r1, 0, Math.PI * 2); sx.fill();
  };
  function unlight() { if (lit) { lit = false; sx.clearRect(0, 0, star.width, star.height); star.style.display = 'none'; } }
  function light(now) {
    if (!gated) return;
    const born = smooth(0.88, 1, p);
    if (!inView || born <= 0 || q >= 0.999) return unlight();
    const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (star.width !== w || star.height !== h) { star.width = w; star.height = h; }
    lit = true; star.style.display = 'block';
    sx.setTransform(k, 0, 0, k, 0, 0); sx.clearRect(0, 0, innerWidth, innerHeight);
    const { cx, cy, t, r } = aperture();

    /* the rim of the opening: the star's light, spread around the new space */
    if (r > 1) {
      const a = (1 - smooth(0.6, 1, t)) * smooth(0, 0.05, t), out = 26 + r * 0.09, inn = Math.min(r, 14 + r * 0.14);
      const edge = inn / (inn + out);
      glow(cx, cy, r - inn, r + out, [[0, 'rgba(124,77,255,0)'], [edge * 0.8, `rgba(154,120,255,${0.16 * a})`], [edge, `rgba(222,210,255,${0.75 * a})`], [edge + (1 - edge) * 0.2, `rgba(154,120,255,${0.3 * a})`], [1, 'rgba(124,77,255,0)']]);
    }

    /* the star itself: sharp core, violet-white glow, thin halo, a four-point flare */
    const a = born * (1 - smooth(0.02, 0.3, t));
    if (a <= 0.002) return;
    const breathe = 1 + Math.sin(now / 420) * 0.05, s = (0.35 + 0.65 * born) * (1 + t * 2.2) * breathe;
    sx.globalCompositeOperation = 'lighter';
    glow(cx, cy, 0, 74 * s, [[0, `rgba(176,148,255,${0.5 * a})`], [0.22, `rgba(140,100,255,${0.2 * a})`], [1, 'rgba(124,77,255,0)']]);
    sx.strokeStyle = `rgba(185,166,255,${0.16 * a})`; sx.lineWidth = 1;
    sx.beginPath(); sx.arc(cx, cy, 34 * s, 0, Math.PI * 2); sx.stroke();
    for (const [dx, dy, len] of [[1, 0, 118], [0, 1, 66], [0.707, 0.707, 22], [0.707, -0.707, 22]]) {
      const l = len * s, g = sx.createLinearGradient(cx - dx * l, cy - dy * l, cx + dx * l, cy + dy * l);
      g.addColorStop(0, 'rgba(154,120,255,0)'); g.addColorStop(0.5, `rgba(240,234,255,${0.85 * a})`); g.addColorStop(1, 'rgba(154,120,255,0)');
      sx.strokeStyle = g; sx.beginPath(); sx.moveTo(cx - dx * l, cy - dy * l); sx.lineTo(cx + dx * l, cy + dy * l); sx.stroke();
    }
    glow(cx, cy, 0, 9 * s, [[0, `rgba(255,255,255,${a})`], [0.3, `rgba(248,244,255,${a})`], [0.55, `rgba(206,190,255,${0.6 * a})`], [1, 'rgba(154,120,255,0)']]);
    sx.globalCompositeOperation = 'source-over';
  }
  const reveal = (s) => { q = s.progress; clip(); light(performance.now()); };

  const root = document.documentElement;
  const fail = (why) => { gl = null; stop(); root.classList.add('cosmos-nogl'); console.info('Star field is showing its static sky (' + why + ')'); };

  function init() {
    if (gl) return true;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false });
      if (!gl) throw new Error('WebGL is not available');
      const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);

      /* two vertices per star (head, tail), interleaved, so the same buffer draws both points and trails */
      count = env.lowPower ? 1700 : 4200;
      const r = mulberry(31), data = new Float32Array(count * 12);
      for (let i = 0; i < count; i++) {
        const ang = r() * Math.PI * 2, rad = 0.5 + Math.pow(r(), 0.62) * 17;       // a clear core, so nothing hits the lens
        const x = Math.cos(ang) * rad * 1.25, y = Math.sin(ang) * rad * 0.85, z = r() * DEPTH;
        const size = r() < 0.025 ? 80 + r() * 70 : 16 + r() * r() * 46, tint = r();
        data.set([x, y, z, size, tint, 0, x, y, z, size, tint, 1], i * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'aPos'), aLook = gl.getAttribLocation(prog, 'aLook');
      U = {}; ['uZ', 'uDepth', 'uStreak', 'uFocal', 'uAspect', 'uRoll', 'uPx', 'uTime', 'uGather', 'uCam', 'uPoint'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
      U.aPos = aPos; U.aLook = aLook;
      gl.enableVertexAttribArray(aPos); gl.enableVertexAttribArray(aLook);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(U.uDepth, DEPTH);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });
      size();
      return true;
    } catch (err) { fail(err.message); return false; }
  }

  const layout = (stride, offset) => {          // stride 24 bytes = per vertex (trails); 48 = heads only (points)
    gl.vertexAttribPointer(U.aPos, 3, gl.FLOAT, false, stride, offset);
    gl.vertexAttribPointer(U.aLook, 3, gl.FLOAT, false, stride, offset + 12);
  };
  function draw(now) {
    if (!gl) return;
    const z = flight(p), speed = clamp((flight(Math.min(1, p + 0.005)) - flight(Math.max(0, p - 0.005))) / 0.01 / 3.2, 0, 1);
    gl.uniform1f(U.uZ, z * TRAVEL);
    gl.uniform1f(U.uStreak, speed * speed * 3.4);
    gl.uniform1f(U.uFocal, 1.5 - 0.5 * speed);                              // the lens opens as the camera speeds up
    gl.uniform1f(U.uAspect, W / H);
    gl.uniform1f(U.uRoll, p * 0.42 - 0.1);                                  // a slow bank along the path
    gl.uniform2f(U.uCam, Math.sin(p * 4.1) * 0.7, Math.sin(p * 2.7) * 0.4);
    gl.uniform1f(U.uPx, dpr);
    gl.uniform1f(U.uTime, now / 1000);
    gl.uniform1f(U.uGather, smooth(0.86, 0.995, p));                        // arrival: the field is drawn into one star
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (speed > 0.06) { layout(24, 0); gl.uniform1f(U.uPoint, 0); gl.drawArrays(gl.LINES, 0, count * 2); }
    layout(48, 0); gl.uniform1f(U.uPoint, 1); gl.drawArrays(gl.POINTS, 0, count);
  }

  function size() {
    if (!gl) return;
    dpr = Math.min(devicePixelRatio || 1, env.lowPower ? 1.25 : 1.6);
    const w = stick.clientWidth, h = stick.clientHeight;
    if (!w || !h) return;
    W = Math.round(w * dpr); H = Math.round(h * dpr);
    canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H);
    draw(performance.now());
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    p += (target - p) * (1 - Math.exp(-dt * 9));                            // a little inertia on top of the scroll
    stick.style.setProperty('--p', p.toFixed(4));
    draw(now);
    light(now);
  }
  function start() { if (running || !inView || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  if (gated) { root.classList.add('is-gate'); document.body.appendChild(star); }
  /* the flight ends where the reveal begins */
  const st = ScrollTrigger.create({
    trigger: sec, start: 'top top', end: () => `bottom bottom+=${hold()}`,
    onUpdate: (s) => (target = s.progress), onRefresh: (s) => (target = s.progress)
  });
  let gateSt = null, measuring = null, settled = null, focusIn = null, onHash = null;
  if (gated) {
    gateSt = ScrollTrigger.create({ trigger: gate, start: 'top top', end: () => '+=' + hold(), onUpdate: reveal, onRefresh: reveal });
    /* triggers inside the pinned section must be measured where it ends up, not where it is held */
    measuring = () => { work.style.position = 'relative'; work.style.top = hold() + 'px'; };
    settled = () => { work.style.position = work.style.top = ''; reveal(gateSt); };
    ScrollTrigger.addEventListener('refreshInit', measuring);
    ScrollTrigger.addEventListener('refresh', settled);
    /* keyboard focus must never land on something still behind the aperture */
    focusIn = () => { if (q < 0.999) scrollToSection('work', { immediate: true }); };
    work.addEventListener('focusin', focusIn);
    /* a typed or history #work jump is the browser's own, and would stop at the star */
    onHash = () => { if (location.hash === '#work') requestAnimationFrame(() => scrollToSection('work', { immediate: true })); };
    addEventListener('hashchange', onHash);
    q = gateSt.progress; clip();
  }
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!inView) { unlight(); return stop(); }
    init(); p = target = st.progress; start();
  }, { rootMargin: '10% 0px' });
  io.observe(sec);
  const ro = new ResizeObserver(size); ro.observe(stick);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVis);

  function dispose() {
    stop(); io.disconnect(); ro.disconnect(); st.kill(); document.removeEventListener('visibilitychange', onVis);
    if (gated) {
      gateSt.kill(); ScrollTrigger.removeEventListener('refreshInit', measuring); ScrollTrigger.removeEventListener('refresh', settled);
      work.removeEventListener('focusin', focusIn); removeEventListener('hashchange', onHash); work.style.clipPath = ''; root.classList.remove('is-gate'); star.remove();
    }
    if (gl) { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); gl = null; }
  }
  addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });
  return { dispose };
}
