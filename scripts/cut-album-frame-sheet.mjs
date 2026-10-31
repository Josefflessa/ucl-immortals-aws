// Cuts a themed sheet of album level frames (levels 2–5, side by side on a flat black background)
// into transparent WebPs and measures where the card sits in each one, by matching the sheet's
// outline to the standard frames in client/public/cards/album-level-N.webp.
//
//   node scripts/cut-album-frame-sheet.mjs <sheet> <outDir>
//
// Prints the placement table to paste into ALBUM_LEVEL_FRAME_VARIANTS (AlbumLevelFrame.tsx).
// Alignment: same span between the side lines (rows at 65–75% of the height) and the same bottom
// curve (columns at 30% and 70%); the scale is uniform, so a taller crest just reaches higher.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [sheetPath, outDir] = process.argv.slice(2);
if (!sheetPath || !outDir) {
  console.error('uso: node scripts/cut-album-frame-sheet.mjs <folha> <pasta de saída>');
  process.exit(1);
}

// The standard placements (keep in sync with ALBUM_LEVEL_FRAME_PLACEMENT).
const STANDARD = {
  2: { left: 0.0208, top: 0.0177, width: 1.0415, height: 1.0453 },
  3: { left: 0.0243, top: 0.0904, width: 1.0456, height: 1.1526 },
  4: { left: 0.0816, top: 0.0905, width: 1.1571, height: 1.1549 },
  5: { left: 0.079, top: 0.1185, width: 1.155, height: 1.1847 },
};

async function raw(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, W: info.width, H: info.height };
}

/** Side lines and bottom curve of a frame image, given which pixels are lit. */
function features({ W, H }, lit) {
  const xs = [];
  for (let y = Math.round(H * .65); y <= Math.round(H * .75); y++) {
    let l = -1, r = -1;
    for (let x = 0; x < W; x++) if (lit(x, y)) { if (l < 0) l = x; r = x; }
    if (l >= 0) xs.push([l, r]);
  }
  xs.sort((a, b) => a[0] - b[0]);
  const L = xs[xs.length >> 1][0];
  xs.sort((a, b) => a[1] - b[1]);
  const R = xs[xs.length >> 1][1];
  const bottom = f => { const x = Math.round(L + (R - L) * f); for (let y = H - 1; y >= 0; y--) if (lit(x, y)) return y; return H; };
  return { L, R, B: (bottom(.3) + bottom(.7)) / 2 };
}

const sheet = await raw(sheetPath);
const sheetLit = (x, y) => { const i = (y * sheet.W + x) * 4; return Math.max(sheet.data[i], sheet.data[i + 1], sheet.data[i + 2]) > 40; };

// The four frames: runs of lit columns, merged across small gaps.
const runs = [];
let start = -1;
for (let x = 0; x <= sheet.W; x++) {
  let any = false;
  if (x < sheet.W) for (let y = 0; y < sheet.H && !any; y++) any = sheetLit(x, y);
  if (any && start < 0) start = x;
  if (!any && start >= 0) {
    const last = runs[runs.length - 1];
    if (last && start - last[1] < 30) last[1] = x - 1; else runs.push([start, x - 1]);
    start = -1;
  }
}
if (runs.length !== 4) throw new Error(`esperava 4 molduras na folha, achei ${runs.length}`);

