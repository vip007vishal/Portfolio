import { $, $$, env, clamp, fpsWatch } from './util.js';
import { splitWords } from './motion.js';

/* COSMOS: the interlude between the hero and the work.
   One scroll-scrubbed GSAP timeline owns everything: the camera (a fullscreen fragment shader driven by a handful of
   uniforms) and the four statements (DOM text). Because it is a single scrubbed timeline, scrolling backwards
   reverses the journey exactly; nothing plays by itself, nothing snaps, nothing hijacks the wheel.

   The picture is drawn by one raw WebGL context and one fragment shader, not a second Three.js scene:
     - star layers at several depths that fly past under perspective (near ones faster, with optional streaking)
     - a gravitational-lens remap of the sky around the collapsing object (stars bend, pile up and magnify at the rim)
     - a dark shadow, a thin photon ring, a tilted accretion band and its lensed halo
     - a tunnel for the passage through, and an after-glow field the statements resolve out of
   The render loop runs only while the section is on screen. */

const FS = (stars, oct) => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define L ${stars}
#define OCT ${oct}
uniform vec2 uRes, uCam;
uniform float uTime, uTravel, uB, uCollapse, uDisk, uRing, uCore, uRoll, uStreak, uReveal;
uniform float uTunnel, uTun, uExit, uTunGain, uAfter, uHaze, uQ, uFade;

/* smoothstep that is well-defined for descending edges too (the GLSL built-in is not) */
float sd(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.3); a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 tint(float h){
  vec3 a = vec3(1., .97, .95), b = vec3(.80, .74, 1.), c = vec3(.58, .46, 1.);
  return h < .45 ? mix(a, b, h / .45) : mix(b, c, (h - .45) / .55);
}

/* one depth layer of stars. p is centred on the vanishing point; stars keep their cell, the cell grid zooms. */
vec3 layer(vec2 p, float i){
  float ph = uTravel * .2 + i / float(L);
  float t = fract(ph), cyc = floor(ph);
  float scale = mix(46., 4.2, t);
  vec2 q = p * scale, id = floor(q), f = fract(q) - .5;
  float seed = i * 19.31 + cyc * 7.77;
  float cl = sd(.42, .86, vn(id * .09 + seed));                 // loose clusters
  float h = hash(id + seed), thr = .66 - .3 * cl;
  float present = step(thr, h);
  vec2 off = (vec2(hash(id + seed + 3.1), hash(id + seed + 8.7)) - .5) * .7;
  vec2 rd = normalize(p + 1e-5), dd = f - off;
  float along = dot(dd, rd), across = dd.x * rd.y - dd.y * rd.x;
  float dist = length(vec2(along / (1. + uStreak * t * t * 6.), across));
  float sz = (.045 + .09 * hash(id + seed + 5.2)) * mix(.55, 1.7, t);
  float s = sd(sz, 0., dist); s *= s;
  float fade = sd(0., .14, t) * (1. - sd(.82, 1., t));
  float tw = .85 + .15 * sin(uTime * (.6 + h * 1.8) + h * 40.);
  return tint(hash(id + seed + 9.9)) * s * present * fade * tw * (.55 + 1.5 * cl) * (.5 + h);
}

/* a few distinctive luminous points: rare, larger, with a faint cross */
vec3 beacons(vec2 p){
  vec2 q = p * 3.1 + vec2(uTravel * .02, 0.), id = floor(q), f = fract(q) - .5;
  float h = hash(id + 41.7);
  vec2 off = (vec2(hash(id + 1.3), hash(id + 6.1)) - .5) * .6;
  vec2 dd = f - off;
  float core = exp(-dot(dd, dd) * 520.);
  float cross = exp(-abs(dd.x) * 90.) * exp(-abs(dd.y) * 9.) + exp(-abs(dd.y) * 90.) * exp(-abs(dd.x) * 9.);
  return step(.93, h) * (core * 1.8 + cross * .22) * mix(vec3(.9, .88, 1.), vec3(.7, .6, 1.), h) ;
}

vec3 diskColour(float t, float warm){
  vec3 c = mix(vec3(1.1, 1.0, 1.15), vec3(.7, .45, 1.), sd(0., .45, t));
  c = mix(c, vec3(.24, .11, .56), sd(.4, 1., t));
  return c + vec3(.55, .2, .06) * warm * (1. - t) * .35;
}

