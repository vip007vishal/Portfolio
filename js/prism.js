import { env } from './util.js';

/* PRISM WARP: a short, localised refraction used for image-to-image transitions.
   A band of "glass" sweeps across the picture; inside it the image bends and its red/green/blue channels
   separate slightly, then everything resolves to a perfectly sharp frame (the effect is multiplied by
   sin(pi * progress), so it is exactly zero at both ends).
   One raw WebGL context is created lazily and reused for every call. Nothing here ever touches text or the navbar. */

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
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; failed = true; });
    return true;
  } catch (err) {
    console.info('Prism Warp unavailable, using the mask transition instead (' + err.message + ')');
    failed = true; gl = null; return false;
  }
}

/* object-fit: cover mapping, with an anchor (0..1) matching CSS object-position */
function coverMap(src, cw, ch, px, py) {
  const iw = src.naturalWidth || src.videoWidth || src.width, ih = src.naturalHeight || src.videoHeight || src.height;
  const ia = iw / ih, ca = cw / ch;
  let sx = 1, sy = 1;
  if (ca > ia) sy = ia / ca; else sx = ca / ia;
  // y is flipped in GL, so the vertical anchor is mirrored
  return [sx, sy, (1 - sx) * px, (1 - sy) * (1 - py)];
}

export const prismAvailable = () => !env.reduced && !failed && (gl || init());

/* host: positioned element to overlay. from/to: images or canvases. Resolves true when the warp ran, false when the
   caller should use its own fallback. */
export function prismSwap({ host, from, to, dur = 1.1, intensity = 1, px = 0, py = 0, tilt = 0.25, ease = 'power2.inOut' }) {
  if (!prismAvailable() || !host) return Promise.resolve(false);
  const { gsap } = window;
  const r = host.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return Promise.resolve(false);
  const lowPower = env.lowPower;
  const scale = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
  canvas.width = Math.round(r.width * scale); canvas.height = Math.round(r.height * scale);
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:4';
  try {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, from);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, to);
  } catch (err) { console.info('Prism Warp texture upload failed (' + err.message + ')'); return Promise.resolve(false); }
  gl.uniform1i(loc.uA, 0); gl.uniform1i(loc.uB, 1);
  gl.uniform4fv(loc.uMapA, coverMap(from, r.width, r.height, px, py));
  gl.uniform4fv(loc.uMapB, coverMap(to, r.width, r.height, px, py));
  gl.uniform1f(loc.uI, intensity * (lowPower ? 0.7 : 1)); gl.uniform1f(loc.uTilt, tilt);
  const draw = (p) => { gl.uniform1f(loc.uP, p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  draw(0);
  host.appendChild(canvas);
  return new Promise((res) => {
    const s = { p: 0 };
    gsap.to(s, {
      p: 1, duration: dur, ease,
      onUpdate: () => draw(s.p),
      onComplete: () => { canvas.remove(); res(true); }
    });
  });
}
