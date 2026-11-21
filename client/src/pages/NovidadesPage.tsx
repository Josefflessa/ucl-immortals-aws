// Novidades: o histórico das versões do jogo. Serve a quem tem conta e a quem não tem (não há dado pessoal).
// Ao abrir, tudo passa a contar como visto, mas as versões novas continuam marcadas nesta visita.

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { inventoryItem, isOpenableItem, type InventoryGrant } from '@shared/game/inventory';
import { PATCH_NOTES, type PatchNoteItem, type PatchNoteTarget } from '@shared/patchNotes';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import NovidadesPanel from '../components/novidades/NovidadesPanel';
import { ItemArt } from '../components/album/AlbumPieces';
import type { ClaimState } from '../components/novidades/NovidadesParts';
import { rewardInventorySection } from '../components/novidades/patchNotesView';
import { GUEST_SCOPE, markPatchNotesSeen, usePatchNotesUnseen } from '../lib/patchNotesSeen';
import { AppShell, Button, GameModal, ModalActions, PageContainer, SectionHeader } from '../design-system';

export default function NovidadesPage() {
  const { dispatch } = useGame();
  const { account } = useAccount();
  const scope = account?.id ?? GUEST_SCOPE;
  const unseen = usePatchNotesUnseen(scope, account?.createdAt);
  // Guarda o que estava por ver ao abrir: marcar como visto não pode apagar os pontos desta visita.
  const unseenAtOpen = useRef(unseen);
  const unseenIds = useMemo(() => new Set(unseenAtOpen.current.map(version => version.id)), []);
  useEffect(() => { markPatchNotesSeen(scope); }, [scope]);

  // Resgates: uma leitura ao abrir (só com conta) e uma escrita por resgate.
  const accountId = account?.id ?? null;
  const [claimed, setClaimed] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<string | null>(null);
  const [rewards, setRewards] = useState<readonly InventoryGrant[] | null>(null);
  useEffect(() => {
    if (!accountId) { setClaimed(new Set()); return; }
    let alive = true;
    void fetch('/api/account/patch-claims', { credentials: 'include' })
      .then(response => response.ok ? response.json() as Promise<{ claimed?: string[] }> : null)
      .then(value => { if (alive && value?.claimed) setClaimed(new Set(value.claimed)); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [accountId]);

  const claim = async (versionId: string, item: PatchNoteItem) => {
    const key = `${versionId}:${item.id}`;
    setPending(key);
    try {
      const response = await fetch('/api/account/patch-notes/claim', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ versionId, itemId: item.id }),
      });
      if (!response.ok) throw new Error('claim_failed');
      const result = await response.json() as { claimed?: boolean };
      setClaimed(current => new Set(current).add(key));
      if (result.claimed) setRewards(item.resgate ?? []);
      else toast.info('Você já resgatou este item.');
    } catch {
      toast.error('Não foi possível resgatar agora. Tente de novo.');
    } finally {
      setPending(null);
    }
  };
  const claims: ClaimState = { claimed, onClaim: accountId ? claim : undefined, pending };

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
        <NovidadesPanel versions={PATCH_NOTES} unseenIds={unseenIds} onOpen={account ? open : undefined} claims={claims} />
      </PageContainer>
      <GameModal
        open={rewards !== null}
        onOpenChange={open => { if (!open) setRewards(null); }}
        title="Recompensas resgatadas"
        subtitle="Guardadas no Inventário"
        tone="brand"
        footer={<ModalActions><Button intent="ghost" onClick={() => setRewards(null)}>Fechar</Button><Button intent="primary" onClick={() => { dispatch({ type: 'OPEN_INVENTORY', section: rewardInventorySection(rewards ?? []) }); setRewards(null); }}>Ver Inventário</Button></ModalActions>}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rewards?.map(({ key, quantity }) => {
            const item = inventoryItem(key);
            return (
              <div key={key} className="flex min-w-0 flex-col items-center gap-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3 text-center">
                <div className="flex h-20 items-center justify-center">
                  {isOpenableItem(key) ? <ItemArt itemKey={key} height={76} /> : item?.icon ? <img src={item.icon} alt="" className="size-20 object-contain" /> : <span className="text-xl font-bold text-[var(--ui-brand-strong)]">{item?.name.slice(0, 1) ?? '?'}</span>}
                </div>
                <span className="text-sm font-bold text-[var(--ui-text)]">{item?.name ?? key}</span>
                <span className="rounded-full bg-[var(--ui-surface-2)] px-2.5 py-0.5 text-sm font-bold tabular-nums text-[var(--ui-text)]">×{quantity.toLocaleString('pt-BR')}</span>
              </div>
            );
          })}
        </div>
      </GameModal>
    </AppShell>
  );
}