mkdirSync(outDir, { recursive: true });
const table = {};
for (const [index, [x0, x1]] of runs.entries()) {
  const level = index + 2;
  let y0 = sheet.H, y1 = 0;
  for (let y = 0; y < sheet.H; y++) for (let x = x0; x <= x1; x++) if (sheetLit(x, y)) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const pad = 3;
  const left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad);
  const width = Math.min(sheet.W, x1 + pad + 1) - left, height = Math.min(sheet.H, y1 + pad + 1) - top;

  // Key out the black: brightness becomes opacity, and the colour is un-premultiplied.
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = ((top + y) * sheet.W + left + x) * 4, o = (y * width + x) * 4;
    const r = sheet.data[i], g = sheet.data[i + 1], b = sheet.data[i + 2];
    const alpha = Math.min(1, Math.max(0, (Math.max(r, g, b) - 14) / 70));
    out[o] = alpha ? Math.min(255, r / alpha) : 0;
    out[o + 1] = alpha ? Math.min(255, g / alpha) : 0;
    out[o + 2] = alpha ? Math.min(255, b / alpha) : 0;
    out[o + 3] = Math.round(alpha * 255);
  }
  const cut = { data: out, W: width, H: height };
  const cutLit = (x, y) => out[(y * width + x) * 4 + 3] > 100;

  const std = await raw(`client/public/cards/album-level-${level}.webp`);
  const stdLit = (x, y) => std.data[(y * std.W + x) * 4 + 3] > 100;
  const a = features(std, stdLit), n = features(cut, cutLit);
  const p = STANDARD[level];
  const span = a.R - a.L;
  const card = { l: p.left / p.width * std.W, t: p.top / p.height * std.H, w: std.W / p.width, h: std.H / p.height };
  const k = (n.R - n.L) / span;
  const nc = { l: n.L + (card.l - a.L) * k, t: n.B + (card.t - a.B) * k, w: card.w * k, h: card.h * k };
  table[level] = {
    left: +(nc.l / nc.w).toFixed(4), top: +(nc.t / nc.h).toFixed(4),
    width: +(width / nc.w).toFixed(4), height: +(height / nc.h).toFixed(4),
  };
  await sharp(out, { raw: { width, height, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(join(outDir, `album-level-${level}.webp`));

  // The light that keeps its own colour (e.g. a carved pumpkin glowing orange): warm pixels that are
  // clearly redder than the gold metal, in the crest. Drawn as-is over the card-coloured metal.
  const glow = Buffer.alloc(width * height * 4);
  let glowing = 0;
  // Only the crest at the top: lower down, the darker edges of the gold read as warm too.
  for (let o = 0; o < width * Math.round(height * .2) * 4; o += 4) {
    const r = out[o], g = out[o + 1], b = out[o + 2];
    const warmth = Math.min(1, Math.max(0, (0.74 - g / Math.max(r, 1)) / 0.12)) * Math.min(1, Math.max(0, (r - 150) / 60)) * (b < r * .45 ? 1 : 0);
    if (warmth <= 0) continue;
    glow[o] = r; glow[o + 1] = g; glow[o + 2] = b;
    glow[o + 3] = Math.round(out[o + 3] * warmth);
    glowing++;
  }
  // Fill in the light inside the carving: bright warm pixels close to the orange edges found above
  // (the yellow core is as gold as the metal, so it is only taken where the orange surrounds it).
  const crestRows = Math.round(height * .2), reach = 5;
  const seed = Uint8Array.from({ length: width * crestRows }, (_, i) => glow[i * 4 + 3] > 60 ? 1 : 0);
  for (let y = 0; y < crestRows; y++) for (let x = 0; x < width; x++) {
    const o = (y * width + x) * 4;
    if (glow[o + 3] > 60) continue;
    const r = out[o], g = out[o + 1], b = out[o + 2];
    if (r < 180 || g < 110 || b > r * .55 || out[o + 3] < 120) continue;
    let near = 0;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < crestRows && xx >= 0 && xx < width && seed[yy * width + xx]) near++;
    }
    if (near < 6) continue;
    glow[o] = r; glow[o + 1] = g; glow[o + 2] = b; glow[o + 3] = out[o + 3];
    glowing++;
  }
  if (glowing > 300) await sharp(glow, { raw: { width, height, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(join(outDir, `album-level-${level}-glow.webp`));
  console.error(`nível ${level}: ${width}×${height}, ${glowing} pixels de brilho`);
}
console.log(JSON.stringify(table, null, 2));
