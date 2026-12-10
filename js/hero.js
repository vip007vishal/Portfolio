import { $, $$, env, clamp, lerp, mulberry, fpsWatch, whenVisible } from './util.js';
import { monogramPoints, drawMonogram } from './shapes.js';
import { portraitTargets, nameTargets } from './portrait.js';
import { lockScroll, unlockScroll } from './scroll.js';

const VERT = /* glsl */ `
uniform float uTime, uM1, uM2, uPx, uP, uN, uPS, uNS, uReveal, uLight, uDens;
uniform vec3 uOff;           // monogram offset (world)
uniform float uMono;         // monogram scale
uniform vec3 uNet;           // network scale
uniform vec3 uPOff, uNOff;   // portrait / name offsets (world)
uniform vec3 uPointer;
attribute vec3 aB, aC0, aC1, aP, aN, aCol;
attribute vec4 aMisc;        // seed, size, kind, t
varying float vSeed, vKind, vDepth, vE, vM2, vWP, vWN, vLit, vVis;
varying vec3 vCol;

/* Stages, in order: cloud -> portrait (uP) -> name (uN) -> monogram (uM1) -> network (uM2).
   Every smoothstep below has ascending edges (edge0 < edge1); the delays are chosen so each stage reaches exactly 1
   when its uniform reaches 1. */
vec3 morph(vec3 A, vec3 B, vec3 C, float seed, out float e0o, out float eno, out float e1o, out float e2o) {
  vec3 Pw = aP * vec3(uPS, uPS, uPS * 1.2) + uPOff;
  vec3 Nw = aN * vec3(uNS, uNS, uNS) + uNOff;
  float rad = clamp(length(aP.xy * vec2(0.9, 0.78)), 0.0, 1.0);
  float d0 = seed * 0.45;
  float dn = (1.0 - rad) * 0.38 + seed * 0.12;   // the outer silhouette lets go first, the face centre last
  float d1 = seed * 0.55, d2 = (1.0 - seed) * 0.5;
  float e0 = smoothstep(d0, d0 + 0.5, uP);
  float en = smoothstep(dn, dn + 0.5, uN);
  float e1 = smoothstep(d1, d1 + 0.45, uM1);
  float e2 = smoothstep(d2, d2 + 0.5, uM2);
  vec3 arc = vec3(sin(seed * 91.7), cos(seed * 57.3), sin(seed * 23.1)) * 1.6;
  vec3 p = mix(A, Pw, e0) + arc * sin(e0 * 3.14159);
  // travelling between portrait and name: sweep through depth rather than fading
  p = mix(p, Nw, en) + vec3(arc.y * 0.7, arc.z * 0.5, (seed - 0.5) * 9.0) * sin(en * 3.14159);
  p = mix(p, B * vec3(uMono, uMono, uMono * 1.4) + uOff, e1) + arc.zxy * sin(e1 * 3.14159);
  p = mix(p, C * uNet, e2) + arc.yzx * 1.2 * sin(e2 * 3.14159);
  e0o = e0; eno = en; e1o = e1; e2o = e2;
  return p;
}

void main() {
  float seed = aMisc.x, kind = aMisc.z;
  vec3 C = mix(aC0, aC1, fract(aMisc.w + uTime * 0.035 * (0.6 + seed)));
  float e0, en, e1, e2;
  vec3 p = morph(position, aB, C, seed, e0, en, e1, e2);
  float wP = e0 * (1.0 - en) * (1.0 - e1);        // how much this particle is currently "portrait"
  float wN = en * (1.0 - e1);                      // ...or "name"
  float cloud = (1.0 - e0) * (1.0 - e1), mono = e1 * (1.0 - e2), net = e2;
  p += vec3(sin(uTime * 0.31 + seed * 40.0), cos(uTime * 0.27 + seed * 31.0), sin(uTime * 0.2 + seed * 17.0)) * (cloud * 0.35 + mono * 0.03 + net * 0.05 + wN * 0.015);
  // the portrait breathes: slow depth swell and a travelling ripple, far too small to move any feature
  p.z += wP * (sin(uTime * 0.9 + aP.y * 3.2 + aP.x * 2.1) * 0.05 + sin(uTime * 0.45) * 0.03);
  // pointer repulsion, softened on the portrait so the likeness is never smeared
  vec2 dir = p.xy - uPointer.xy;
  float d = length(dir);
  float f = 1.0 - smoothstep(0.0, 2.4, d);
  p.xy += normalize(dir + 1e-4) * f * f * 0.85 * (1.0 - wP * 0.9);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float big = mix(0.3, 1.0, clamp(mono + net, 0.0, 1.0));
  float sz = aMisc.y * (1.7 + mono * 1.1 + net * 0.5) * (kind > 1.5 ? big : 1.0);
  sz *= 1.0 + wP * 0.35 + wN * 0.2;
  float tw = 1.0 + wP * 0.22 * sin(uTime * 2.3 + seed * 60.0);   // controlled shimmer
  gl_PointSize = sz * tw * uPx * (9.0 / -mv.z);
  vSeed = seed; vKind = kind; vDepth = clamp((mv.z + 22.0) / 18.0, 0.0, 1.0); vE = mono; vM2 = net;
  vWP = wP; vWN = wN; vCol = aCol;
  // a slow lamp sweeping across the face
  vLit = wP * (1.0 - smoothstep(0.0, 0.45, abs(aP.x * 0.8 + aP.y * 0.35 - uLight)));
  vVis = step(seed, uReveal) * mix(uDens, 1.0, clamp(wP + wN, 0.0, 1.0));
}`;

