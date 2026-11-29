// Montar o elenco escolhendo do próprio Álbum, posição por posição.
// As regras de encaixe são as do draft (canPlayDraftPosition): quem joga numa vaga no draft joga nela aqui. O banco aceita qualquer carta.
import { FORMATIONS, type Player } from '../gameData';
import { canPlayDraftPosition } from '../engine/draft';
import { samePrimaryPosition } from '../positions';
import { poolFor } from './engine';
import { squadSizeFor, type RuleSet } from './types';
import { getFormation } from '../formationVariants';

/** Vagas do elenco com as reservas padrão do jogo. Com regras, vale `squadSizeFor(rules)`. */
export const SQUAD_SLOTS = 13;
export const STARTER_SLOTS = 11;
type Slots = readonly (Player | null | undefined)[];

const personKey = (player: Player) => player.basePlayerId ?? player.id;

/** A vaga aceita a carta? Titular: só quem joga na posição (como no draft). Banco: qualquer uma. */
export function slotAccepts(formationId: string, slot: number, player: Player, size = SQUAD_SLOTS): boolean {
  if (slot < 0 || slot >= size) return false;
  if (slot >= STARTER_SLOTS) return true;
  const role = getFormation(formationId)?.positions[slot]?.role;
  return !!role && canPlayDraftPosition(player, role);
}

/** Como a carta encaixa na vaga: posição natural, segunda posição (secundária ou aprendida) ou banco, onde qualquer uma serve. */
export type SlotFit = 'natural' | 'secondary' | 'bench';
export function slotFit(formationId: string, slot: number, player: Player): SlotFit {
  if (slot >= STARTER_SLOTS) return 'bench';
  const role = getFormation(formationId)?.positions[slot]?.role;
  return role && samePrimaryPosition(player.position, role) ? 'natural' : 'secondary';
}

/** Cartas do Álbum que podem ir para a vaga: no pool das regras, na posição certa e que não estão em outra vaga. */
export function albumPickCandidates(rules: RuleSet, formationId: string, slot: number, drafted: Slots): Player[] {
  const taken = new Set(drafted.flatMap((card, index) => (card && index !== slot ? [personKey(card)] : [])));
  return poolFor(rules).filter(player => !taken.has(personKey(player)) && slotAccepts(formationId, slot, player, squadSizeFor(rules))).sort((a, b) => b.overall - a.overall || a.shortName.localeCompare(b.shortName, 'pt-BR'));
}

/** Põe a carta na vaga (trocando a que estava lá). Devolve null se a regra não deixa: carta fora do pool, fora de posição ou repetida. */
export function placeAlbumCard(rules: RuleSet, formationId: string, drafted: Slots, slot: number, playerId: string): (Player | null | undefined)[] | null {
  const player = poolFor(rules).find(card => card.id === playerId);
  if (!player || !slotAccepts(formationId, slot, player, squadSizeFor(rules))) return null;
  if (drafted.some((card, index) => card && index !== slot && personKey(card) === personKey(player))) return null;
  const next = Array.from({ length: squadSizeFor(rules) }, (_, index) => drafted[index]);
  next[slot] = player;
  return next;
}

export const albumPickFilled = (drafted: Slots, size = SQUAD_SLOTS): number => drafted.slice(0, size).filter(Boolean).length;
export const albumPickComplete = (drafted: Slots, size = SQUAD_SLOTS): boolean => albumPickFilled(drafted, size) === size;

/**
 * Completa as vagas vazias com as melhores cartas do Álbum. As vagas com menos opções vão primeiro, para uma carta que só
 * serve num lugar não ser gasta em outro. O banco fica com as melhores que sobram.
 */
export function autofillAlbumPick(rules: RuleSet, formationId: string, drafted: Slots): (Player | null | undefined)[] {
  const next: (Player | null | undefined)[] = Array.from({ length: squadSizeFor(rules) }, (_, index) => drafted[index]);
  const pending = next.map((card, slot) => ({ card, slot })).filter(item => !item.card).map(item => item.slot);
  const options = new Map(pending.map(slot => [slot, albumPickCandidates(rules, formationId, slot, next)]));
  pending.sort((a, b) => (a >= STARTER_SLOTS ? 1 : 0) - (b >= STARTER_SLOTS ? 1 : 0) || (options.get(a)?.length ?? 0) - (options.get(b)?.length ?? 0) || a - b);
  for (const slot of pending) {
    const best = albumPickCandidates(rules, formationId, slot, next)[0];
    if (best) next[slot] = best;
  }
  return next;
}
