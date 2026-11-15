// Novidades: o que a conta (ou o visitante) já viu, guardado só neste aparelho (localStorage via storage.ts).
// Chave por conta ou 'visitante'. Em outro aparelho o ponto e o aviso aparecem uma vez de novo.

import { useSyncExternalStore } from 'react';
import { PATCH_NOTES, type PatchNoteVersion } from '@shared/patchNotes';
import { unseenVersions } from '../components/novidades/patchNotesView';
import { getStorageItem, setStorageItem } from './storage';

export const GUEST_SCOPE = 'visitante';
const NEW_ACCOUNT_MS = 24 * 3600_000;
const seenKey = (scope: string) => `ucl_immortals_novidades_${scope}`;
const promptKey = (scope: string) => `ucl_immortals_novidades_aviso_${scope}`;
const listeners = new Set<() => void>();
let version = 0;
const notify = () => { version += 1; listeners.forEach(listener => listener()); };

/** O aviso ao entrar abre só para uma versão com destaque ainda não vista. */
export function pendingHighlight(unseen: readonly PatchNoteVersion[]): PatchNoteVersion | null {
  return unseen.find(entry => entry.destaque) ?? null;
}

/** Conta criada há pouco não recebe versões antigas: tudo o que já existia conta como visto. */
function isNewAccount(createdAt: number | undefined): boolean {
  return typeof createdAt === 'number' && Date.now() - createdAt < NEW_ACCOUNT_MS;
}

export function lastSeenPatchNote(scope: string, createdAt?: number): string | null {
  return getStorageItem(seenKey(scope)) ?? (isNewAccount(createdAt) ? PATCH_NOTES[0]?.id ?? null : null);
}

export function markPatchNotesSeen(scope: string): void {
  const latest = PATCH_NOTES[0]?.id;
  if (!latest || getStorageItem(seenKey(scope)) === latest) return;
  setStorageItem(seenKey(scope), latest);
  notify();
}

const today = () => new Date().toLocaleDateString('sv');
export const promptShownToday = (scope: string): boolean => getStorageItem(promptKey(scope)) === today();
export function markPromptShown(scope: string): void { setStorageItem(promptKey(scope), today()); notify(); }

/** Versões ainda não vistas (da mais nova para a mais antiga). Atualiza sozinho quando algo é marcado como visto. */
export function usePatchNotesUnseen(scope: string, createdAt?: number): PatchNoteVersion[] {
  useSyncExternalStore(
    listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => version,
    () => 0,
  );
  // Conta nova: grava a base já na primeira leitura, senão as versões antigas voltariam a aparecer depois de 24 horas.
  if (isNewAccount(createdAt) && getStorageItem(seenKey(scope)) === null) setStorageItem(seenKey(scope), PATCH_NOTES[0]?.id ?? '');
  return unseenVersions(PATCH_NOTES, lastSeenPatchNote(scope, createdAt));
}
