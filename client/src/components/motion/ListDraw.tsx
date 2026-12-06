// SORTEIO DE N NAS LISTAS — no editor do Modo Personalizado, o botão "Sortear" escolhe N itens de uma lista (características,
// países, clubes, formações, técnicos). Mesma linguagem do tambor do País sorteado no draft: o tambor gira passando por muitos
// itens (a lista inteira, nunca só os visíveis), freia no sorteado, que cai na bandeja de liberados. Cada sorteado tem o seu giro.
// Os primeiros giros são mais longos e os seguintes mais rápidos, para listas grandes não demorarem demais.
import type { ReactNode } from 'react';
import { DISPLAY, GAME } from './MotionParts';
import { clamp01, easeInOut, easeOut, lerp, seg } from './motionMath';
import type { Cue } from './useTimeline';

const TILE_W = 124;
const TILE_H = 112;
const STEP = TILE_W + 14;
const DRUM_TOP = 70;
const DRUM_H = 146;
const TRAY_TOP = 244;
const TRAY_GAP = 8;
const TARGET = 26; // posição do sorteado na faixa de cada giro
const OVERSHOOT = 0.22;
const INTRO = 320;
const OUTRO = 1700;
const FINALE_AT = 150; // depois do último cartão cair, a bandeja desliza para o centro e cresce
const FINALE_MS = 750;

/** Duração de cada fase do giro k: o primeiro é o mais longo, depois vai ficando mais rápido. */
const timing = (k: number) => (k === 0 ? { spin: 1900, hold: 320, fly: 420 } : k < 3 ? { spin: 1300, hold: 320, fly: 420 } : { spin: 850, hold: 160, fly: 260 });

/** Um item da lista: o nome e a arte já montada (bandeira, escudo, ícone...), pensada para caber em uns 40 px de altura. */
export interface DrawItem { id: string; title: string; art: ReactNode; /** Aumento da arte no cartão (padrão 1,3). Use 1 para arte alta, como o campinho das formações. */ artScale?: number }

export interface Spin { start: number; spinEnd: number; holdEnd: number; end: number; pick: number; reel: number[] }
export interface ListDrawPlan {
  spins: Spin[];
  total: number;
  duration: number;
  /** Bandeja: escala do cartão sorteado, quantos cabem por linha, linhas e altura total da cena. */
  tray: { scale: number; perRow: number; rows: number; height: number; /** Altura do bloco de cartões, e o quanto ele sobe e cresce no final para ficar no centro. */ blockH: number; dy: number; grow: number };
}

/**
 * Cada giro tem a sua faixa: o sorteado na posição TARGET e o resto da lista (inteira) embaralhado em volta, sempre igual para a
 * mesma entrada. `picks` são os índices sorteados, na ordem em que o tambor os revela. `width` é a largura da cena em px.
 */
export function makeListDrawPlan(total: number, picks: readonly number[], width = 420): ListDrawPlan {
  const spins: Spin[] = [];
  let start = INTRO;
  picks.forEach((pick, k) => {
    let seed = 31 + k * 97 + pick;
    const next = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const others = Array.from({ length: total }, (_, i) => i).filter(i => !picks.slice(0, k + 1).includes(i)).sort(() => next() - 0.5);
    const reel = Array.from({ length: TARGET + 8 }, (_, i) => (others.length > 0 ? others[i % others.length] : pick));
    reel[TARGET] = pick;
    const t = timing(k);
    const spinEnd = start + t.spin;
    const holdEnd = spinEnd + t.hold;
    spins.push({ start, spinEnd, holdEnd, end: holdEnd + t.fly, pick, reel });
    start = holdEnd + t.fly - 80;
  });
  const n = picks.length;
  // Quanto mais sorteados, menores os cartões da bandeja (o texto do cartão encolhe junto, por isso o piso é alto).
  const scale = n <= 4 ? 0.9 : n <= 12 ? 0.72 : 0.5;
  const cellW = TILE_W * scale;
  const gap = n <= 4 ? 12 : 8;
  const perRow = Math.max(1, Math.floor((width + gap) / (cellW + gap)));
  const rows = Math.ceil(n / perRow);
  const blockH = rows * (TILE_H * scale + TRAY_GAP) - TRAY_GAP;
  const height = Math.max(TRAY_TOP + blockH + 40, 440);
  // Final: o bloco vai para o meio da área livre (entre o título e a legenda) e cresce até caber na largura e na altura.
  const perRowUsed = Math.min(n, perRow);
  const contentW = perRowUsed * cellW + (perRowUsed - 1) * gap;
  const freeTop = 74;
  const freeBottom = height - 52;
  const grow = Math.max(1, Math.min(1.3, (width - 8) / Math.max(1, contentW), (freeBottom - freeTop) / Math.max(1, blockH)));
  const dy = (freeTop + freeBottom) / 2 - (TRAY_TOP + blockH / 2);
  const lastEnd = spins.length > 0 ? spins[spins.length - 1].end : INTRO;
  return { spins, total, duration: lastEnd + OUTRO, tray: { scale, perRow, rows, height, blockH, dy, grow } };
}