const FRAG = /* glsl */ `
precision mediump float;
varying float vSeed, vKind, vDepth, vE, vM2, vWP, vWN, vLit, vVis;
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5 || vVis <= 0.0) discard;
  float a = 1.0 - smoothstep(0.05, 0.5, d);
  vec3 lav = vec3(0.84, 0.80, 1.0), vio = vec3(0.50, 0.32, 1.0), ember = vec3(1.0, 0.48, 0.30);
  vec3 col = mix(vio, lav, vSeed);
  if (vKind > 2.5) col = mix(col, ember, vM2);       // hubs
  else if (vKind > 1.5) col = mix(col, vec3(1.0), 0.55);  // nodes
  col = mix(col, vCol * (1.0 + vLit * 0.9) + lav * vLit * 0.25, vWP);   // portrait: the photograph's own colour
  col = mix(col, vec3(0.95, 0.92, 1.0), vWN * 0.85);                      // name: bone-white with a lavender cast
  a *= mix(0.55, 1.0, vDepth) * (vKind > 1.5 ? 1.0 : 0.9);
  a *= 1.0 + vWP * 0.45 + vWN * 1.1;   // the likeness and the name need more light than the dust around them
  gl_FragColor = vec4(col * (1.0 + vE * 0.6), min(a, 1.0) * vVis);
}`;

