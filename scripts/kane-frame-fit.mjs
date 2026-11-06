// Calcula o encaixe de cada moldura do Kane a partir do buraco transparente (a área onde a arte da carta aparece).
// Resultado: left/top/width/height no mesmo formato de ALBUM_LEVEL_FRAME_PLACEMENT, para o buraco coincidir com a carta.
import sharp from 'sharp';

const levels = [2, 3, 4, 5];
const dir = process.argv[2] ?? 'client/public/cards/kane-gala';
const out = {};
for (const level of levels) {
  const file = `${dir}/album-level-${level}.webp`;
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const seen = new Uint8Array(W * H);
  const stack = [Math.floor(H / 2) * W + Math.floor(W / 2)];
  if (data[stack[0] * 4 + 3] > 20) throw new Error(`${file}: centro opaco`);
  seen[stack[0]] = 1;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  while (stack.length) {
    const p = stack.pop(); const x = p % W, y = (p - x) / W;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const np = ny * W + nx;
      if (seen[np] || data[np * 4 + 3] > 20) continue;
      seen[np] = 1; stack.push(np);
    }
  }
  const l = x0 / W, t = y0 / H, r = (x1 + 1) / W, b = (y1 + 1) / H;
  const width = 1 / (r - l), height = 1 / (b - t);
  out[level] = { left: +(l * width).toFixed(4), top: +(t * height).toFixed(4), width: +width.toFixed(4), height: +height.toFixed(4) };
}
console.log(JSON.stringify(out, null, 2));
