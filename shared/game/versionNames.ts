// Dois jogadores da mesma pessoa em versões diferentes (Mbappé Única e Mbappé Lendário) no mesmo time ganham a versão no nome,
// "Mbappé (Única)", para a pessoa distinguir os dois em listas, campo e narração. Sem repetido, o nome fica como está.
import type { Rarity } from './gameData';

const RARITY_NAME: Record<Rarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendário', immortal: 'Imortal', unique: 'Única' };
const VERSION_SUFFIX = / \((?:Bronze|Prata|Ouro|Lendário|Imortal|Única)\)$/;

interface Named { id: string; basePlayerId?: string; rarity: Rarity; shortName: string }

/** Idempotente: tira uma versão que já não é preciso mostrar e devolve a mesma lista se nada mudou. */
export function labelDuplicateVersions<T extends Named>(players: readonly T[]): readonly T[] {
  const byPerson = new Map<string, T[]>();
  for (const player of players) {
    const key = player.basePlayerId ?? player.id;
    byPerson.set(key, [...(byPerson.get(key) ?? []), player]);
  }
  let changed = false;
  const next = players.map(player => {
    const group = byPerson.get(player.basePlayerId ?? player.id)!;
    const name = player.shortName.replace(VERSION_SUFFIX, '');
    const shortName = new Set(group.map(member => member.rarity)).size > 1 ? `${name} (${RARITY_NAME[player.rarity]})` : name;
    if (shortName === player.shortName) return player;
    changed = true;
    return { ...player, shortName };
  });
  return changed ? next : players;
}

/** O mesmo para um time: devolve o próprio time quando nenhum nome muda. */
export function withVersionNames<T extends { players: readonly Named[] }>(team: T): T {
  const players = labelDuplicateVersions(team.players as readonly Named[]);
  return players === team.players ? team : { ...team, players } as T;
}