vec3 space(vec2 uv){
  vec2 d = uv - uCam;
  float r = length(d), b = max(uB, 1e-4);
  vec2 dir = d / max(r, 1e-5);
  float lensOn = sd(.004, .05, b);

  /* where the light seen at this pixel came from: pushed outward near the object (lensing), and pulled into
     curved paths while the matter gathers */
  float srcR = r - .62 * lensOn * b * b / max(r, b * .25);
  srcR = max(srcR, 0.);
  float pull = uCollapse * exp(-srcR * 1.7);
  srcR *= 1. - .36 * pull;
  float ang = uCollapse * 2.4 / (1. + srcR * 5.5);
  vec2 sp = rot(ang) * dir * srcR;

  vec3 col = vec3(.014, .010, .03);
  /* nebular volumes: two scales of fbm, tinted violet and a hint of rose, kept low */
  float n1 = fbm(sp * 1.25 + vec2(uTime * .006, uTravel * .01) + 3.7);
  float n2 = fbm(sp * 3.1 - vec2(uTime * .01, 0.) + 11.2);
  col += vec3(.30, .11, .60) * pow(n1, 2.6) * .85;
  col += vec3(.55, .18, .46) * pow(n2, 3.4) * .26;
  col *= .35 + .65 * sd(1.4, .0, length(sp));
  /* fine, static distant stars, then the flying depth layers and the beacons */
  vec3 st = vec3(0.);
  vec2 g = sp * 64. + 17.; vec2 gi = floor(g), gf = fract(g) - .5;
  st += step(.86, hash(gi)) * sd(.2, 0., length(gf - (vec2(hash(gi + 2.), hash(gi + 5.)) - .5) * .6)) * tint(hash(gi + 3.)) * .55;
  for (int i = 0; i < L; i++) st += layer(sp, float(i));
  st += beacons(sp);
  float mag = 1. + 1.6 * lensOn * (b * b) / (r * r + b * b * .35);
  col += st * mag * uReveal;
  col *= mix(.0, 1., uReveal);

  /* the object */
  vec2 pd = rot(uRoll) * d;
  float sinI = .27;
  vec2 pe = vec2(pd.x, pd.y / sinI);
  float rho = length(pe), rr = r / b;
  float inside = 1. - sd(.96, 1.0, rr);                           // the shadow
  vec3 add = vec3(0.);

  /* accretion band: sheared noise (spiral arms), hot at the inner edge, Doppler-bright on one side */
  float spin = uTime * .32 * pow(b / max(rho, b * .5), 1.5);
  float dn = fbm(rot(spin) * pe / b * 1.6);
  float prof = sd(1.28 * b, 1.4 * b, rho) * (1. - sd(1.9 * b, 3.6 * b, rho)) * pow(clamp(1.28 * b / max(rho, 1e-4), 0., 1.), 1.1);
  float dop = .75 + .5 * clamp(pd.x / max(rho, 1e-4), -1., 1.);
  float tt = clamp((rho / b - 1.3) / 3., 0., 1.);
  vec3 dc = diskColour(tt, clamp(pd.x / max(rho, 1e-4), 0., 1.));
  float front = step(pd.y, 0.), far = 1. - front;
  float diskVis = mix(1. - inside, 1., front);                             // the far side hides behind the shadow
  add += dc * prof * (.4 + 1.7 * dn) * dop * diskVis * uDisk * 1.5;

  /* the lensed image of the band: it wraps over and under the shadow as a bright halo, brightest top and bottom */
  float up = abs(dot(dir, rot(uRoll) * vec2(0., 1.)));
  float halo = exp(-pow((rr - 1.10) / .13, 2.)) * (.45 + .55 * up) + .35 * exp(-pow((rr - 1.28) / .42, 2.)) * up;
  float hn = .45 + 1.1 * fbm(rot(spin * 1.3) * d / b * 2.2 + 4.);
  add += diskColour(clamp((rr - 1.) * .9, 0., 1.), clamp(dot(dir, rot(uRoll) * vec2(1., 0.)), 0., 1.)) * halo * hn * (1.15 + .35 * dop) * uDisk * (1. - inside);
  /* photon ring: thin, bright, defines the edge */
  float ring = exp(-pow((rr - 1.015) / (.022 + .008 / (1. + b * 30.)), 2.));
  add += vec3(1., .96, 1.) * ring * uRing * 2.6 * (.8 + .2 * sin(uTime * 2.1)) ;
  /* the compact core: a hard point of light while the object is still far away, then it becomes the rim glow */
  float pulse = 1. + .1 * sin(uTime * 2.6) * uCore;
  float glow = uCore * pulse * (pow(clamp(b * 1.1 / (r + b * .45), 0., 1.), 1.7) * 1.4 + .004 / (r + .004));
  add += vec3(.92, .86, 1.) * glow * (1. - inside * .9) ;
  /* glare around the rim scatters over the sky */
  add += vec3(.45, .28, 1.) * .15 * uCore * exp(-max(rr - 1., 0.) * 3.6) * (1. - inside) * sd(.01, .09, b);

  col = col * (1. - inside) + add;
  return col;
}

