// Novidades: o histórico das versões do jogo. Serve a quem tem conta e a quem não tem (não há dado pessoal).
// Ao abrir, tudo passa a contar como visto, mas as versões novas continuam marcadas nesta visita.

import { useEffect, useMemo, useRef } from 'react';
import { PATCH_NOTES, type PatchNoteTarget } from '@shared/patchNotes';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import NovidadesPanel from '../components/novidades/NovidadesPanel';
import { GUEST_SCOPE, markPatchNotesSeen, usePatchNotesUnseen } from '../lib/patchNotesSeen';
import { AppShell, PageContainer, SectionHeader } from '../design-system';

export default function NovidadesPage() {
  const { dispatch } = useGame();
  const { account } = useAccount();
  const scope = account?.id ?? GUEST_SCOPE;
  const unseen = usePatchNotesUnseen(scope, account?.createdAt);
  // Guarda o que estava por ver ao abrir: marcar como visto não pode apagar os pontos desta visita.
  const unseenAtOpen = useRef(unseen);
  const unseenIds = useMemo(() => new Set(unseenAtOpen.current.map(version => version.id)), []);
  useEffect(() => { markPatchNotesSeen(scope); }, [scope]);

  const open = (target: PatchNoteTarget) => {
    switch (target) {
      case 'album': return dispatch({ type: 'SET_PHASE', phase: 'album' });
      case 'loja': return dispatch({ type: 'SET_PHASE', phase: 'store' });
      case 'eventos': return dispatch({ type: 'SET_PHASE', phase: 'events' });
      case 'mini-eventos': return dispatch({ type: 'SET_PHASE', phase: 'mini_events' });
      case 'conquistas': return dispatch({ type: 'SET_PHASE', phase: 'achievements' });
      case 'temporada': return dispatch({ type: 'SET_PHASE', phase: 'season' });
      case 'inventario': return dispatch({ type: 'OPEN_INVENTORY' });
      case 'perfil': return dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'profile' });
      case 'ranking': return dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'records' });
      case 'amigos': return dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'friends' });
      case 'guia': return dispatch({ type: 'SET_PHASE', phase: 'como_jogar' });
    }
  };

  return (
    <AppShell>
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader title="Novidades" />
        {/* Quem não tem conta lê as notas, mas os botões "Abrir" levam a áreas que pedem conta. */}
        <NovidadesPanel versions={PATCH_NOTES} unseenIds={unseenIds} onOpen={account ? open : undefined} />
      </PageContainer>
    </AppShell>
  );
}
