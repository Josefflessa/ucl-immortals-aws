// The rewards the album just granted for a finished campaign. Shown when returning to the home menu.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LoaderCircle, Package } from 'lucide-react';
import { parseItemKey, type AlbumItemKey } from '@shared/game/album';
import { Button, GameModal } from '../../design-system';
import { useAlbum, type ItemGrant } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { groupKeys, itemColor, itemLabel } from './albumData';
import { CoinAmount, ItemArt } from './AlbumPieces';
import AlbumPackOpening from './AlbumPackOpening';
import { setEntryPromptWant } from '../../lib/entryPrompts';
import { isCustomReportReturnToMenu } from './albumGrantPromptState';

function headline(grants: readonly ItemGrant[]): string {
  const titles = grants.filter(grant => grant.source === 'campaign' && grant.key.startsWith('pack:')).length;
  return titles > 0 ? 'RECOMPENSAS DO TÍTULO' : 'RECOMPENSAS DA CAMPANHA';
}

export default function AlbumGrantsPrompt() {
  const { album, pendingGrants, dismissGrants, refresh } = useAlbum();
  const { account } = useAccount();
  const { state } = useGame();
  const accountId = account?.id;
  const [opening, setOpening] = useState<AlbumItemKey[] | null>(null);
  const previousPhase = useRef(state.phase);
  const previousWasCustom = useRef(Boolean(state.ruleSet));
  const rewardsReady = useRef(Boolean(album) && pendingGrants.length > 0);
  const [awaitingCampaignRewards, setAwaitingCampaignRewards] = useState(false);
  const [suppressPromptAfterCustomReport, setSuppressPromptAfterCustomReport] = useState(false);
  rewardsReady.current = Boolean(album) && pendingGrants.length > 0;

  // Sync on return so campaign rewards arrive without opening the Album. The save may still be
  // finishing when the player leaves the report, so retry once if the first sync finds nothing.
  useLayoutEffect(() => {
    const enteredMenu = state.phase === 'menu' && previousPhase.current !== 'menu';
    const returnedFromReport = enteredMenu && previousPhase.current === 'report';
    const customReportReturn = isCustomReportReturnToMenu(state.phase, previousPhase.current, previousWasCustom.current);
    previousPhase.current = state.phase;
    previousWasCustom.current = Boolean(state.ruleSet);
    if (state.phase !== 'menu') {
      setSuppressPromptAfterCustomReport(false);
      return;
    }
    if (!enteredMenu) return;
    setSuppressPromptAfterCustomReport(customReportReturn);
    if (customReportReturn) {
      setAwaitingCampaignRewards(false);
      void refresh();
      return;
    }
    if (accountId && returnedFromReport && !rewardsReady.current) setAwaitingCampaignRewards(true);
    let cancelled = false;
    let retry: number | undefined;
    let maxWait: number | undefined;
    if (accountId && returnedFromReport && !rewardsReady.current) {
      maxWait = window.setTimeout(() => setAwaitingCampaignRewards(false), 10_000);
    }
    void refresh().then(() => {
      if (cancelled) return;
      if (rewardsReady.current) {
        setAwaitingCampaignRewards(false);
        return;
      }
      retry = window.setTimeout(() => {
        if (rewardsReady.current) {
          setAwaitingCampaignRewards(false);
          return;
        }
        void refresh().finally(() => {
          if (!cancelled) setAwaitingCampaignRewards(false);
        });
      }, 2_500);
    });
    return () => {
      cancelled = true;
      if (retry !== undefined) window.clearTimeout(retry);
      if (maxWait !== undefined) window.clearTimeout(maxWait);
    };
  }, [accountId, refresh, state.phase, state.ruleSet]);

  useEffect(() => {
    if (album && pendingGrants.length > 0) setAwaitingCampaignRewards(false);
  }, [album, pendingGrants.length]);

  // Fila dos avisos de entrada (lib/entryPrompts): as Novidades esperam estas recompensas fecharem.
  const wantsPrompt = !suppressPromptAfterCustomReport && (Boolean(opening) || (state.phase === 'menu' && (
    awaitingCampaignRewards || (Boolean(album) && pendingGrants.length > 0)
  )));
  useEffect(() => {
    setEntryPromptWant('album-grants', wantsPrompt);
    return () => setEntryPromptWant('album-grants', false);
  }, [wantsPrompt]);

  if (opening) {
    return <AlbumPackOpening items={opening} onClose={() => setOpening(null)} />;
  }
  const ready = Boolean(album) && pendingGrants.length > 0;
  const waiting = awaitingCampaignRewards && !ready;
  if (state.phase !== 'menu' || suppressPromptAfterCustomReport || (!waiting && !ready)) return null;

  const title = headline(pendingGrants);
  const coinsAwarded = pendingGrants.reduce((sum, grant) => sum + (grant.coinsAwarded ?? 0), 0);
  // Only what is still in the inventory can be opened (another tab may have opened it already).
  const left = { ...album?.inventory };
  const keys = pendingGrants.map(grant => grant.key).filter(key => {
    if ((left[key] ?? 0) <= 0) return false;
    left[key] = (left[key] ?? 0) - 1;
    return true;
  });
  const grouped = groupKeys(pendingGrants.map(grant => grant.key));

  return (
    <GameModal
      open
      onOpenChange={open => { if (!open) { if (waiting) setAwaitingCampaignRewards(false); else dismissGrants(); } }}
      title={waiting ? 'Preparando recompensas' : title}
      icon={waiting ? <Package /> : undefined}
      closeLabel={waiting ? 'Continuar sem aguardar' : 'Guardar no Inventário'}
      footer={!waiting ? (
        <div className="grid w-full gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
          <Button intent="ghost" onClick={dismissGrants} className="w-full">Guardar no Inventário</Button>
          <Button intent="primary" disabled={keys.length === 0} onClick={() => { setOpening(keys); dismissGrants(); }} className="w-full sm:min-w-44">
            <Package size={16} aria-hidden="true" /> Abrir agora
          </Button>
        </div>
      ) : undefined}
    >
      {waiting ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center" role="status" aria-live="polite" aria-busy="true">
          <LoaderCircle size={24} className="animate-spin text-[var(--ui-brand-strong)]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--ui-text-soft)]">Buscando as recompensas da competição…</p>
        </div>
      ) : <div className="space-y-3">
        {coinsAwarded > 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-3">
            <div className="min-w-0">
              <div className="text-caption font-black tracking-kicker text-[var(--ui-text-faint)]">MOEDAS RECEBIDAS</div>
              <div className="mt-0.5 text-xs text-[var(--ui-text-muted)]">Adicionadas ao seu saldo</div>
            </div>
            <CoinAmount value={coinsAwarded} size={17} className="shrink-0 text-lg text-[var(--ui-brand-strong)]" />
          </div>
        ) : null}
        {grouped.length > 0 ? (
          <section className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-inset)] p-3 sm:p-4" aria-label="Itens recebidos">
            <div className="mb-2 text-caption font-black tracking-kicker text-[var(--ui-text-faint)]">ITENS ADICIONADOS AO ÁLBUM</div>
            <div className="space-y-2">
              {grouped.map(([key, count]) => (
                <div key={key} className="flex min-h-[96px] items-center gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 py-2 sm:gap-4 sm:px-3">
                  <div className="flex h-20 w-24 shrink-0 items-center justify-center">
                    <ItemArt itemKey={key} height={parseItemKey(key)?.kind === 'pack' ? 80 : 120} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[var(--ui-text)]">{itemLabel(key)}</div>
                    <div className="mt-1 text-xs text-[var(--ui-text-muted)]">Guardado no Inventário</div>
                  </div>
                  <span className="flex h-8 w-10 shrink-0 items-center justify-center">
                    {count > 1 ? <span className="rounded-full border border-black/40 px-2 py-1 text-xs font-bold text-[#0B0C12]" style={{ background: itemColor(key) }}>×{count}</span> : null}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>}
    </GameModal>
  );
}