/* passage through: light filaments and particles streaming outward from a vanishing point, curved by a slow twist */
vec3 tunnel(vec2 uv){
  float r = length(uv) + 1e-4, a = atan(uv.y, uv.x);
  float depth = 1. / (r + .1), s = depth + uTun;
  float a2 = a + depth * .5 + uTun * .13;
  vec2 cs = vec2(cos(a2), sin(a2));
  float fil = 0.;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float n = vn(cs * (7. + fk * 6.) + vec2(s * (.42 + fk * .25), fk * 9.1));
    fil += pow(n, 7. - fk) * (1. - fk * .22);
  }
  float bands = pow(.5 + .5 * sin(s * 2.6 + sin(a2 * 3.)), 10.);
  vec3 c = mix(vec3(.38, .2, .95), vec3(.92, .86, 1.), clamp(fil, 0., 1.)) * (fil * 1.35 + bands * .55);
  /* particles rushing in depth */
  vec2 cell = vec2(floor(a2 * 6.3662 * 5.), floor(s * 1.8));
  vec2 lf = vec2(fract(a2 * 6.3662 * 5.), fract(s * 1.8)) - .5;
  float h = hash(cell);
  float dot_ = step(.8, h) * sd(.2 + .12 * r, 0., length(lf * vec2(1., 2.4) - (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .5));
  c += tint(h) * dot_ * 1.2;
  c *= sd(.0, .3, r) * (.55 + r * 1.6);
  /* the distant end of the passage */
  c += vec3(.94, .9, 1.) * sd(uExit + .03, uExit * .35, r) * step(.001, uExit);
  return c * uTunGain + vec3(.94, .9, 1.) * sd(uExit * .9, uExit * .2, r) * step(.001, uExit) * (1. - uTunGain) ;
}