/** Posição do tambor: giro com freada forte, passada além do ponto e assentamento (a mesma curva do País sorteado). */
function offsetAt(t: number, s: Spin): number {
  const over = (TARGET + OVERSHOOT) * STEP;
  if (t < s.start) return 0;
  if (t < s.spinEnd) return lerp(0, over, 1 - Math.pow(1 - seg(t, s.start, s.spinEnd), 3.4));
  return lerp(over, TARGET * STEP, easeInOut(seg(t, s.spinEnd, s.spinEnd + 260)));
}

export function listDrawCues(plan: ListDrawPlan): Cue[] {
  const cues: Cue[] = [];
  for (const s of plan.spins) {
    let last = 0;
    const ticks: number[] = [];
    for (let t = s.start; t <= s.spinEnd + 260; t += 4) {
      const index = Math.floor(offsetAt(t, s) / STEP + 0.5);
      if (index > last) ticks.push(t);
      last = Math.max(last, index);
    }
    ticks.slice(-7).forEach(at => cues.push({ at, sound: 'tap' }));
    cues.push({ at: Math.min(s.spinEnd + 260, s.holdEnd), sound: 'confirm' });
  }
  return cues;
}

const Tile = ({ item, glow = 0 }: { item: DrawItem; glow?: number }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '10px 4px 8px', boxSizing: 'border-box', width: TILE_W, height: TILE_H, borderRadius: 12, border: `1px solid ${glow > 0 ? 'var(--ui-brand)' : 'var(--ui-line-strong)'}`, background: glow > 0 ? 'var(--ui-brand-soft)' : 'var(--ui-surface-2)' }}>
    {/* A arte fica numa área própria e a legenda numa linha própria: uma nunca invade a outra. */}
    <span style={{ flex: 1, minHeight: 0, width: '100%', display: 'grid', placeItems: 'center', overflow: 'hidden' }}><span style={{ display: 'grid', placeItems: 'center', transform: `scale(${item.artScale ?? 1.3})` }}>{item.art}</span></span>
    <span style={{ ...GAME, flexShrink: 0, height: 18, lineHeight: '18px', fontSize: 14, fontWeight: 800, color: 'var(--ui-text)', maxWidth: TILE_W - 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</span>
  </div>
);

export default function ListDraw({ t, plan, items, noun, width = 420 }: { t: number; plan: ListDrawPlan; items: readonly DrawItem[]; /** Plural: "características", "países"... */ noun: string; width?: number }) {
  const { spins, tray } = plan;
  const n = spins.length;
  const cellW = TILE_W * tray.scale;
  const cellH = TILE_H * tray.scale;
  const gap = n <= 4 ? 12 : 8;
  const landed = spins.filter(s => t >= s.end).length;
  const active = spins.find(s => t >= s.start - 160 && t < s.holdEnd + 200) ?? null;
  const flying = spins.find(s => t >= s.holdEnd && t < s.end) ?? null;
  const lastEnd = spins.length > 0 ? spins[spins.length - 1].end : 0;
  const finale = easeInOut(seg(t, lastEnd + FINALE_AT, lastEnd + FINALE_AT + FINALE_MS));
  const finished = landed === n && finale > 0.4;

  // Posição (canto superior esquerdo, em px a partir do centro da cena) do espaço k da bandeja: linhas centralizadas.
  const slotPos = (k: number) => {
    const row = Math.floor(k / tray.perRow);
    const inRow = Math.min(tray.perRow, n - row * tray.perRow);
    const col = k - row * tray.perRow;
    return { x: (col - (inRow - 1) / 2) * (cellW + gap) - cellW / 2, y: TRAY_TOP + row * (cellH + TRAY_GAP) };
  };

  const label = (text: string, opacity: number) => (
    <div style={{ ...GAME, position: 'absolute', top: 22, left: 0, right: 0, textAlign: 'center', fontSize: 12, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ui-text-muted)', opacity }}>{text}</div>
  );

  // Tambor do giro ativo: só os itens perto do marcador entram na tela, encolhendo e escurecendo para as bordas.
  let drum = null;
  if (active) {
    const offset = offsetAt(t, active);
    const center = offset / STEP;
    const first = Math.max(0, Math.floor(center) - 6);
    const last = Math.min(active.reel.length - 1, Math.ceil(center) + 6);
    const tiles = [];
    const drumIn = easeOut(seg(t, active.start - 160, active.start + 80));
    const drumOut = easeOut(seg(t, active.holdEnd, active.holdEnd + 200));
    for (let i = first; i <= last; i += 1) {
      if (i === TARGET && t >= active.holdEnd) continue; // o sorteado assume o voo
      const d = (i * STEP - offset) / STEP;
      const ad = Math.abs(d);
      const settled = t >= active.spinEnd + 260 && i === TARGET;
      const scale = (1 - Math.min(1, ad / 3.4) * 0.36) * (settled ? 1.08 : 1);
      const opacity = (1 - Math.min(1, ad / 3.6) * 0.6) * (i === TARGET ? 1 : 1 - easeOut(seg(t, active.spinEnd + 260, active.spinEnd + 560)));
      tiles.push(
        <div key={i} style={{ position: 'absolute', left: '50%', top: (DRUM_H - TILE_H) / 2, opacity, willChange: 'transform, opacity', transform: `translate3d(${i * STEP - offset - TILE_W / 2}px, ${Math.pow(Math.min(ad, 3.6), 2) * 2.4}px, 0) scale(${scale})` }}>
          <Tile item={items[active.reel[i]]} glow={settled ? 1 : 0} />
        </div>,
      );
    }
    drum = (
      <div style={{ position: 'absolute', left: 0, right: 0, top: DRUM_TOP, height: DRUM_H, overflow: 'hidden', opacity: drumIn * (1 - drumOut), maskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)' }}>
        {tiles}
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: (DRUM_H - TILE_H) / 2 - 6, width: TILE_W + 14, height: TILE_H + 12, marginLeft: -(TILE_W + 14) / 2, border: '2px solid var(--ui-brand)', borderRadius: 12 }} />
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 0, width: 14, height: 16, marginLeft: -7, background: 'var(--ui-brand)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, contain: 'layout style paint', width }}>
      {label(finished ? 'Liberados' : `Sorteando ${noun}`, easeOut(seg(t, 0, 260)))}
      <div style={{ ...DISPLAY, position: 'absolute', top: 36, left: 0, right: 0, textAlign: 'center', fontSize: 26, lineHeight: 1.1, color: finished ? 'var(--ui-brand-strong)' : 'var(--ui-text)', opacity: easeOut(seg(t, 0, 260)), fontVariantNumeric: 'tabular-nums' }}>
        {landed} de {plan.total}
      </div>
      {drum}

      {/* O sorteado cai do tambor para o lugar dele na bandeja. */}
      {flying ? (() => {
        const pos = slotPos(spins.indexOf(flying));
        const p = easeInOut(seg(t, flying.holdEnd, flying.end));
        const fromTop = DRUM_TOP + (DRUM_H - TILE_H) / 2;
        // Escala pela borda de cima e pelo centro (origem 50% 0): termina com o centro no centro do espaço e o topo no topo dele.
        return (
          <div style={{ position: 'absolute', left: '50%', top: fromTop, willChange: 'transform', transform: `translate3d(${lerp(0, pos.x + cellW / 2, p) - TILE_W / 2}px, ${lerp(0, pos.y - fromTop, p)}px, 0) scale(${lerp(1.08, tray.scale, p)})`, transformOrigin: '50% 0' }}>
            <Tile item={items[flying.pick]} glow={1} />
          </div>
        );
      })() : null}

      {/* Bandeja: um espaço tracejado por sorteado. Preenchido, vira o próprio cartão no mesmo lugar onde o voo termina (sem caixa por baixo,
          para o fundo e a borda não se somarem). */}
      <div style={{ position: 'absolute', inset: 0, willChange: 'transform', transformOrigin: `50% ${TRAY_TOP + tray.blockH / 2}px`, transform: `translate3d(0, ${tray.dy * finale}px, 0) scale(${lerp(1, tray.grow, finale)})` }}>
      {spins.map((spin, k) => {
        const pos = slotPos(k);
        const left = `calc(50% + ${pos.x}px)`;
        if (t < spin.end) return <div key={k} style={{ position: 'absolute', left, top: pos.y, width: cellW, height: cellH, borderRadius: 8, border: '1px dashed var(--ui-line-strong)', opacity: easeOut(seg(t, 80 + Math.min(k, 8) * 40, 340 + Math.min(k, 8) * 40)) }} />;
        return (
          <div key={k} title={items[spin.pick].title} style={{ position: 'absolute', left, top: pos.y, transform: `scale(${tray.scale})`, transformOrigin: '0 0' }}>
            <Tile item={items[spin.pick]} glow={1} />
          </div>
        );
      })}
      </div>
      <div style={{ ...GAME, position: 'absolute', left: 0, right: 0, top: tray.height - 26, textAlign: 'center', fontSize: 12, color: 'var(--ui-text-muted)', opacity: clamp01(easeOut(seg(t, lastEnd + FINALE_AT + 300, lastEnd + FINALE_AT + FINALE_MS + 200))) }}>
        Os liberados sobem para o topo da lista
      </div>
    </div>
  );
}
