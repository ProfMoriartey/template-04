/**
 * Distance from every point of the document to the nearest text, as a small byte grid.
 * The film shader reads it to calm the shimmer next to words, so copy stays readable.
 *
 * Text boxes are painted solid, then an exact Euclidean distance transform
 * (Felzenszwalb & Huttenlocher, two 1D passes) gives the distance, then a light box blur.
 */

/** Grid cell size in CSS pixels */
const CELL = 8;
/** Distance in CSS pixels that maps to 1.0 */
const RANGE = 240;
/** Elements whose boxes count as content */
const SELECTOR = "main :is(h1,h2,h3,h4,p,li,dt,dd,pre,figcaption,blockquote), footer :is(p,li,a,[data-wordmark]), [data-mask]";

export type MaskGrid = { data: Uint8Array; w: number; h: number; docH: number };

function edt1d(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dq = q - v[k];
    d[q] = dq * dq + f[v[k]];
  }
}

export function buildMask(): MaskGrid {
  const docW = document.documentElement.clientWidth;
  const docH = Math.max(document.documentElement.scrollHeight, window.innerHeight);
  const w = Math.max(1, Math.ceil(docW / CELL));
  const h = Math.max(1, Math.ceil(docH / CELL));
  const n = w * h;
  const BIG = 1e20;
  const grid = new Float64Array(n).fill(BIG);
  const sx = window.scrollX;
  const sy = window.scrollY;

  for (const el of document.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (el.closest(".sr-only,[aria-hidden='true']:not([data-wordmark])")) continue;
    for (const r of el.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const x0 = Math.max(0, Math.floor((r.left + sx) / CELL));
      const x1 = Math.min(w - 1, Math.floor((r.right + sx) / CELL));
      const y0 = Math.max(0, Math.floor((r.top + sy) / CELL));
      const y1 = Math.min(h - 1, Math.floor((r.bottom + sy) / CELL));
      for (let y = y0; y <= y1; y++) grid.fill(0, y * w + x0, y * w + x1 + 1);
    }
  }

  const m = Math.max(w, h);
  const f = new Float64Array(m);
  const d = new Float64Array(m);
  const v = new Int32Array(m);
  const z = new Float64Array(m + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, d, v, z, h);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  const out = new Float32Array(n);
  const scale = CELL / RANGE;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, d, v, z, w);
    for (let x = 0; x < w; x++) out[row + x] = Math.min(1, Math.sqrt(d[x]) * scale);
  }

  // Two passes of a 3-tap box blur in each direction soften the cell steps.
  const tmp = new Float32Array(n);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        tmp[i] = (out[i - (x > 0 ? 1 : 0)] + out[i] + out[i + (x < w - 1 ? 1 : 0)]) / 3;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        out[i] = (tmp[i - (y > 0 ? w : 0)] + tmp[i] + tmp[i + (y < h - 1 ? w : 0)]) / 3;
      }
  }

  const data = new Uint8Array(n);
  for (let i = 0; i < n; i++) data[i] = Math.round(out[i] * 255);
  return { data, w, h, docH };
}
