// Novidades: o que a conta (ou o visitante) já viu, guardado só neste aparelho (localStorage via storage.ts).
// Chave por conta ou 'visitante'. Em outro aparelho o ponto e o aviso aparecem uma vez de novo.
// O que vale como visto é a lista de itens (patchNoteItemKey), não só o id da versão: um item somado a uma versão que a pessoa já tinha
// visto volta a contar como novidade (e a mudança de formato fez todo mundo ver a versão atual uma vez, de propósito).

import { useMemo, useSyncExternalStore } from 'react';
import { PATCH_NOTES, type PatchNoteVersion } from '@shared/patchNotes';
import { allPatchNoteKeys, unseenVersions } from '../components/novidades/patchNotesView';
import { getStorageItem, setStorageItem } from './storage';

export const GUEST_SCOPE = 'visitante';
const NEW_ACCOUNT_MS = 24 * 3600_000;
const seenKey = (scope: string) => `ucl_immortals_novidades_v2_${scope}`;
const promptKey = (scope: string) => `ucl_immortals_novidades_aviso_${scope}`;
const listeners = new Set<() => void>();
let version = 0;
const notify = () => { version += 1; listeners.forEach(listener => listener()); };

/** O aviso ao entrar abre só para uma versão com destaque que ainda tem item por ver. */
export function pendingHighlight(unseen: readonly PatchNoteVersion[]): PatchNoteVersion | null {
  return unseen.find(entry => entry.destaque) ?? null;
}

/** Conta criada há pouco não recebe versões antigas: tudo o que já existia conta como visto. */
function isNewAccount(createdAt: number | undefined): boolean {
  return typeof createdAt === 'number' && Date.now() - createdAt < NEW_ACCOUNT_MS;
}

function readSeen(scope: string): Set<string> | null {
  const raw = getStorageItem(seenKey(scope));
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((key): key is string => typeof key === 'string')) : null;
  } catch {
    return null;
  }
}

/** Os itens que a conta já viu. Nulo quando nada foi guardado (uma conta nova conta tudo o que já existia como visto). */
export function seenPatchNoteKeys(scope: string, createdAt?: number): ReadonlySet<string> | null {
  const stored = readSeen(scope);
  if (stored) return stored;
  if (!isNewAccount(createdAt)) return null;
  // Conta nova: grava a base já na primeira leitura, senão as versões antigas voltariam a aparecer depois de 24 horas.
  const base = allPatchNoteKeys(PATCH_NOTES);
  setStorageItem(seenKey(scope), JSON.stringify(base));
  return new Set(base);
}

export function markPatchNotesSeen(scope: string): void {
  const keys = allPatchNoteKeys(PATCH_NOTES);
  const current = readSeen(scope);
  if (current && keys.every(key => current.has(key))) return;
  setStorageItem(seenKey(scope), JSON.stringify(keys));
  notify();
}

const today = () => new Date().toLocaleDateString('sv');
export const promptShownToday = (scope: string): boolean => getStorageItem(promptKey(scope)) === today();
export function markPromptShown(scope: string): void { setStorageItem(promptKey(scope), today()); notify(); }

/** Os itens vistos, atualizando sozinho quando algo é marcado como visto. */
export function usePatchNotesSeen(scope: string, createdAt?: number): ReadonlySet<string> | null {
  const stamp = useSyncExternalStore(
    listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => version,
    () => 0,
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => seenPatchNoteKeys(scope, createdAt), [scope, createdAt, stamp]);
}

/** Versões com item ainda não visto (da mais nova para a mais antiga). */
export function usePatchNotesUnseen(scope: string, createdAt?: number): PatchNoteVersion[] {
  const seen = usePatchNotesSeen(scope, createdAt);
  return useMemo(() => unseenVersions(PATCH_NOTES, seen), [seen]);
}
