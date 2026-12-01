// Foto de perfil feita com a Única: o render da carta traz espaço transparente em cima (a carta compensa
// com photoY/photoW), então cortar "do topo da imagem" deixa o jogador baixo no círculo. Medimos onde o
// jogador começa e enquadramos a partir dali.
import type { CSSProperties } from 'react';

export interface SubjectBounds {
  /** Fractions of the render: first opaque row, and the opaque columns. */
  top: number;
  left: number;
  right: number;
  /** width / height of the render */
  aspect: number;
}

const SAMPLE_WIDTH = 48;
const HEADROOM = 0.03;
const MAX_ZOOM = 1.4;
const MIN_EMPTY_TOP = 0.08;
export const DEFAULT_CROP: CSSProperties = { objectPosition: 'center top', scale: '0.96' };
const resolved = new Map<string, SubjectBounds | null>();
const pending = new Map<string, Promise<SubjectBounds | null>>();

/** Pure: the style that puts the subject at the top of a square, cover-fitted avatar. */
export function avatarCropStyle(b: SubjectBounds): CSSProperties {
  const overflow = 1 - b.aspect; // vertical room left after cover-fitting the width into a square
  // Render que já começa no jogador (ou largo demais para sobrar altura): enquadramento padrão do avatar.
  if (b.top < MIN_EMPTY_TOP || overflow <= 0.01) return DEFAULT_CROP;
  const y = Math.min(1, Math.max(0, (b.top - HEADROOM) / overflow));
  const zoom = Math.min(MAX_ZOOM, Math.max(1, 0.96 / Math.max(0.3, b.right - b.left)));
  const shift = (0.5 - (b.left + b.right) / 2) * 100;
  return { objectPosition: `50% ${(y * 100).toFixed(1)}%`, transformOrigin: '50% 0%', transform: `scale(${zoom.toFixed(3)}) translateX(${shift.toFixed(1)}%)` };
}

export function peekSubjectBounds(url: string): SubjectBounds | null | undefined {
  return resolved.get(url);
}

/** Measures the opaque area of a render once per URL (a 48 px-wide sample, from the browser cache). */
export function measureSubjectBounds(url: string): Promise<SubjectBounds | null> {
  const known = pending.get(url);
  if (known) return known;
  const task = new Promise<SubjectBounds | null>(resolve => {
    const done = (value: SubjectBounds | null) => { resolved.set(url, value); resolve(value); };
    const img = new Image();
    img.decoding = 'async';
    img.onerror = () => done(null);
    img.onload = () => {
      try {
        const w = SAMPLE_WIDTH, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
        const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data;
        let top = h, left = w, right = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (px[(y * w + x) * 4 + 3] > 40) { if (y < top) top = y; if (x < left) left = x; if (x + 1 > right) right = x + 1; }
        }
        done(top >= h ? null : { top: top / h, left: left / w, right: right / w, aspect: img.naturalWidth / img.naturalHeight });
      } catch { done(null); }
    };
    img.src = url;
  });
  pending.set(url, task);
  return task;
}
