// Molduras da Bola de Ouro em uma leva só: os níveis ★2 a ★5 em uma imagem com quatro escudos lado a lado.
//
// Gerar o template (uma vez):   node scripts/cortar-molduras-4.mjs --gerar-template
// Cortar a imagem gerada:       node scripts/cortar-molduras-4.mjs <imagem.png> [pasta-de-saida]
//
// A imagem é redimensionada para 4448 x 1585 (quatro fatias de 992 x 1585 com 160 px vazios entre elas, na ordem ★2, ★3, ★4, ★5)
// e cortada em quatro PNGs. Se a proporção da imagem gerada for diferente do template, o aviso aparece,
// porque a imagem vai ser esticada. Cada recorte ainda precisa passar pela validação manual.

import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import sharp from 'sharp';

const SLOT_W = 992;
const SLOT_H = 1585;
const LEVELS = [2, 3, 4, 5];
const GAP = 160; // espaço vazio entre um escudo e o próximo, em pixels
const SHEET_W = SLOT_W * LEVELS.length + GAP * (LEVELS.length - 1);
const slotLeft = index => index * (SLOT_W + GAP);
const TEMPLATE_SHIELD = 'docs/design/molduras/template-escudo-kane.png';
const TEMPLATE_SHEET = 'docs/design/molduras/template-4-escudos.png';
const DEFAULT_OUT = 'docs/design/molduras/saida';

async function gerarTemplate() {
  const shield = await sharp(resolve(TEMPLATE_SHIELD)).ensureAlpha().png().toBuffer();
  const layers = LEVELS.map((_, index) => ({ input: shield, left: slotLeft(index), top: 0 }));
  await sharp({ create: { width: SHEET_W, height: SLOT_H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png()
    .toFile(resolve(TEMPLATE_SHEET));
  console.log(`template salvo em ${TEMPLATE_SHEET} (${SHEET_W} x ${SLOT_H})`);
}

async function cortar(input, outArg) {
  const outDir = resolve(outArg ?? DEFAULT_OUT);
  await mkdir(outDir, { recursive: true });

  const original = sharp(resolve(input));
  const meta = await original.metadata();
  const expectedRatio = SHEET_W / SLOT_H;
  const ratio = meta.width / meta.height;
  if (Math.abs(ratio - expectedRatio) / expectedRatio > 0.02) {
    console.warn(`aviso: proporção ${meta.width} x ${meta.height} difere do template (${SHEET_W} x ${SLOT_H}); a imagem será esticada.`);
  }

  const sheet = await original.ensureAlpha().resize(SHEET_W, SLOT_H, { fit: 'fill' }).png().toBuffer();
  for (const [index, level] of LEVELS.entries()) {
    const file = join(outDir, `album-level-${level}.png`);
    await sharp(sheet)
      .extract({ left: slotLeft(index), top: 0, width: SLOT_W, height: SLOT_H })
      .png()
      .toFile(file);
    console.log(`★${level} -> ${file}`);
  }
}

const [first, second] = process.argv.slice(2);
if (!first) {
  console.error('uso: node scripts/cortar-molduras-4.mjs --gerar-template | <imagem.png> [pasta-de-saida]');
  process.exit(1);
}
if (first === '--gerar-template') await gerarTemplate();
else await cortar(first, second);
