import { env } from './util.js';

/* PRISM WARP: a short, localised refraction used for image-to-image transitions.
   A band of "glass" sweeps across the picture; inside it the image bends and its red/green/blue channels
   separate slightly, then everything resolves to a perfectly sharp frame (the effect is multiplied by
   sin(pi * progress), so it is exactly zero at both ends).
   One raw WebGL context is created lazily and reused for every call. Because that context, its canvas and its two
   textures are shared, calls are SERIALISED: each one waits for the previous to finish, and sets every uniform and
   texture only when it actually starts. A call for a host that has left the page, or that was cancelled while queued,
   resolves false without touching GL state. Nothing here ever touches text or the navbar. */

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision mediump float;
varying vec2 v;
uniform sampler2D uA, uB;
uniform float uP, uI, uTilt;
uniform vec4 uMapA, uMapB;   // per-texture cover mapping: scale.xy, offset.xy
vec2 cover(vec2 uv, vec4 m) { return uv * m.xy + m.zw; }
void main() {
  float env = sin(3.14159265 * uP);                      // 0 at start and end: always resolves crisp
  float band = uP * 1.5 - 0.25 + (v.y - 0.5) * uTilt;    // an angled sweep, left to right
  float d = v.x - band;
  float w = exp(-d * d * 22.0) * env * uI;               // lens strength around the band
  float bend = d * w * 0.16;                             // refraction: pixels slide toward/away from the band
  float reveal = smoothstep(-0.04, 0.04, band - v.x);    // behind the band the new image shows
  vec3 c;
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1.0;                            // -1, 0, +1 : red, green, blue
    vec2 uv = vec2(v.x + bend * (1.0 + k * 0.55), v.y + k * w * 0.006);
    vec3 a = texture2D(uA, cover(uv, uMapA)).rgb, b = texture2D(uB, cover(uv, uMapB)).rgb;
    vec3 m = mix(a, b, reveal);
    c[i] = i == 0 ? m.r : i == 1 ? m.g : m.b;
  }
  c += w * 0.22 * vec3(0.55, 0.45, 1.0) * (1.0 - abs(d) * 3.0);   // faint spectral edge
  gl_FragColor = vec4(c, 1.0);
}`;

let gl = null, canvas = null, prog = null, loc = null, texA = null, texB = null, failed = false;
let tail = Promise.resolve(), active = null; // the serial queue, and the job currently on the canvas

function init() {
  if (gl || failed) return !!gl;
  try {
    canvas = document.createElement('canvas');
    canvas.className = 'prism-canvas'; canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no webgl');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {}; ['uA', 'uB', 'uP', 'uI', 'uTilt', 'uMapA', 'uMapB'].forEach((n) => (loc[n] = gl.getUniformLocation(prog, n)));
    const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    texA = mk(); texB = mk();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; failed = true; if (active) active.abort(); });
    return true;
  } catch (err) {
    console.info('Prism Warp unavailable, using the mask transition instead (' + err.message + ')');
    failed = true; gl = null; return false;
  }
}

/* Where the picture really is inside its host, and how it is cropped. The layouts draw the <img> larger than its host
   (a slow parallax drift) and give it an object-position, so a mapping that assumed "cover the host from the top-left"
   would pop at the start and end of the effect. This reads the real box and anchor from the DOM. */
export function imageBox(host, im) {
  const R = host.getBoundingClientRect(), B = im.getBoundingClientRect();
  const pos = (getComputedStyle(im).objectPosition || '0% 0%').split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0));
  return { bx: (B.left - R.left) / R.width, by: (B.top - R.top) / R.height, bw: B.width / R.width, bh: B.height / R.height, px: pos[0] ?? 0, py: pos[1] ?? 0 };
}

/* object-fit: cover of `src` inside a box (bw x bh, as fractions of the host), composed into one affine map from host
   UV (y up) to texture UV. */
function coverMap(src, rw, rh, box) {
  const iw = src.naturalWidth || src.videoWidth || src.width, ih = src.naturalHeight || src.videoHeight || src.height;
  const { bx, by, bw, bh, px, py } = box, ia = iw / ih, ca = (bw * rw) / (bh * rh);
  let sx = 1, sy = 1;
  if (ca > ia) sy = ia / ca; else sx = ca / ia;
  const ox = (1 - sx) * px, oy = (1 - sy) * (1 - py);            // y is flipped in GL, so the vertical anchor is mirrored
  const A = 1 / bw, B0 = -bx / bw, C = 1 / bh, D0 = 1 - (1 - by) / bh;
  return [A * sx, C * sy, B0 * sx + ox, D0 * sy + oy];
}

export const prismAvailable = () => !env.reduced && !failed && (gl || init());

/* Queue a warp. host: positioned element to overlay. from/to: images or canvases. Resolves true when the warp ran,
   false when the caller should use its own fallback (unavailable, cancelled, host gone, broken image). */
export function prismSwap(opts) {
  if (!opts.host || !prismAvailable()) return Promise.resolve(false);
  const job = { opts, cancelled: false, abort: null };
  const run = () => runJob(job);
  const p = tail.then(run, run);
  tail = p.catch(() => {});
  (opts.host._prismJobs || (opts.host._prismJobs = new Set())).add(job);
  p.finally(() => opts.host._prismJobs && opts.host._prismJobs.delete(job)).catch(() => {});
  return p;
}

/* Drop everything queued or running for a host (the host is being rebuilt, or the visitor moved on). */
export function prismCancel(host) {
  if (host && host._prismJobs) host._prismJobs.forEach((j) => { j.cancelled = true; j.abort && j.abort(); });
}

function runJob(job) {
  const { host, from, to, dur = 1.1, intensity = 1, tilt = 0.25, ease = 'power2.inOut' } = job.opts;
  if (job.cancelled || !gl || !host.isConnected) return Promise.resolve(false);
  const ok = (im) => im && (im.naturalWidth || im.width || im.videoWidth);
  if (!ok(from) || !ok(to)) return Promise.resolve(false);
  const { gsap } = window;
  const r = host.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return Promise.resolve(false);
  const lowPower = env.lowPower, scale = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
  const boxOf = (im) => job.opts.box || (im.getBoundingClientRect ? imageBox(host, im) : { bx: 0, by: 0, bw: 1, bh: 1, px: job.opts.px || 0, py: job.opts.py || 0 });
  canvas.width = Math.round(r.width * scale); canvas.height = Math.round(r.height * scale);
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:4';
  try {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, from);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, to);
  } catch (err) { console.info('Prism Warp texture upload failed (' + err.message + ')'); return Promise.resolve(false); }
  gl.uniform1i(loc.uA, 0); gl.uniform1i(loc.uB, 1);
  gl.uniform4fv(loc.uMapA, coverMap(from, r.width, r.height, boxOf(from)));
  gl.uniform4fv(loc.uMapB, coverMap(to, r.width, r.height, boxOf(to)));
  gl.uniform1f(loc.uI, intensity * (lowPower ? 0.7 : 1)); gl.uniform1f(loc.uTilt, tilt);
  const draw = (p) => { gl.uniform1f(loc.uP, p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  draw(0);
  host.appendChild(canvas);
  return new Promise((res) => {
    const s = { p: 0 };
    let settled = false;
    const finish = (played) => {
      if (settled) return; settled = true; active = null; tw.kill();
      if (canvas.parentNode === host) canvas.remove();      // never leave the canvas (or any distortion) behind
      res(played);
    };
    const tw = gsap.to(s, { p: 1, duration: dur, ease, onUpdate: () => { if (!gl || job.cancelled) return finish(false); draw(s.p); }, onComplete: () => finish(true) });
    job.abort = () => finish(false);
    active = job;
  });
}
