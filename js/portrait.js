import { mulberry } from './util.js';

/* Point-cloud targets for the signature introduction.
   - portraitTargets(): turns the real photograph (alpha cut-out) into n weighted samples carrying colour + a little depth.
   - nameTargets():     samples the glyphs of the name, set in the site's display face. */

function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('portrait not found: ' + src));
    im.src = src;
  });
}

/* Face region of the supplied photograph, as fractions of the full frame (x, y, radius).
   The sampler gives this region extra density so eyes, brows, nose and lips keep their detail. */
const FOCUS = { x: 0.5, y: 0.21, r: 0.13 };

const tick = () => new Promise((r) => setTimeout(r)); // lets the browser paint / handle input between heavy steps

export async function portraitTargets(src, n, seed = 5, S = 512) {
  const im = await loadImage(src);
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0, S, S);
  const d = ctx.getImageData(0, 0, S, S).data;

  /* silhouette bounds from the alpha channel */
  let x0 = S, x1 = 0, y0 = S, y1 = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) throw new Error('portrait has no visible subject');
  const bh = y1 - y0 + 1, cy = (y0 + y1) / 2;

  await tick();
  const lum = new Float32Array(S * S), w = new Float64Array(S * S);
  const solid = (x, y) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3] > 128;
  const fx = FOCUS.x * S, fy = FOCUS.y * S, fr = FOCUS.r * S;
  const cx = fx; // centre the face (not the shoulders) on the stage
  let total = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, a = d[i * 4 + 3] / 255;
    if (a < 0.5) continue;
    const L = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    lum[i] = L;
    const g = Math.exp(-((x - fx) ** 2 + (y - fy) ** 2) / (2 * fr * fr)); // face density bump
    const edge = !(solid(x - 3, y) && solid(x + 3, y) && solid(x, y - 3) && solid(x, y + 3)); // outline of the silhouette
    w[i] = (0.2 + Math.pow(L, 0.62) * 1.25) * (1 + g * 1.7) * (edge ? 2.6 : 1);
    total += w[i];
  }
  const cum = new Float64Array(S * S);
  let acc = 0;
  for (let i = 0; i < S * S; i++) { acc += w[i]; cum[i] = acc; }

  await tick();
  const rnd = mulberry(seed);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const pick = (t) => { let lo = 0, hi = S * S - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; } return lo; };
  for (let k = 0; k < n; k++) {
    const i = pick(rnd() * total), px = (i % S) + rnd(), py = ((i / S) | 0) + rnd();
    const nx = (px - cx) / (bh / 2), ny = -(py - cy) / (bh / 2);
    const L = lum[i];
    /* depth from luminance plus a soft dome over the face; deliberately shallow so the likeness never warps */
    const dx = (px - fx) / S, dy = (py - fy) / S;
    const dome = Math.exp(-(dx * dx + dy * dy) / 0.045);
    pos[k * 3] = nx; pos[k * 3 + 1] = ny;
    pos[k * 3 + 2] = (Math.pow(L, 0.7) - 0.3) * 0.16 + dome * 0.16 + (rnd() - 0.5) * 0.012;
    /* colour from the photograph, lifted so a dark portrait still reads on the dark stage; the outline glows lavender */
    let r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const lift = 1.3, gam = 0.78;
    r = Math.min(1, Math.pow(r, gam) * lift); g = Math.min(1, Math.pow(g, gam) * lift); b = Math.min(1, Math.pow(b, gam) * lift);
    const floor = 0.16 + 0.1 * rnd();
    col[k * 3] = Math.max(r, floor * 0.8); col[k * 3 + 1] = Math.max(g, floor * 0.62); col[k * 3 + 2] = Math.max(b, floor);
  }
  return { pos, col, aspect: (2 * Math.max(fx - x0, x1 - fx)) / bh };
}

/* The name, as particle targets. Normalised so the widest extent is [-1,1] on x; y keeps the aspect.
   stacked = two lines (VISHAL / V P) for portrait phones. */
export async function nameTargets(n, stacked, seed = 9) {
  const fam = '"Bricolage Grotesque", system-ui, sans-serif';
  try { await document.fonts.load(`800 200px ${fam}`); } catch { /* falls back to the system face */ }
  const lines = stacked ? ['VISHAL', 'V P'] : ['VISHAL V P'];
  const fs = 150, W = stacked ? 650 : 1500, H = stacked ? 380 : 210;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${fs}px ${fam}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-3px';
  const lh = fs * 0.86;
  lines.forEach((t, i) => ctx.fillText(t, W / 2, H / 2 + fs * 0.34 + (i - (lines.length - 1) / 2) * lh));
  const d = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  const px = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 128) { px.push(x, y); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const rnd = mulberry(seed), out = new Float32Array(n * 3), cnt = px.length / 2;
  const hw = (x1 - x0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(rnd() * cnt) * 2;
    const x = px[k] + (rnd() - 0.5), y = px[k + 1] + (rnd() - 0.5);
    out[i * 3] = (x - cx) / hw; out[i * 3 + 1] = -(y - cy) / hw; out[i * 3 + 2] = (rnd() - 0.5) * 0.04;
  }
  return { pos: out, aspect: hw / ((y1 - y0) / 2) };
}
