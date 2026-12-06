// Novidades: aviso ao entrar, só para versão com destaque, no máximo um por dia e um por versão, só no Início
// e depois dos avisos que já existem (convite de sala, concessões do álbum), pela fila de client/src/lib/entryPrompts.ts.

import { useEffect, useState } from 'react';
import { PATCH_NOTES } from '@shared/patchNotes';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { setEntryPromptWant, useActiveEntryPrompt } from '../../lib/entryPrompts';
import { GUEST_SCOPE, markPatchNotesSeen, markPromptShown, pendingHighlight, promptShownToday, usePatchNotesSeen } from '../../lib/patchNotesSeen';
import { unseenItems, unseenVersions } from './patchNotesView';
import NovidadesDestaqueModal from './NovidadesDestaqueModal';

export default function NovidadesPrompt() {
  const { state, dispatch } = useGame();
  const { account, loading } = useAccount();
  const scope = account?.id ?? GUEST_SCOPE;
  const seen = usePatchNotesSeen(scope, account?.createdAt);
  const highlight = pendingHighlight(unseenVersions(PATCH_NOTES, seen));
  const [shownId, setShownId] = useState<string | null>(null);
  // O que o aviso mostra fica congelado quando ele abre: o que já foi visto antes (se a versão já tinha sido aberta) e o que é novo.
  const [shownItems, setShownItems] = useState<{ news: ReturnType<typeof unseenItems>; updated: boolean }>({ news: [], updated: false });
  const eligible = !loading && state.phase === 'menu' && !state.roomCode && Boolean(highlight) && (shownId !== null || !promptShownToday(scope));
  const isActive = useActiveEntryPrompt() === 'patch-notes';

  useEffect(() => {
    setEntryPromptWant('patch-notes', eligible);
    return () => setEntryPromptWant('patch-notes', false);
  }, [eligible]);

  // Aparece uma vez: o dia fica marcado já na abertura, então recarregar a página não repete.
  useEffect(() => {
    if (isActive && highlight && shownId === null) {
      const news = unseenItems(highlight, seen);
      setShownItems({ news, updated: news.length < highlight.itens.length });
      setShownId(highlight.id);
      markPromptShown(scope);
    }
  }, [isActive, highlight, shownId, scope, seen]);

  const shown = shownId ? PATCH_NOTES.find(version => version.id === shownId) ?? null : null;
  const close = () => { setShownId(null); markPatchNotesSeen(scope); };
  return (
    <NovidadesDestaqueModal
      version={shown}
      items={shownItems.news}
      updated={shownItems.updated}
      onClose={close}
      onSeeAll={() => { close(); dispatch({ type: 'SET_PHASE', phase: 'novidades' }); }}
    />
  );
}
