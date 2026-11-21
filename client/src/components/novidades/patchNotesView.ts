// Novidades: agrupamento e filtro das versões para a tela. Puro, sem React.

import { amuletByKey } from '@shared/game/amulets';
import { isOpenableItem, type InventoryGrant } from '@shared/game/inventory';
import type { InventorySection } from '../../contexts/game/state';
import { PATCH_NOTE_KIND_LABEL, type PatchNoteItem, type PatchNoteKind, type PatchNoteVersion } from '@shared/patchNotes';

export type KindFilter = 'todos' | PatchNoteKind;

export const KIND_ORDER: readonly PatchNoteKind[] = ['novo', 'equilibrio', 'correcao'];

export const FILTER_OPTIONS: readonly { value: KindFilter; label: string }[] = [
  { value: 'todos', label: 'Tudo' },
  ...KIND_ORDER.map(value => ({ value, label: PATCH_NOTE_KIND_LABEL[value] })),
];

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function monthLabel(date: string): string {
  const [year, month] = date.split('-').map(Number);
  return `${MONTHS[(month ?? 1) - 1]} de ${year}`;
}

/** A versão cobre sete dias a partir desta segunda-feira: "9 a 15 de novembro" ou "30 de novembro a 6 de dezembro". */
export function weekLabel(date: string): string {
  const start = new Date(`${date}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const [sd, sm, ed, em] = [start.getUTCDate(), start.getUTCMonth(), end.getUTCDate(), end.getUTCMonth()];
  return sm === em ? `${sd} a ${ed} de ${MONTHS[sm]}` : `${sd} de ${MONTHS[sm]} a ${ed} de ${MONTHS[em]}`;
}

/** "1 novidade", "2 correções". */
export function countText(kind: PatchNoteKind, n: number): string {
  const words: Record<PatchNoteKind, [string, string]> = { novo: ['novidade', 'novidades'], equilibrio: ['equilíbrio', 'equilíbrios'], correcao: ['correção', 'correções'] };
  return `${n} ${words[kind][n === 1 ? 0 : 1]}`;
}

export function countByKind(items: readonly PatchNoteItem[]): Record<PatchNoteKind, number> {
  const counts: Record<PatchNoteKind, number> = { novo: 0, equilibrio: 0, correcao: 0 };
  for (const item of items) counts[item.tipo] += 1;
  return counts;
}

/** Versões com pelo menos um item do tipo escolhido, já só com esses itens. */
export function filterVersions(versions: readonly PatchNoteVersion[], filter: KindFilter): PatchNoteVersion[] {
  if (filter === 'todos') return [...versions];
  return versions
    .map(version => ({ ...version, itens: version.itens.filter(item => item.tipo === filter) }))
    .filter(version => version.itens.length > 0);
}

/** Versões agrupadas por mês, mantendo a ordem (da mais nova para a mais antiga). */
export function groupByMonth(versions: readonly PatchNoteVersion[]): { month: string; label: string; versions: PatchNoteVersion[] }[] {
  const groups: { month: string; label: string; versions: PatchNoteVersion[] }[] = [];
  for (const version of versions) {
    const month = version.data.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last?.month === month) last.versions.push(version);
    else { const label = monthLabel(version.data); groups.push({ month, label: label[0].toUpperCase() + label.slice(1), versions: [version] }); }
  }
  return groups;
}

/** As três linhas principais: as primeiras da lista, por isso quem escreve a versão põe o mais importante antes. */
export function headlineItems(version: PatchNoteVersion, limit = 3): PatchNoteItem[] {
  return version.itens.slice(0, limit);
}

/** Primeira versão que o jogador ainda não viu, a partir do último id visto (lista da mais nova para a mais antiga). */
export function unseenVersions(versions: readonly PatchNoteVersion[], lastSeenId: string | null): PatchNoteVersion[] {
  if (!lastSeenId) return [...versions];
  const index = versions.findIndex(version => version.id === lastSeenId);
  return index === -1 ? [...versions] : versions.slice(0, index);
}

/** Abre a aba do primeiro item recebido; um kit misto pode ocupar outras abas. */
export function rewardInventorySection(rewards: readonly InventoryGrant[]): InventorySection {
  const key = rewards[0]?.key;
  if (!key || isOpenableItem(key)) return 'packs';
  return amuletByKey(key) ? 'amulets' : 'items';
}
