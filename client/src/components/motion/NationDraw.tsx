// PAÍS SORTEADO e CLUBE SORTEADO — no draft "País sorteado" (Modo Personalizado), a cada escolha um tambor de bandeiras gira e freia no
// país da rodada, e o nome aparece embaixo. Termina aí: as cartas do país são as opções do próprio draft, que entram em seguida.
// O "Clube sorteado" usa a mesma coreografia com escudos no lugar das bandeiras (`kind="club"`). Só o país está ligado ao draft por enquanto,
// o clube vive na prévia #animacoes até ser aprovado.
// O movimento responde a uma pergunta só: "qual país saiu?". Sem brilho, flash, partículas ou desfoque decorativo.
//
// Três versões, porque o sorteio acontece até 13 vezes por draft:
//  - first: a primeira escolha, a cerimônia completa (6,4 s).
//  - next: as escolhas seguintes, a mesma coreografia em 4 s.
//  - veto: depois de "Trocar", o país anterior volta ao tambor e sorteia outro (4,65 s).
// Toque no palco para ir direto ao fim. Com movimento reduzido a animação já começa no fim.
import { memo, useEffect, useMemo } from 'react';
import { ALL_CLUBS, ALL_NATIONS } from '@shared/game/ruleset';
import { crestIdForClub, getCrest } from '@shared/game/crests';
import { getFlagUrl } from '../game/PlayerCard';
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import { clamp01, easeInOut, easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';
import type { Cue } from './useTimeline';

export type NationDrawMode = 'first' | 'next' | 'veto';
/** O que o tambor sorteia: um país (bandeiras) ou um clube (escudos). */
export type DrawKind = 'nation' | 'club';
const ITEMS: Record<DrawKind, readonly string[]> = { nation: ALL_NATIONS, club: ALL_CLUBS };
const itemOr = (kind: DrawKind, name: string, fallbackIndex: number): string => (ITEMS[kind].includes(name) ? name : ITEMS[kind][fallbackIndex % ITEMS[kind].length]);
const nationOr = (name: string, fallbackIndex: number): string => itemOr('nation', name, fallbackIndex);
const clubOr = (name: string, fallbackIndex: number): string => itemOr('club', name, fallbackIndex);
export const NATION_DRAW_MODES: { id: NationDrawMode; label: string; from?: string; to: string }[] = [
  { id: 'first', label: 'Primeira escolha', to: nationOr('Brasil', 0) },
  { id: 'next', label: 'Escolhas seguintes', to: nationOr('Argentina', 1) },
  { id: 'veto', label: 'Depois de um veto', from: nationOr('Brasil', 0), to: nationOr('França', 2) },
];
export const CLUB_DRAW_MODES: { id: NationDrawMode; label: string; from?: string; to: string }[] = [
  { id: 'first', label: 'Primeira escolha', to: clubOr('Real Madrid', 0) },
  { id: 'next', label: 'Escolhas seguintes', to: clubOr('Barcelona', 1) },
  { id: 'veto', label: 'Depois de um veto', from: clubOr('Real Madrid', 0), to: clubOr('Liverpool', 2) },
];

// Medidas do palco (px). O palco tem até 420 de largura e todas as peças ficam centradas.
export const NATION_DRAW_HEIGHT = 290;
const TILE_W = 84;
const TILE_H = 56;
const STEP = TILE_W + 12;
const DRUM_TOP = 62;
const DRUM_H = 96;
const DRUM_Y = DRUM_TOP + DRUM_H / 2; // centro da bandeira no tambor
const HERO_SCALE = 1.3;
const NAME_TOP = 180;
const PULL_BACK = -0.3; // o tambor recua antes de girar (em passos)
const OVERSHOOT = 0.16; // e passa um pouco do ponto antes de assentar

interface Plan {
  full: boolean; intro: number; pre: number; spinStart: number; spinEnd: number; settleEnd: number; landEnd: number; nameStart: number; duration: number; target: number;
}

function planFor(mode: NationDrawMode): Plan {
  const intro = mode === 'veto' ? 650 : 0;
  if (mode === 'first') return { full: true, intro, pre: 400, spinStart: 400, spinEnd: 3700, settleEnd: 4250, landEnd: 5000, nameStart: 4450, duration: 6400, target: 36 };
  return { full: false, intro, pre: 180, spinStart: intro + 180, spinEnd: intro + 1700, settleEnd: intro + 2150, landEnd: intro + 2700, nameStart: intro + 2250, duration: intro + 4000, target: 22 };
}

export const nationDrawDuration = (mode: NationDrawMode) => planFor(mode).duration;

/** Posição do tambor (em px) no instante t: recuo, giro com freada forte, passada além do ponto e assentamento. */
function offsetAt(t: number, plan: Plan): number {
  const { spinStart, spinEnd, settleEnd, pre, target } = plan;
  const pull = PULL_BACK * STEP;
  const over = (target + OVERSHOOT) * STEP;
  if (t < spinStart) return lerp(0, pull, easeOut(seg(t, spinStart - pre, spinStart)));
  if (t < spinEnd) return lerp(pull, over, 1 - Math.pow(1 - seg(t, spinStart, spinEnd), 3.4));
  return lerp(over, target * STEP, easeInOut(seg(t, spinEnd, settleEnd)));
}

/** Os sons seguem os cliques do ponteiro (só os últimos, quando dá para ouvir cada um) e o encaixe. */
export function nationDrawCues(mode: NationDrawMode): Cue[] {
  const plan = planFor(mode);
  const ticks: number[] = [];
  let last = Math.floor(offsetAt(plan.spinStart, plan) / STEP + 0.5);
  for (let t = plan.spinStart; t <= plan.settleEnd; t += 4) {
    const index = Math.floor(offsetAt(t, plan) / STEP + 0.5);
    if (index > last) ticks.push(t);
    last = Math.max(last, index);
  }
  const cues: Cue[] = ticks.slice(-(plan.full ? 10 : 7)).map(at => ({ at, sound: 'tap' as const }));
  if (mode === 'veto') cues.unshift({ at: 40, sound: 'back' });
  cues.push({ at: plan.settleEnd, sound: 'confirm' });
  return cues;
}

/** Faixa do tambor: começa no país anterior (se houver) e termina no sorteado, com os vizinhos fixos para a mesma escolha. */
function reelFor(items: readonly string[], first: string | undefined, target: number, nation: string): string[] {
  const others = items.filter(n => n !== nation && n !== first);
  let seed = nation.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 11);
  const next = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const shuffled = [...others].sort(() => next() - 0.5);
  const reel = Array.from({ length: target + 8 }, (_, i) => shuffled[i % shuffled.length]);
  if (first) reel[0] = first;
  reel[target] = nation;
  return reel;
}

