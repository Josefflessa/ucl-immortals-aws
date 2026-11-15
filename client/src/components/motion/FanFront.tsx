// LEQUE — tocar no leque de Únicas do Início (celular) troca o trio por outro.
// As três cartas se juntam numa pilha, são tiradas uma a uma para os lados e o trio novo, que estava por baixo, abre no leque.
// When it would play: toque no leque. É só apresentação, não muda nada na conta.
// Na prévia (`#animacoes`) ele traz o próprio cenário. No Início (`scene` falso) usa a medida real do leque e desenha só as cartas.
import { memo } from 'react';
import { ALL_UNIQUE_CARDS, type Player } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import { DISPLAY, GAME } from './MotionParts';
import type { Cue } from './useTimeline';
import { easeInOut, easeOut, lerp, seg } from './motionMath';

const STADIUM = '/stadiums/home-night.webp';
/** Seno suave: começa e termina devagar, sem o arranque seco de uma curva cúbica. */
const sine = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;

export const FAN_DURATION = 2850;
const GATHER = [0, 500];
const PEEL_AT = [520, 730, 940];
const PEEL_MS = 900;
const DEAL_AT = [1700, 1930, 2160];
const DEAL_MS = 650;
export const FAN_CUES: Cue[] = [
  ...PEEL_AT.map(at => ({ at, sound: 'tap' as const })),
  ...DEAL_AT.map(at => ({ at, sound: 'select' as const })),
];

/** A carta em si não muda durante a cena: só o `transform` do invólucro. Memorizada, o React não a redesenha a cada quadro. */
const FanCard = memo(function FanCard({ player, scale }: { player: Player; scale: number }) {
  return <PlayerCard player={player} lite flat scale={scale} />;
});

export interface FanSlot { x: number; y: number; rot: number; opacity: number }
export interface FanSize { w: number; h: number }

const OLD = ALL_UNIQUE_CARDS.slice(0, 3);
const NEXT = ALL_UNIQUE_CARDS.slice(3, 6);

// Posições do leque (mesma geometria do Início): esquerda, meio, direita.
const SLOTS: FanSlot[] = [
  { x: -152, y: 16, rot: -9, opacity: 0.8 },
  { x: 0, y: -20, rot: 0, opacity: 1 },
  { x: 152, y: 16, rot: 9, opacity: 0.8 },
];
const SIZE: FanSize = { w: 190, h: 290 };
const STACK_SCALE = 0.9;
// A carta de cima da pilha sai primeiro: a do meio, depois a da esquerda, depois a da direita.
const PEEL_ORDER = [1, 0, 2];
const PEEL_SIDE = [-1, 1, -1];
// O meio é o último a abrir, para terminar por cima das outras.
const DEAL_ORDER = [0, 2, 1];

interface Props {
  t: number;
  from?: Player[];
  to?: Player[];
  slots?: FanSlot[];
  size?: FanSize;
  cardScale?: number;
  /** Prévia: desenha estádio, sombra de chão e legenda. Falso: só as cartas, centradas no ponto (0,0) do pai. */
  scene?: boolean;
}

export default function FanFront({ t, from = OLD, to = NEXT, slots = SLOTS, size = SIZE, cardScale = 0.95, scene = true }: Props) {
  const box = { position: 'absolute' as const, willChange: 'transform, opacity', left: 0, top: 0, width: size.w, height: size.h, marginLeft: -size.w / 2, marginTop: -size.h / 2 };
  // As cartas que saem terminam já invisíveis na borda do leque, então não há corte nenhum: nada de clip na tela que a hospeda.
  const travel = (Math.max(...slots.map(slot => Math.abs(slot.x))) + size.w / 2) * 0.8;
  const gather = easeInOut(seg(t, GATHER[0], GATHER[1]));
  // A sombra no chão acompanha o grupo: larga com o leque aberto, estreita com a pilha, e volta a abrir quando o trio novo é dado.
  const spread = Math.max(1 - gather, easeOut(seg(t, DEAL_AT[0], DEAL_AT[2] + DEAL_MS)));
  const shadowW = lerp(size.w, size.w * 1.75, spread);
  const group = scene
    ? { position: 'absolute' as const, left: '50%', top: '46%' }
    : { position: 'absolute' as const, left: 0, top: 0 };
  return (
    <div style={scene ? { position: 'absolute', inset: 0, overflow: 'hidden', background: '#05070d' } : { position: 'absolute', left: '50%', top: '50%' }}>
      {scene && (
        <>
          <img src={STADIUM} alt="" aria-hidden="true" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 58%' }} />
          <i aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,7,13,.55), rgba(5,7,13,.1) 45%, rgba(5,7,13,.5))' }} />
          <i aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '46%', width: shadowW, height: 34, marginLeft: -shadowW / 2, marginTop: size.h * 0.44, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.55), transparent 70%)' }} />
        </>
      )}
      <div style={group}>
        {/* Trio novo: parado embaixo da pilha, depois abre no leque. */}
        {to.map((card, i) => {
          const order = DEAL_ORDER.indexOf(i);
          const p = easeOut(seg(t, DEAL_AT[order], DEAL_AT[order] + DEAL_MS));
          const slot = slots[i];
          const lift = -18 * Math.sin(Math.PI * p);
          return (
            <div key={card.id} style={{ ...box, zIndex: 10 + order, opacity: t < GATHER[1] * 0.6 ? 0 : lerp(1, slot.opacity, p), transform: `translate(${lerp(0, slot.x, p)}px, ${lerp((2 - order) * -3, slot.y, p) + lift}px) rotate(${lerp(0, slot.rot, p)}deg) scale(${lerp(STACK_SCALE, 1, p)})` }}>
              <FanCard player={card} scale={cardScale} />
            </div>
          );
        })}
        {/* Trio velho: junta numa pilha e sai para os lados, um por vez. */}
        {from.map((card, i) => {
          const slot = slots[i];
          const order = PEEL_ORDER.indexOf(i);
          const u = seg(t, PEEL_AT[order], PEEL_AT[order] + PEEL_MS);
          if (u >= 1) return null;
          const side = PEEL_SIDE[order];
          const stackX = (i - 1) * 2;
          const stackY = (1 - Math.abs(i - 1)) * -3;
          const gx = lerp(slot.x, stackX, gather);
          const gy = lerp(slot.y, stackY, gather);
          const gr = lerp(slot.rot, (i - 1) * 2, gather);
          const gs = lerp(1, STACK_SCALE, gather);
          return (
            <div key={card.id} style={{ ...box, zIndex: 20 + (2 - order), opacity: lerp(slot.opacity, 1, gather) * (1 - sine(seg(u, 0.25, 0.9))), transform: `translate(${lerp(gx, side * travel, sine(u))}px, ${gy - 64 * Math.sin(Math.PI * u) + 36 * u * u}px) rotate(${lerp(gr, side * 30, sine(u))}deg) scale(${gs * lerp(1, 0.88, sine(u))})` }}>
              <FanCard player={card} scale={cardScale} />
            </div>
          );
        })}
      </div>
      {scene && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center', fontSize: 12, ...GAME, color: 'var(--ui-text-muted)' }}>
          <span style={{ ...DISPLAY, letterSpacing: '.08em' }}>{to.map(c => c.shortName).join(' · ')}</span>
        </div>
      )}
    </div>
  );
}