/* what the statements resolve out of: nearly black, slow dust, a few stars, and one thin path of light */
vec3 afterglow(vec2 uv){
  vec3 c = vec3(.016, .011, .034);
  float n = fbm(uv * 1.5 + vec2(uTime * .004, 3.));
  c += vec3(.26, .1, .5) * pow(n, 2.8) * .5;
  for (int k = 0; k < 2; k++) {
    float sc = k == 0 ? 38. : 17.;
    vec2 g = uv * sc + 5. + float(k) * 31.; vec2 gi = floor(g), gf = fract(g) - .5;
    vec2 jo = (vec2(hash(gi + 2.), hash(gi + 9.)) - .5) * .8;
    c += step(k == 0 ? .86 : .93, hash(gi)) * sd(k == 0 ? .16 : .24, 0., length(gf - jo)) * tint(hash(gi + 4.)) * (k == 0 ? .5 : .8) * (.7 + .3 * sin(uTime * .8 + hash(gi) * 30.));
  }
  float path = uv.y - (.16 * sin(uv.x * 2.1 + uQ * 5.) - .09 + uQ * .08);
  c += vec3(.55, .42, 1.) * exp(-path * path * 900.) * .35 * sd(-.9, -.2, uv.x) * sd(.9, .2, uv.x);
  c += vec3(.4, .22, .9) * exp(-length(uv - vec2(0., .02)) * 2.6) * .1;
  return c;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 col = space(uv);
  if (uTunnel > .002) col = mix(col, tunnel(uv), uTunnel);
  if (uAfter > .002) col = mix(col, afterglow(uv), uAfter);
  col += vec3(.78, .68, 1.) * uHaze * (.2 + .8 * sd(1.2, 0., length(uv)));
  float vig = sd(1.25, .35, length(uv * vec2(.9, 1.)));
  col *= mix(.62, 1., vig);
  col = 1. - exp(-col * 1.25);                                           // soft shoulder, keeps highlights from clipping
  col = pow(col, vec3(.92));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .018;      // grain, so the dark gradients do not band
  col = mix(vec3(.047, .039, .075), col, sd(0., .4, uReveal));            // opens from exactly the hero's ink, so the hand-over has no seam
  gl_FragColor = vec4(col * (1. - uFade), 1.);
}`;
const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

/* ---- the camera: every value the shader reads, with the scroll-time at which it changes ---------------------------
   Times are fractions of the JOURNEY (0..1). The journey occupies the first part of the section's scroll; the
   statements occupy the rest (see JOURNEY below). */
const START = { uTravel: 0, uB: 0, uCollapse: 0, uDisk: 0, uRing: 0, uCore: 0, uRoll: -0.14, uStreak: 0, uReveal: 0.3, uTunnel: 0, uTun: 0, uExit: 0, uTunGain: 1, uAfter: 0, uHaze: 0, uQ: 0, camX: 0, camY: 0, uFade: 0 };
const KEYS = {
  uReveal:  [[0, 0.3], [0.06, 1]],                                              // 1 wide star field fades up out of the dark
  uTravel:  [[0, 0], [0.15, 0.5], [0.30, 2.1], [0.6, 5.4], [0.8, 9.5], [0.88, 11.5]],   // 2 forward flight, accelerating
  uCore:    [[0.26, 0], [0.34, 0.8], [0.45, 1], [0.7, 0.8], [0.8, 0.5]],      // 3 the collapsed star appears: one compact point
  uB:       [[0.26, 0], [0.33, 0.012], [0.45, 0.034], [0.60, 0.09], [0.72, 0.26], [0.80, 0.62], [0.86, 1.5], [0.9, 3.2]], // 4-5 it grows, then the view enters it
  uCollapse:[[0.36, 0], [0.5, 1], [0.7, 1], [0.8, 0.5]],                      // matter gathers and curves inward
  uDisk:    [[0.42, 0], [0.58, 1], [0.8, 1], [0.86, 0.6], [0.9, 0]],
  uRing:    [[0.44, 0], [0.58, 1], [0.8, 1], [0.88, 0]],
  uRoll:    [[0, -0.14], [0.6, -0.3], [0.9, -0.9]],                           // the camera banks slowly as it falls in
  uStreak:  [[0.5, 0], [0.75, 0.25], [0.86, 1]],
  uTunnel:  [[0.80, 0], [0.88, 1], [0.97, 1], [1, 0]],                        // 6 inside: filaments, curved paths, rushing particles
  uTun:     [[0.8, 0], [1, 14]],
  uTunGain: [[0.80, 1], [0.9, 1], [0.935, 0.05], [0.96, 0.05], [0.985, 1]],   // a short moment of near-darkness
  uExit:    [[0.935, 0], [0.945, 0.02], [0.99, 2.4]],                         // a point of light at the far end opens into the new world
  uAfter:   [[0.96, 0], [1, 1]],
  uHaze:    [[0.955, 0], [0.99, 0.8], [1, 0.5], [1.18, 0]],
  camY:     [[0.3, 0.0], [0.55, 0.012], [0.8, 0]]
};
const JOURNEY = [0, 0.4];                                                    // fraction of the section's scroll
const STAGES = [[0, 'Wide field'], [0.14, 'Forward'], [0.3, 'A collapsed star'], [0.45, 'Matter gathers'], [0.6, 'Approach'], [0.76, 'Lensing'], [0.86, 'Threshold'], [0.9, 'Inside'], [0.97, 'Emergence']];
const ease = { in: 'power2.in', out: 'power2.out', io: 'power2.inOut' };

export function initCosmos() {
  const { gsap, ScrollTrigger } = window;
  const sec = $('#cosmos'); if (!sec) return null;
  const root = document.documentElement;
  const stick = $('#cosmos-stick'), canvas = $('#cosmos-canvas'), qs = $$('.q', sec);
  const stageEl = $('#cosmos-stage'), hint = $('#cosmos-hint'), tag = $('#cosmos-tag');
  const S = { ...START };

  /* ---- statements: split into masked words so each can move on its own ---- */
  const words = qs.map((q) => ({ q, w: splitWords($('.q__t', q)) }));
  const slats = $$('#cosmos-slats li', sec);

  /* ---- WebGL: created lazily, torn down on context loss, never required to read the page ---- */
  let gl = null, prog = null, U = null, W = 0, H = 0, quality = env.lowPower ? 0.6 : 0.85, raf = 0, running = false, failed = false, dead = false;
  const staticOnly = env.reduced;
  const markStatic = (why) => {
    failed = true; stopLoop();
    root.classList.add('cosmos-nogl');
    if (why) console.info('Cosmos is showing its static composition (' + why + ')');
  };
  function compile() {
    const stars = env.lowPower ? 3 : 5, oct = env.lowPower ? 3 : 4;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS(stars, oct))); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; ['uRes', 'uCam', 'uTime', 'uTravel', 'uB', 'uCollapse', 'uDisk', 'uRing', 'uCore', 'uRoll', 'uStreak', 'uReveal', 'uTunnel', 'uTun', 'uExit', 'uTunGain', 'uAfter', 'uHaze', 'uQ', 'uFade'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  }
  function initGL() {
    if (gl || failed || dead) return !!gl;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      if (!gl) throw new Error('WebGL is not available');
      compile();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; markStatic('context lost'); });
      root.classList.add('cosmos-gl');
      size();
      return true;
    } catch (err) { gl = null; markStatic(err.message); return false; }
  }
  function size() {
    if (!gl) return;
    const dpr = Math.min(devicePixelRatio || 1, env.lowPower ? 1.25 : 1.5), w = stick.clientWidth, h = root.classList.contains('cosmos-flow') ? Math.min(stick.clientHeight, innerHeight) : stick.clientHeight;   // the flow layout is a tall column: the still frame is one screen
    if (!w || !h) return;
    W = Math.max(2, Math.round(w * dpr * quality)); H = Math.max(2, Math.round(h * dpr * quality));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    draw();                                                                   // never leave a stretched or blank frame after a resize
  }
  let t0 = performance.now(), last = performance.now();
  function draw() {
    if (!gl || failed) return;
    gl.uniform2f(U.uRes, W, H); gl.uniform2f(U.uCam, S.camX, S.camY);
    gl.uniform1f(U.uTime, (performance.now() - t0) / 1000);
    ['uTravel', 'uB', 'uCollapse', 'uDisk', 'uRing', 'uCore', 'uRoll', 'uStreak', 'uReveal', 'uTunnel', 'uTun', 'uExit', 'uTunGain', 'uAfter', 'uHaze', 'uQ', 'uFade'].forEach((n) => gl.uniform1f(U[n], S[n]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const watch = fpsWatch((ms) => { if (ms > 26 && quality > 0.46) { quality = Math.max(0.46, quality - 0.12); size(); } }, 60);
  function frame(now) { if (!running) return; raf = requestAnimationFrame(frame); last = now; draw(); watch(); }
  function startLoop() { if (running || failed || !gl || staticOnly || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stopLoop() { running = false; cancelAnimationFrame(raf); }

  /* ---- the single timeline ---- */
  let tl = null, st = null;
  const apply = () => { /* nothing to do per tick: the render loop reads S directly */ };
  function buildTimeline() {
    const J = (j) => JOURNEY[0] + j * (JOURNEY[1] - JOURNEY[0]);
    tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    tl.set(S, { ...START }, 0);
    Object.entries(KEYS).forEach(([prop, pts]) => {
      const key = prop;
      for (let i = 0; i < pts.length - 1; i++) {
        const [t1, v1] = pts[i], [t2, v2] = pts[i + 1];
        tl.fromTo(S, { [key]: v1 }, { [key]: v2, duration: J(t2) - J(t1), ease: pts.ease || 'none', immediateRender: false }, J(t1));
      }
    });
    /* statement index drives the light path across the after-glow */
    tl.fromTo(S, { uQ: 0 }, { uQ: 1, duration: 1 - JOURNEY[1], immediateRender: false }, JOURNEY[1]);
    /* the journey chrome: label and hint follow the camera, then clear */
    tl.fromTo(hint, { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.015).to(hint, { opacity: 0, duration: 0.03 }, J(0.22));
    tl.fromTo(tag, { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.01).to(tag, { opacity: 0, duration: 0.03 }, JOURNEY[1] + 0.02);

    /* ---- the four statements, each with its own typographic movement ---- */
    const T0 = JOURNEY[1] + 0.005, span = 0.1;
    qs.forEach((q, i) => {
      const { w } = words[i], at = T0 + i * span, inD = span * 0.3, outAt = at + span * 0.8;
      const idx = $('.q__idx', q), note = $('.q__note', q), rule = $('.q__idx i', q), facts = $('.q__facts', q);
      gsap.set(q, { autoAlpha: 0 });
      tl.set(q, { autoAlpha: 1 }, at - 0.002);
      tl.fromTo(idx, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: inD * 0.8, ease: 'power2.out', immediateRender: false }, at);
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: inD * 1.4, ease: 'power3.out', immediateRender: false }, at);
      if (i === 0) {                                                          // lines rise through a mask, as light resolves out of the glow
        tl.fromTo(w, { yPercent: 118 }, { yPercent: 0, duration: inD * 1.2, stagger: inD * 0.1, ease: 'expo.out', immediateRender: false }, at + 0.004);
      } else if (i === 1) {                                                   // a horizontal reveal: the sentence is drawn across the frame
        tl.fromTo(q.querySelector('.q__t'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: inD * 1.6, ease: 'power3.inOut', immediateRender: false }, at + 0.004);
        tl.fromTo(w, { yPercent: 0, xPercent: -22, opacity: 0 }, { xPercent: 0, opacity: 1, duration: inD * 1.3, stagger: inD * 0.08, ease: 'power3.out', immediateRender: false }, at + 0.004);
      } else if (i === 2) {                                                   // type passing through a spatial plane
        tl.fromTo(w, { yPercent: 40, rotationX: -88, z: -260, opacity: 0, transformPerspective: 900, transformOrigin: '50% 100%' }, { yPercent: 0, rotationX: 0, z: 0, opacity: 1, duration: inD * 1.4, stagger: inD * 0.1, ease: 'expo.out', immediateRender: false }, at + 0.004);
      } else {                                                                // the culmination: words condense out of scattered dust
        tl.fromTo(w, { opacity: 0, scale: 1.7, yPercent: () => gsap.utils.random(-70, 70), xPercent: () => gsap.utils.random(-40, 40), rotation: () => gsap.utils.random(-6, 6) },
          { opacity: 1, scale: 1, yPercent: 0, xPercent: 0, rotation: 0, duration: inD * 1.7, stagger: { each: inD * 0.045, from: 'random' }, ease: 'expo.out', immediateRender: false }, at + 0.004);
      }
      if (note) tl.fromTo(note, { opacity: 0, y: 18 }, { opacity: 0.75, y: 0, duration: inD, ease: 'power2.out', immediateRender: false }, at + inD * 0.9);
      if (facts) tl.fromTo(facts, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: inD, ease: 'power2.out', immediateRender: false }, at + inD * 1.5);
      /* the emphasised words warm to lavender once the line has settled */
      $$('em', q).forEach((e) => { tl.fromTo(e, { '--glow': 0 }, { '--glow': 1, duration: inD * 1.2, ease: 'power2.inOut', immediateRender: false }, at + inD * 1.3); });
      /* exits: not the last, which hands over to the exhibition */
      if (i < 3) {
        const outs = [
          { yPercent: -118, opacity: 0, stagger: inD * 0.06, ease: 'power3.in' },
          { xPercent: 18, opacity: 0, stagger: inD * 0.05, ease: 'power3.in' },
          { z: 220, opacity: 0, scale: 1.25, stagger: inD * 0.05, ease: 'power3.in' }
        ][i];
        tl.to(w, { ...outs, duration: inD * 0.9, immediateRender: false }, outAt);
        tl.to([idx, note, rule].filter(Boolean), { opacity: 0, duration: inD * 0.8 }, outAt);
        tl.set(q, { autoAlpha: 0 }, outAt + inD * 1.05);
      }
    });

    /* ---- hand-off: the last statement breaks into fine lines, which become six project slats ---- */
    const q4 = qs[3], hAt = T0 + 3 * span + span * 1.8;
    tl.to(words[3].w, { opacity: 0, yPercent: -30, stagger: 0.0015, duration: 0.03, ease: 'power2.in', immediateRender: false }, hAt);
    tl.to([$('.q__idx', q4), $('.q__facts', q4)], { opacity: 0, duration: 0.025, ease: 'power2.in' }, hAt);
    tl.fromTo(slats, { scaleY: 0.004, opacity: 1 }, { scaleY: 1, duration: 0.05, stagger: 0.004, ease: 'expo.out', immediateRender: false }, hAt + 0.01);
    tl.fromTo($$('#cosmos-slats img'), { yPercent: 14, scale: 1.25 }, { yPercent: 0, scale: 1, duration: 0.07, stagger: 0.004, ease: 'power2.out', immediateRender: false }, hAt + 0.01);
    tl.fromTo($$('#cosmos-slats span'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.03, stagger: 0.003, immediateRender: false }, hAt + 0.045);
    tl.fromTo('#cosmos-slats', { gap: '1.4vw' }, { gap: '0.25vw', duration: 0.05, ease: 'power2.inOut', immediateRender: false }, hAt + 0.05);
    tl.fromTo(slats, { height: '62%' }, { height: '100%', duration: 0.055, stagger: 0.003, ease: 'power3.inOut', immediateRender: false }, hAt + 0.045);
    tl.set({}, {}, 1);                                                                         // anchor: the timeline is exactly 1 long
    /* the visible stage label tracks the camera */
    let lastLab = '';
    const label = (p) => {
      const j = clamp((p - JOURNEY[0]) / (JOURNEY[1] - JOURNEY[0]), 0, 1);
      let l = STAGES[0][1]; for (const [t, n] of STAGES) if (j >= t) l = n;
      if (p >= JOURNEY[1]) l = 'Approach';
      if (l !== lastLab) { lastLab = l; stageEl.textContent = l; }
    };
    tl.eventCallback('onUpdate', () => { label(tl.progress()); if (root.classList.contains('cosmos-nogl')) stick.style.setProperty('--p', tl.progress().toFixed(3)); });

    /* the timeline is driven by the scroll position of this section and by nothing else */
    st = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6, animation: tl, invalidateOnRefresh: true });
  }

  /* ---- static: reduced motion or no WebGL. The page must read well with no animation ---- */
  function buildStatic() {
    root.classList.add('cosmos-flow');
    if (gl) {
      Object.assign(S, { uReveal: 1, uTravel: 3.2, uB: 0.2, uCollapse: 0.9, uDisk: 1, uRing: 1, uCore: 0.9, uRoll: -0.3, camY: 0.0 });
      stageEl.textContent = 'A collapsed star';
      size(); draw();                                                         // one beautiful still frame; the loop never starts
    }
  }

  /* ---- lifecycle ---- */
  const resizeObs = new ResizeObserver(() => size());
  resizeObs.observe(stick);
  const onVis = () => (document.hidden ? stopLoop() : (inView && startLoop()));
  document.addEventListener('visibilitychange', onVis);
  let inView = false;
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? startLoop() : stopLoop(); }, { rootMargin: '10% 0px' });
  /* compile the shader slightly early, when the hero is nearly done, so the first frame is not a hitch */
  const pre = new IntersectionObserver(([e]) => { if (e.isIntersecting) { pre.disconnect(); initGL(); size(); draw(); if (staticOnly) buildStatic(); } }, { rootMargin: '160% 0px' });

  if (staticOnly) { root.classList.add('cosmos-flow'); }
  else buildTimeline();
  io.observe(sec); pre.observe(sec);
  if (!staticOnly && !gl) { /* GL arrives lazily via the observer above; text and layout already work without it */ }

  const dispose = () => {
    dead = true; stopLoop(); io.disconnect(); pre.disconnect(); resizeObs.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    if (st) st.kill(); if (tl) tl.kill();
    if (gl) { try { gl.deleteProgram(prog); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch { /* already gone */ } gl = null; }
  };
  addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });   // kept alive for the back button
  return { dispose, S, draw, get gl() { return !!gl; } };
}
