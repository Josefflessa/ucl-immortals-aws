// Novidades: aviso ao entrar, só para versão com destaque, no máximo um por dia e um por versão, só no Início
// e depois dos avisos que já existem (convite de sala, concessões do álbum), pela fila de client/src/lib/entryPrompts.ts.

import { useEffect, useState } from 'react';
import { PATCH_NOTES } from '@shared/patchNotes';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { setEntryPromptWant, useActiveEntryPrompt } from '../../lib/entryPrompts';
import { GUEST_SCOPE, markPatchNotesSeen, markPromptShown, pendingHighlight, promptShownToday, usePatchNotesUnseen } from '../../lib/patchNotesSeen';
import NovidadesDestaqueModal from './NovidadesDestaqueModal';

export default function NovidadesPrompt() {
  const { state, dispatch } = useGame();
  const { account, loading } = useAccount();
  const scope = account?.id ?? GUEST_SCOPE;
  const highlight = pendingHighlight(usePatchNotesUnseen(scope, account?.createdAt));
  const [shownId, setShownId] = useState<string | null>(null);
  const eligible = !loading && state.phase === 'menu' && !state.roomCode && Boolean(highlight) && (shownId !== null || !promptShownToday(scope));
  const isActive = useActiveEntryPrompt() === 'patch-notes';

  useEffect(() => {
    setEntryPromptWant('patch-notes', eligible);
    return () => setEntryPromptWant('patch-notes', false);
  }, [eligible]);

  // Aparece uma vez: o dia fica marcado já na abertura, então recarregar a página não repete.
  useEffect(() => {
    if (isActive && highlight && shownId === null) { setShownId(highlight.id); markPromptShown(scope); }
  }, [isActive, highlight, shownId, scope]);

  const shown = shownId ? PATCH_NOTES.find(version => version.id === shownId) ?? null : null;
  const close = () => { setShownId(null); markPatchNotesSeen(scope); };
  return (
    <NovidadesDestaqueModal
      version={shown}
      onClose={close}
      onSeeAll={() => { close(); dispatch({ type: 'SET_PHASE', phase: 'novidades' }); }}
    />
  );
}
