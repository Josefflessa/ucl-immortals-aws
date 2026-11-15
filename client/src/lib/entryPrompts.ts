// Fila dos avisos ao entrar: só um aparece por vez, na ordem de prioridade abaixo.
// Cada aviso diz se quer aparecer agora (`wants`). O primeiro da ordem que quer é o ativo, e os de baixo esperam
// ele fechar. Avisos novos entram na lista, no lugar que a prioridade deles pede.

export const ENTRY_PROMPT_ORDER = ['room-invite', 'album-grants', 'patch-notes', 'tutorial-invite'] as const;

export type EntryPromptId = (typeof ENTRY_PROMPT_ORDER)[number];

import { useSyncExternalStore } from 'react';

/** Qual aviso mostrar agora, ou null. `wants[id]` é true enquanto aquele aviso tem algo a mostrar. */
export function activeEntryPrompt(wants: Partial<Record<EntryPromptId, boolean>>): EntryPromptId | null {
  return ENTRY_PROMPT_ORDER.find(id => wants[id]) ?? null;
}

// Estado compartilhado entre os avisos: cada um declara se quer aparecer (setEntryPromptWant) e só mostra o modal
// quando useActiveEntryPrompt() devolve o id dele. Ao desmontar, o aviso declara false.
const currentWants: Partial<Record<EntryPromptId, boolean>> = {};
const listeners = new Set<() => void>();
let active: EntryPromptId | null = null;

export function setEntryPromptWant(id: EntryPromptId, want: boolean): void {
  if (Boolean(currentWants[id]) === want) return;
  currentWants[id] = want;
  const next = activeEntryPrompt(currentWants);
  if (next === active) return;
  active = next;
  listeners.forEach(listener => listener());
}

export function useActiveEntryPrompt(): EntryPromptId | null {
  return useSyncExternalStore(
    listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => active,
    () => null,
  );
}

// "Já viu" por id, local ao aparelho (localStorage via storage.ts). `scope` é o id da conta ou 'visitante'.
// Serve para avisos de uma vez só e para marcas como "Atualizado": guarde um id novo quando o conteúdo mudar.
import { getStorageItem, setStorageItem } from './storage';

const seenKey = (scope: string) => `ucl_immortals_seen_${scope}`;

export function hasSeen(scope: string, id: string): boolean {
  return readSeen(scope).includes(id);
}

export function markSeen(scope: string, id: string): void {
  const seen = readSeen(scope);
  if (!seen.includes(id)) setStorageItem(seenKey(scope), JSON.stringify([...seen, id]));
}

function readSeen(scope: string): string[] {
  try {
    const parsed: unknown = JSON.parse(getStorageItem(seenKey(scope)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
