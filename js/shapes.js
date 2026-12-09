import { mulberry } from './util.js';

/* The VP monogram: a V whose right arm becomes the stem of the P. */
export function drawMonogram(ctx, w, h, thick) {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = thick;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  const u = w / 44, ox = 0, oy = (h - 40 * u) / 2;
  const X = (x) => ox + x * u, Y = (y) => oy + y * u;
  ctx.beginPath();
  ctx.moveTo(X(3), Y(5)); ctx.lineTo(X(15), Y(35)); ctx.lineTo(X(27), Y(5));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(X(27), Y(35)); ctx.lineTo(X(27), Y(5)); ctx.lineTo(X(34), Y(5));
  ctx.arc(X(34), Y(13), 8 * u, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(X(27), Y(21));
  ctx.stroke();
}

/* Sample n points inside the monogram. Output is normalised: x,y in [-1,1] by height. */
export function monogramPoints(n, seed = 7) {
  const W = 440, H = 400;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  drawMonogram(ctx, W, H, 50);
  const d = ctx.getImageData(0, 0, W, H).data;
  const px = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) px.push(x, y);
  const rnd = mulberry(seed);
  const out = new Float32Array(n * 3);
  const count = px.length / 2;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(rnd() * count) * 2;
    const x = px[k] + (rnd() - 0.5) * 2, y = px[k + 1] + (rnd() - 0.5) * 2;
    out[i * 3] = (x - W / 2) / (H / 2);
    out[i * 3 + 1] = -(y - H / 2) / (H / 2);
    out[i * 3 + 2] = (rnd() - 0.5) * 0.18;
  }
  return out;
}