const WORDS: Record<DrawKind, { drawing: string; round: string }> = { nation: { drawing: 'Sorteando o país', round: 'País da rodada' }, club: { drawing: 'Sorteando o clube', round: 'Clube da rodada' } };

/** O que cada item mostra no tambor: bandeira ou escudo, e a imagem a decodificar antes de começar. */
const artUrl = (kind: DrawKind, name: string): string | null | undefined => (kind === 'nation' ? getFlagUrl(name) : getCrest(crestIdForClub(name))?.url);

/** Antes de começar: bandeiras do tambor já decodificadas, para nenhum quadro esperar imagem. */
function usePreload(urls: (string | null | undefined)[]) {
  const key = urls.join('|');
  useEffect(() => {
    for (const url of urls) {
      if (!url) continue;
      const image = new Image();
      image.src = url;
      void image.decode?.().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

const Flag = memo(function Flag({ nation, kind }: { nation: string; kind: DrawKind }) {
  if (kind === 'club') {
    return <div style={{ display: 'grid', placeItems: 'center', width: TILE_W, height: TILE_H, borderRadius: 6, border: '1px solid var(--ui-line-strong)', background: 'var(--ui-surface-2)' }}><Crest crestId={crestIdForClub(nation)} name={nation} size={TILE_H - 8} /></div>;
  }
  return <img src={getFlagUrl(nation) ?? ''} alt="" aria-hidden="true" draggable={false} style={{ display: 'block', width: TILE_W, height: TILE_H, maxWidth: 'none', objectFit: 'cover', borderRadius: 6, border: '1px solid var(--ui-line-strong)', background: 'var(--ui-surface-2)' }} />;
});

function NameBlock({ nation, opacity, spacing, rise }: { nation: string; opacity: number; spacing: number; rise: number }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: NAME_TOP, textAlign: 'center', opacity, willChange: 'transform, opacity', transform: `translate3d(0, ${rise}px, 0)` }}>
      <div style={{ ...DISPLAY, fontSize: nation.length > 20 ? 26 : 34, lineHeight: 1.05, letterSpacing: `${spacing}em`, textTransform: 'uppercase', color: 'var(--ui-text)', whiteSpace: 'nowrap' }}>{nation}</div>
    </div>
  );
}

/** `from` só vale no veto (o país que estava antes); `to` é o país sorteado. */
export default function NationDraw({ t, mode, from, to, kind = 'nation' }: { t: number; mode: NationDrawMode; from?: string; to: string; kind?: DrawKind }) {
  const meta = useMemo(() => ({ from: mode === 'veto' ? from : undefined, to }), [mode, from, to]);
  const plan = useMemo(() => planFor(mode), [mode]);
  const reel = useMemo(() => reelFor(ITEMS[kind], meta.from, plan.target, meta.to), [kind, meta, plan]);
  usePreload(reel.map(name => artUrl(kind, name)));
  const words = WORDS[kind];
  const { intro, settleEnd, landEnd, nameStart, target } = plan;

  const offset = offsetAt(t, plan);
  const speed = Math.abs(offsetAt(t + 6, plan) - offsetAt(t - 6, plan)) / 12; // px/ms
  const stretch = 1 + 0.22 * clamp01(speed / 3.2);
  const drumIn = intro > 0 ? easeOut(seg(t, intro - 160, intro)) : easeOut(seg(t, 0, 240));
  const lift = easeOutBack(seg(t, settleEnd, landEnd));
  const fadeOthers = easeOut(seg(t, settleEnd, settleEnd + 380));
  const landed = t >= settleEnd;

  // Ponteiro: cada vez que uma bandeira passa pelo marcador ele é empurrado e volta, como o pino de uma roleta.
  const phase = (offset / STEP + 0.5) % 1;
  const deflect = t < settleEnd ? Math.max(0, 1 - (phase < 0 ? phase + 1 : phase) / 0.28) : 0;

  // No veto, a bandeira do país anterior fica no centro, com o nome dela saindo, e vira a primeira do tambor.
  const showPrev = mode === 'veto' && t < intro;
  const nameP = easeOut(seg(t, nameStart, nameStart + 520));
  const label = (text: string, opacity: number) => (
    <div style={{ ...GAME, position: 'absolute', top: 26, left: 0, right: 0, textAlign: 'center', fontSize: 12, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ui-text-muted)', opacity }}>{text}</div>
  );

  // Janela do tambor: só as bandeiras perto do marcador entram na tela.
  const center = offset / STEP;
  const firstTile = Math.max(0, Math.floor(center) - 6);
  const lastTile = Math.min(reel.length - 1, Math.ceil(center) + 6);
  const tiles = [];
  for (let i = firstTile; i <= lastTile; i += 1) {
    if (i === target && landed) continue; // a bandeira-herói assume
    const d = (i * STEP - offset) / STEP;
    const ad = Math.abs(d);
    const s = 1 - Math.min(1, ad / 3.4) * 0.36;
    const o = (1 - Math.min(1, ad / 3.6) * 0.6) * (1 - (i === target ? 0 : fadeOthers));
    const y = Math.pow(Math.min(ad, 3.6), 2) * 2.4;
    const x = i * STEP - offset + Math.sign(d) * fadeOthers * 16;
    tiles.push(
      <div key={i} style={{ position: 'absolute', left: '50%', top: (DRUM_H - TILE_H) / 2, width: TILE_W, height: TILE_H, opacity: o, willChange: 'transform, opacity', transform: `translate3d(${x - TILE_W / 2}px, ${y}px, 0) scale(${s * stretch}, ${s})` }}>
        <Flag nation={reel[i]} kind={kind} />
      </div>,
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, contain: 'layout style paint' }}>
      {label(words.drawing, easeOut(seg(t, 0, 260)) * (1 - easeOut(seg(t, settleEnd, settleEnd + 240))))}
      {label(words.round, easeOut(seg(t, settleEnd + 120, settleEnd + 400)))}

      {/* O tambor: as bandeiras encolhem e escurecem para as bordas, como numa roleta de verdade. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: DRUM_TOP, height: DRUM_H, overflow: 'hidden', opacity: drumIn * (1 - easeOut(seg(t, settleEnd + 200, landEnd))), maskImage: 'linear-gradient(90deg, transparent, #000 16%, #000 84%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 16%, #000 84%, transparent)' }}>
        {tiles}
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: (DRUM_H - TILE_H) / 2 - 7, width: TILE_W + 16, height: TILE_H + 14, marginLeft: -(TILE_W + 16) / 2, border: '2px solid var(--ui-brand)', borderRadius: 10, transform: `scale(${1 + 0.05 * pulse(t, settleEnd, settleEnd + 320)})` }} />
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 0, width: 14, height: 16, marginLeft: -7, background: 'var(--ui-brand)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)', transformOrigin: '50% 0', transform: `rotate(${-deflect * 34}deg)` }} />
      </div>

      {/* A bandeira sorteada, ou a do país anterior no veto, fora do tambor para poder crescer sem ser cortada. */}
      {(landed || showPrev) ? (
        <div style={{ position: 'absolute', left: '50%', top: DRUM_Y - TILE_H / 2, width: TILE_W, height: TILE_H, marginLeft: -TILE_W / 2, willChange: 'transform', transform: `scale(${landed ? lerp(1, HERO_SCALE, lift) : 1})` }}>
          <Flag nation={showPrev ? meta.from! : meta.to} kind={kind} />
        </div>
      ) : null}

      {landed ? <NameBlock nation={meta.to} opacity={nameP} spacing={lerp(0.32, 0.03, nameP)} rise={(1 - nameP) * 8} /> : null}
      {showPrev && meta.from ? <NameBlock nation={meta.from} opacity={1 - easeOut(seg(t, 0, 240))} spacing={0.03} rise={0} /> : null}
    </div>
  );
}