const LVERT = /* glsl */ `
uniform float uTime, uM1, uM2;
uniform vec3 uOff; uniform float uMono; uniform vec3 uNet;
attribute vec3 aB, aC0;
attribute float aSeed;
varying float vA;
void main() {
  float seed = aSeed;
  float d1 = seed * 0.55, d2 = (1.0 - seed) * 0.5;
  float e1 = smoothstep(d1, d1 + 0.45, uM1);
  float e2 = smoothstep(d2, d2 + 0.5, uM2);
  vec3 arc = vec3(sin(seed * 91.7), cos(seed * 57.3), sin(seed * 23.1)) * 1.6;
  vec3 p = mix(position, aB * vec3(uMono, uMono, uMono * 1.4) + uOff, e1) + arc * sin(e1 * 3.14159);
  p = mix(p, aC0 * uNet, e2) + arc.yzx * 1.2 * sin(e2 * 3.14159);
  p += vec3(sin(uTime * 0.31 + seed * 40.0), cos(uTime * 0.27 + seed * 31.0), sin(uTime * 0.2 + seed * 17.0)) * (e2 * 0.05);
  vA = e2 * e2;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const LFRAG = /* glsl */ `precision mediump float; varying float vA; void main(){ gl_FragColor = vec4(0.62, 0.52, 1.0, vA * 0.42); }`;

/* ---- network layout (normalised) ---- */
function buildNetwork(seed = 11) {
  const r = mulberry(seed);
  const nodes = [], edges = [], hubs = [], seen = new Set();
  const link = (a, b) => { const k = a < b ? a + '-' + b : b + '-' + a; if (a !== b && !seen.has(k)) { seen.add(k); edges.push([a, b]); } };
  const HUBS = 6, SAT = 26;
  for (let h = 0; h < HUBS; h++) {
    const a = (h / HUBS) * Math.PI * 2 + 0.35;
    const hub = { x: Math.cos(a) * 0.66, y: Math.sin(a) * 0.56, z: (r() - 0.5) * 0.5, hub: true };
    const hi = nodes.length; hubs.push(hi); nodes.push(hub);
    const start = nodes.length;
    for (let s = 0; s < SAT; s++) {
      const ang = r() * Math.PI * 2, rad = 0.05 + Math.pow(r(), 1.15) * 0.17;
      nodes.push({ x: hub.x + Math.cos(ang) * rad * 1.2, y: hub.y + Math.sin(ang) * rad, z: hub.z + (r() - 0.5) * 0.3 });
    }
    const near = [];
    for (let s = start; s < nodes.length; s++) {
      const d = nodes.slice(start).map((o, k) => [(nodes[s].x - o.x) ** 2 + (nodes[s].y - o.y) ** 2, start + k]).filter((q) => q[1] !== s).sort((p, q) => p[0] - q[0]);
      link(s, d[0][1]); link(s, d[1][1]); if (r() < 0.3) link(s, d[2][1]);
      near.push([(nodes[s].x - hub.x) ** 2 + (nodes[s].y - hub.y) ** 2, s]);
    }
    near.sort((p, q) => p[0] - q[0]).slice(0, 7).forEach((q) => link(hi, q[1]));
  }
  for (let h = 0; h < HUBS; h++) { link(hubs[h], hubs[(h + 1) % HUBS]); link(hubs[h], hubs[(h + 2) % HUBS]); }
  return { nodes, edges, hubs };
}

export function canWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/* Static fallback: reduced motion or no WebGL. */
export function heroStatic(canvas, hero) {
  hero.classList.add('hero--static');
  /* a canvas that has held a WebGL context can never return a 2d one, so always paint on a fresh element */
  const fresh = canvas.cloneNode(false);
  canvas.replaceWith(fresh); canvas = fresh;
  const ctx = canvas.getContext('2d');
  const paint = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
    canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const wide = w / h > 1.1, S = Math.min(h * (wide ? 0.34 : 0.22), w * 0.3);
    const cx = wide ? w * 0.72 : w * 0.5, cy = wide ? h * 0.46 : h * 0.26;
    const pts = monogramPoints(2600, 3), net = buildNetwork(5);
    ctx.fillStyle = 'rgb(214,204,255)';
    for (let i = 0; i < pts.length; i += 3) { ctx.globalAlpha = 0.5 + (i % 7) * 0.08; ctx.fillRect(cx + pts[i] * S, cy - pts[i + 1] * S, 2, 2); }
    ctx.globalAlpha = 0.1; ctx.strokeStyle = '#9a78ff'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [a, b] of net.edges) { const A = net.nodes[a], B = net.nodes[b]; ctx.moveTo(w * 0.5 + A.x * w * 0.46, h * 0.5 - A.y * h * 0.4); ctx.lineTo(w * 0.5 + B.x * w * 0.46, h * 0.5 - B.y * h * 0.4); }
    ctx.stroke(); ctx.globalAlpha = 1;
  };
  paint();
  addEventListener('resize', paint);
  /* the same hand-off as the WebGL hero: copy and ink dissolve together so the star field beneath is revealed, never a curtain */
  const stick = hero.querySelector('.hero__sticky') || hero, copy = hero.querySelector('#hero-copy');
  const link = () => {
    const ST = window.ScrollTrigger; if (!ST) return;
    ST.create({ trigger: hero, start: 'top top', end: 'bottom bottom', onUpdate: (s) => {
      const p = s.progress;
      if (copy) copy.style.opacity = 1 - Math.min(1, Math.max(0, (p - 0.35) / 0.3));
      stick.style.opacity = 1 - Math.min(1, Math.max(0, (p - 0.8) / 0.2));
    } });
  };
  link();
  return {
    start() {
      /* text is revealed by CSS (html.is-open); nothing to do for the static hero */
    },
    dispose() {}
  };
}

/* opts.portrait: URL of the cut-out photograph. When given, the stages cloud -> portrait -> name are built too. */
export async function initHero(canvas, hero, opts = {}) {
  const T = await import('../vendor/three.min.js');
  const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  const mobile = innerWidth < 760;
  const wantIntro = !!opts.portrait;
  /* the likeness needs density; the other stages do not, so brightness is normalised with uDens */
  const N = wantIntro ? (env.lowPower ? (mobile ? 16000 : 22000) : 38000) : env.lowPower ? (mobile ? 5200 : 8500) : 15000;
  const r = mulberry(21);
  const stacked = innerWidth / innerHeight < 1;
  let portrait = null, name = null;
  if (wantIntro) {
    try { portrait = await portraitTargets(opts.portrait, N, 5, env.lowPower ? 384 : 512); name = await nameTargets(N, stacked); }
    catch (err) { console.info('Portrait sequence unavailable (' + err.message + ')'); }
  }

  /* take the context ourselves so a missing GPU falls back quietly, with no probe context */
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' }) || canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: true });
  let dpr = Math.min(devicePixelRatio, env.lowPower ? 1.25 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 80);
  camera.position.z = 14;

  /* targets */
  const net = buildNetwork();
  const NN = net.nodes.length;
  const A = new Float32Array(N * 3), B = monogramPoints(N, 9), P = portrait ? portrait.pos : new Float32Array(N * 3), PC = portrait ? portrait.col : new Float32Array(N * 3), NM = name ? name.pos : new Float32Array(N * 3), C0 = new Float32Array(N * 3), C1 = new Float32Array(N * 3), M = new Float32Array(N * 4);
  const edgeParts = Math.floor((N - NN) * 0.55);
  for (let i = 0; i < N; i++) {
    // cloud: wide shell with a soft core
    const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = 5 + Math.pow(r(), 0.6) * 12, s = Math.sqrt(1 - u * u);
    A[i * 3] = Math.cos(th) * s * rad * 1.5; A[i * 3 + 1] = u * rad * 0.8; A[i * 3 + 2] = Math.sin(th) * s * rad * 0.9 - 4;
    M[i * 4] = r();
    let kind = 0, size = 0.8 + r() * 1.1, t = r();
    let c0, c1;
    if (i < NN) { // node particles
      const n = net.nodes[i]; c0 = c1 = [n.x, n.y, n.z]; kind = n.hub ? 3 : 2; size = n.hub ? 7 : 3.4;
    } else if (i < NN + edgeParts) { // particles streaming along edges
      const e = net.edges[Math.floor(r() * net.edges.length)], a = net.nodes[e[0]], b = net.nodes[e[1]]; kind = 1;
      c0 = [a.x, a.y, a.z]; c1 = [b.x, b.y, b.z]; size = 0.7 + r() * 0.8;
    } else { // dust
      c0 = c1 = [(r() * 2 - 1) * 1.25, (r() * 2 - 1) * 1.0, (r() - 0.5) * 1.4]; size = 0.5 + r() * 0.7;
    }
    C0.set(c0, i * 3); C1.set(c1, i * 3);
    M[i * 4 + 1] = size; M[i * 4 + 2] = kind; M[i * 4 + 3] = t;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(A, 3));
  geo.setAttribute('aB', new T.BufferAttribute(B, 3));
  geo.setAttribute('aC0', new T.BufferAttribute(C0, 3));
  geo.setAttribute('aC1', new T.BufferAttribute(C1, 3));
  geo.setAttribute('aMisc', new T.BufferAttribute(M, 4));
  geo.setAttribute('aP', new T.BufferAttribute(P, 3));
  geo.setAttribute('aN', new T.BufferAttribute(NM, 3));
  geo.setAttribute('aCol', new T.BufferAttribute(PC, 3));
  geo.boundingSphere = null;
  const uni = {
    uTime: { value: 0 }, uM1: { value: 0 }, uM2: { value: 0 }, uPx: { value: dpr },
    uOff: { value: new T.Vector3() }, uMono: { value: 3 }, uNet: { value: new T.Vector3(6, 4, 4) }, uPointer: { value: new T.Vector3(99, 99, 0) },
    uP: { value: 0 }, uN: { value: 0 }, uPS: { value: 4 }, uNS: { value: 6 }, uReveal: { value: 1 }, uLight: { value: -2 },
    uDens: { value: Math.min(1, Math.sqrt(15000 / N) * 1.05) },
    uPOff: { value: new T.Vector3() }, uNOff: { value: new T.Vector3() }
  };
  const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const points = new T.Points(geo, mat); points.frustumCulled = false;
  scene.add(points);

  /* network lines (endpoints follow the same morph as their node particle) */
  const lp = new Float32Array(net.edges.length * 6), lb = new Float32Array(net.edges.length * 6), lc = new Float32Array(net.edges.length * 6), ls = new Float32Array(net.edges.length * 2);
  net.edges.forEach(([a, b], i) => {
    [a, b].forEach((n, k) => {
      lp.set(A.subarray(n * 3, n * 3 + 3), i * 6 + k * 3);
      lb.set(B.subarray(n * 3, n * 3 + 3), i * 6 + k * 3);
      lc.set(C0.subarray(n * 3, n * 3 + 3), i * 6 + k * 3);
      ls[i * 2 + k] = M[n * 4];
    });
  });
  const lgeo = new T.BufferGeometry();
  lgeo.setAttribute('position', new T.BufferAttribute(lp, 3));
  lgeo.setAttribute('aB', new T.BufferAttribute(lb, 3));
  lgeo.setAttribute('aC0', new T.BufferAttribute(lc, 3));
  lgeo.setAttribute('aSeed', new T.BufferAttribute(ls, 1));
  const lmat = new T.ShaderMaterial({ vertexShader: LVERT, fragmentShader: LFRAG, uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const lines = new T.LineSegments(lgeo, lmat); lines.frustumCulled = false;
  scene.add(lines);

  /* layout depends on viewport */
  const labels = $$('#hero-nodes li');
  const tmp = new T.Vector3();
  let W = 1, H = 1, aspect = 1, visH = 10, visW = 10;
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight; aspect = W / H;
    renderer.setSize(W, H, false);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    visH = 2 * 14 * Math.tan((40 * Math.PI) / 360); visW = visH * aspect;
    if (aspect > 1.15) { uni.uMono.value = Math.min(visH * 0.34, 3.6); uni.uOff.value.set(visW * 0.2, visH * 0.02, 0); }
    else { const short = H < 700; uni.uMono.value = Math.min(visW * (short ? 0.19 : 0.27), 2.4); uni.uOff.value.set(0, visH * (short ? 0.3 : 0.23), 0); }
    uni.uNet.value.set(visW * 0.45, visH * (aspect > 1.15 ? 0.4 : 0.3), 4);
    /* portrait: as tall as the stage allows, never wider than it; nudged up on phones to leave room for the welcome line */
    const pa = portrait ? portrait.aspect : 0.8;
    uni.uPS.value = Math.min(visH * (aspect > 1.15 ? 0.43 : 0.36), (visW * 0.96) / (2 * pa));
    uni.uPOff.value.set(0, aspect > 1.15 ? -visH * 0.06 : visH * 0.02, 0);
    /* name: full width on landscape, stacked on portrait screens; sits slightly above centre, welcome line below */
    uni.uNS.value = visW * (aspect > 1.15 ? 0.42 : 0.4);
    uni.uNOff.value.set(0, aspect > 1.15 ? visH * 0.07 : visH * 0.12, 0);
  }
  layout();
  const ro = new ResizeObserver(layout); ro.observe(canvas);

  /* interaction */
  const ptr = { x: 99, y: 99, tx: 99, ty: 99, px: 0, py: 0 };
  const onMove = (e) => { const b = canvas.getBoundingClientRect(); const nx = ((e.clientX - b.left) / b.width) * 2 - 1, ny = -(((e.clientY - b.top) / b.height) * 2 - 1); ptr.tx = nx * visW * 0.5; ptr.ty = ny * visH * 0.5; ptr.px = nx; ptr.py = ny; };
  const onLeave = () => { ptr.tx = 99; ptr.ty = 99; ptr.px = 0; ptr.py = 0; };
  if (env.fine) { addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('pointerleave', onLeave); }

  /* state driven by intro time + scroll */
  const S = { p: 0 };
  const copy = $('#hero-copy'), caption = $('#hero-caption'), stick = hero.querySelector('.hero__sticky') || hero;
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  function apply(p) {
    S.p = p;
    uni.uM2.value = ease(clamp((p - 0.06) / 0.62, 0, 1));
    const fade = clamp(p / 0.28, 0, 1);
    copy.style.opacity = 1 - fade; copy.style.transform = `translate3d(0,${-fade * 5}vh,0)`; copy.style.pointerEvents = fade > 0.6 ? 'none' : '';
    const lab = clamp((p - 0.55) / 0.14, 0, 1) * (1 - clamp((p - 0.74) / 0.1, 0, 1));
    caption.style.opacity = lab;
    labels.forEach((l) => (l.style.opacity = lab));
    const dolly = ease(clamp((p - 0.78) / 0.22, 0, 1));
    camera.position.z = 14 - dolly * 6;
    stick.style.opacity = 1 - clamp((p - 0.8) / 0.2, 0, 1);       // the network and its ink dissolve together while the star field, already pinned beneath, opens
  }
  const st = ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom bottom', onUpdate: (s) => apply(s.progress) });

  /* render loop, paused off-screen */
  let raf = 0, running = false, last = performance.now();
  const watch = fpsWatch((ms) => {
    if (ms > 30 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); uni.uPx.value = 1; layout(); }
    else if (ms > 34) geo.setDrawRange(0, Math.floor(N * 0.6));
  });
  const labelPos = [];
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    uni.uTime.value += dt;
    ptr.x = lerp(ptr.x, ptr.tx, 0.14); ptr.y = lerp(ptr.y, ptr.ty, 0.14);
    uni.uPointer.value.set(ptr.x, ptr.y, 0);
    camera.position.x = lerp(camera.position.x, ptr.px * 0.35, 0.05); camera.position.y = lerp(camera.position.y, ptr.py * 0.25, 0.05); camera.lookAt(0, 0, 0);
    if (S.p > 0.5) {
      net.hubs.forEach((n, i) => {
        const nd = net.nodes[n], v = uni.uNet.value;
        tmp.set(nd.x * v.x, nd.y * v.y, nd.z * v.z).project(camera);
        const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H;
        labels[i].style.transform = `translate3d(${x + 14}px,${y - 8}px,0)`;
      });
    }
    watch();
    renderer.render(scene, camera);
  }
  const play = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  const stopVis = whenVisible(hero, play, pause, '120px');
  const onVis = () => (document.hidden ? pause() : play());
  document.addEventListener('visibilitychange', onVis);
  apply(0);
  canvas.style.opacity = 0;
  play();

  /* entrance (no intro): cloud -> monogram, then copy */
  let started = false, tl = null;
  function start() {
    if (started) return; started = true;
    gsap.to(canvas, { opacity: 1, duration: 1.2, ease: 'power2.out' });
    gsap.to(uni.uM1, { value: 1, duration: 3.2, ease: 'power2.inOut', delay: 0.1 });
  }

  /* The signature sequence. One particle population, five stages:
     darkness + emergence -> my face -> breathing -> name -> monogram (then the page opens and the network follows on scroll). */
  const welcome = $('#welcome');
  function playIntro({ onOpen, onDone } = {}) {
    if (started) return null; started = true;
    lockScroll();
    uni.uReveal.value = 0.03;
    camera.position.z = 15.5;
    const done = () => { welcome && welcome.classList.remove('is-on'); unlockScroll(); onDone && onDone(); };
    tl = gsap.timeline({ onComplete: done });
    tl.to(canvas, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0)
      .to(uni.uReveal, { value: 1, duration: 1.6, ease: 'power1.in' }, 0.2)                    // 01 · a few particles, then more, from the dark
      .to(uni.uP, { value: 1, duration: 2.5, ease: 'power2.inOut' }, 0.7)                      // 02 · the face gathers
      .to(uni.uLight, { value: 2.2, duration: 2.6, ease: 'sine.inOut' }, 2.4)                  // 03 · it breathes; a lamp crosses it
      .to(uni.uN, { value: 1, duration: 1.4, ease: 'power2.inOut' }, 3.5)                      // 04+05 · silhouette releases, particles become the name
      .add(() => welcome && welcome.classList.add('is-on'), 4.5)                               // 06 · welcome
      .add(() => welcome && welcome.classList.remove('is-on'), 6.0)
      .to(uni.uM1, { value: 1, duration: 1.4, ease: 'power2.inOut' }, 5.9)                     // 07 · name -> monogram
      .add(() => onOpen && onOpen(), 6.5);
    gsap.to(camera.position, { z: 14, duration: 7, ease: 'sine.inOut' });
    return tl;
  }
  function skip() { // jump straight to the monogram without a hard cut
    if (!tl) return;
    tl.kill(); tl = null;
    welcome && welcome.classList.remove('is-on');
    gsap.to(canvas, { opacity: 1, duration: 0.4 });
    gsap.to(uni.uReveal, { value: 1, duration: 0.4 });
    gsap.to(camera.position, { z: 14, duration: 1 });
    gsap.to(uni.uM1, { value: 1, duration: 1.1, ease: 'power2.inOut', onComplete: () => { unlockScroll(); } });
  }

  function dispose() {
    pause(); stopVis(); ro.disconnect(); st.kill(); if (tl) tl.kill();
    document.removeEventListener('visibilitychange', onVis);
    removeEventListener('pointermove', onMove); document.removeEventListener('pointerleave', onLeave);
    geo.dispose(); lgeo.dispose(); mat.dispose(); lmat.dispose(); renderer.dispose();
  }
  addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });   // kept alive for the back button
  return { start, dispose, playIntro, skip, hasPortrait: !!portrait };
}
