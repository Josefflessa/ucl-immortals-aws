// UCL Immortals — the season screen: the season banner, the pass (free and Imortal tracks, filled by the
// season missions) and the prizes of the ranking's top 10. Reached from the home strip and the ranking.

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useGame } from '../contexts/GameContext';
import { useAccount, type SeasonRewardEntry } from '../contexts/AccountContext';
import { currentSeason, SEASON_THEMES } from '@shared/game/seasons';
import { seasonPassFor } from '@shared/game/seasonPass';
import { SEASON_MISSIONS_FIRST_SEASON } from '@shared/game/seasonMissions';
import { useSeasonPass } from '../lib/seasonPass';
import SeasonBanner from '../components/season/SeasonBanner';
import SeasonPassTrack, { type PassPreviewTarget } from '../components/season/SeasonPassTrack';
import PassRewardPreview from '../components/season/PassRewardPreview';
import PassHighlights, { passHighlights } from '../components/season/PassHighlights';
import { passRewardLabel } from '../components/season/PassRewardArt';
import { SeasonSelect } from '../components/account/SeasonPanel';
import SeasonPrizes from '../components/season/SeasonPrizes';
import SeasonMissionsPanel from '../components/season/SeasonMissionsPanel';
import ImortalOffer from '../components/season/ImortalOffer';
import SeasonBackdrop from '../components/season/SeasonBackdrop';
import { CoinAmount } from '../components/album/AlbumPieces';
import { AppShell, Button, ConfirmDialog, PageContainer, SectionHeader, Skeleton, SplitLayout, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';

type SeasonTab = 'pass' | 'missions' | 'prizes';

function PassSummary({ level, levels, xp, levelXp, mainLevels, nextReward }: { level: number; levels: number; xp: number; levelXp: number; mainLevels: number; nextReward: string | null }) {
  const maxed = level >= levels;
  const into = maxed ? levelXp : xp % levelXp;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
      <span className="sp-ring" style={{ '--p': (into / levelXp) * 100 } as React.CSSProperties} role="img" aria-label={`Nível ${level}, ${Math.round((into / levelXp) * 100)}% do próximo`}>
        <span className="sp-ring__level">{level}</span>
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-display text-xl leading-none text-[var(--ui-text)]">{maxed ? 'Passe completo' : level >= mainLevels ? 'Níveis bônus' : `Nível ${level}`}</p>
        <p className="text-sm font-semibold tabular-nums text-[var(--ui-text-soft)]">{maxed ? `${xp.toLocaleString('pt-BR')} XP` : `${into} de ${levelXp} XP para o nível ${level + 1}`}</p>
        {nextReward ? <p className="text-xs leading-snug text-[var(--ui-text-muted)]">Próximo destaque: <span className="font-semibold text-[var(--ui-brand-strong)]">{nextReward}</span></p> : null}
      </div>
    </div>
  );
}

export default function SeasonPage() {
  const { state: gameState, dispatch } = useGame();
  const { account, loading, getSeasonStanding } = useAccount();
  const accountId = account?.id ?? null;
  const [season, setSeason] = useState(() => currentSeason());
  const [tab, setTab] = useState<SeasonTab>(gameState.patchNoteTarget === 'temporada-missoes' ? 'missions' : 'pass');
  const [confirmBuy, setConfirmBuy] = useState(false);
  const [preview, setPreview] = useState<PassPreviewTarget | null>(null);
  const [reward, setReward] = useState<SeasonRewardEntry | null>(null);
  const pass = seasonPassFor(season);
  const hasPass = season >= SEASON_MISSIONS_FIRST_SEASON && pass !== null;
  const { state, none, error, busy, reload, buyPremium, claim } = useSeasonPass(season, Boolean(accountId) && hasPass);

  // The season belongs to an account (the pass, the missions and the prizes).
  useEffect(() => {
    if (!loading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [accountId, dispatch, loading]);

  // A season without a pass only has the prizes.
  useEffect(() => { if (!hasPass) setTab('prizes'); else setTab(gameState.patchNoteTarget === 'temporada-missoes' ? 'missions' : 'pass'); }, [hasPass, season, gameState.patchNoteTarget]);

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    setReward(null);
    void getSeasonStanding(season).then(standing => { if (active) setReward(standing.reward ?? null); }).catch(() => { /* the prizes still show */ });
    return () => { active = false; };
  }, [accountId, getSeasonStanding, season]);

  const collect = async (track: 'free' | 'premium', level: number) => {
    try {
      const earned = await claim(track, level);
      toast.success(`${passRewardLabel(earned)} resgatado!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível resgatar.');
    }
  };

  const claimableCount = state && pass
    ? (['free', 'premium'] as const).reduce((total, track) => total + Array.from({ length: Math.min(state.level, pass.levels) }, (_, i) => i + 1)
      .filter(level => !state.claims.some(claimEntry => claimEntry.track === track && claimEntry.level === level) && (track === 'free' || state.premium)).length, 0)
    : 0;

  const collectAll = async () => {
    if (!state || !pass) return;
    for (const track of ['free', 'premium'] as const) {
      if (track === 'premium' && !state.premium) continue;
      for (let level = 1; level <= Math.min(state.level, pass.levels); level += 1) {
        if (state.claims.some(entry => entry.track === track && entry.level === level)) continue;
        try { await claim(track, level); } catch { return; }
      }
    }
    toast.success('Recompensas resgatadas!');
  };

  const purchase = async () => {
    try {
      await buyPremium();
      toast.success('Trilha Premium liberada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível comprar.');
    }
  };

  const theme = SEASON_THEMES[season];
  const nextHighlight = state && pass ? passHighlights(pass).find(entry => entry.level > state.level) : undefined;
  const ended = season < currentSeason();

  return (
    <AppShell>
      <SeasonBackdrop season={season} />
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader title="Temporada" actions={<SeasonSelect season={season} onChange={setSeason} />} />
        <SeasonBanner season={season} />

        <Tabs value={tab} onValueChange={value => setTab(value as SeasonTab)}>
          <TabList aria-label="Seções da temporada" className="ui-tabs--equal">
            {hasPass ? <Tab value="pass">Passe</Tab> : null}
            {hasPass ? <Tab value="missions">Missões</Tab> : null}
            <Tab value="prizes">Prêmios</Tab>
          </TabList>

          <TabPanel value="pass" className="space-y-4 pt-4">
            {error && !state ? (
              <StatusBanner tone="danger" title="Não foi possível carregar o passe">
                {error}{' '}<Button type="button" intent="ghost" onClick={() => { void reload(); }} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button>
              </StatusBanner>
            ) : !state || !pass ? (
              none ? null : <div className="space-y-3 xl:grid xl:grid-cols-[var(--ui-rail-w,380px)_minmax(0,1fr)] xl:items-start xl:gap-6 xl:space-y-0" aria-label="Carregando o passe"><Skeleton className="h-[72px] w-full rounded-2xl xl:h-[260px]" /><Skeleton className="h-[320px] w-full rounded-2xl xl:h-[520px]" /></div>
            ) : (
              /* PC: resumo, oferta e exclusivos ficam numa lateral fixa e a trilha ocupa o resto. Abaixo de 1280px empilha como antes. */
              <SplitLayout railLeft aside={(
                <div className="space-y-4 xl:max-h-[calc(100vh-128px)] xl:overflow-y-auto xl:pr-1">
                  <PassSummary level={state.level} levels={pass.levels} xp={state.xp} levelXp={pass.levelXp} mainLevels={pass.mainLevels} nextReward={nextHighlight ? `${passRewardLabel(nextHighlight.reward)} (nível ${nextHighlight.level})` : null} />

                  {!state.premium && !ended ? <ImortalOffer pass={pass} seasonName={theme?.name ?? 'temporada'} busy={busy} onBuy={() => setConfirmBuy(true)} /> : null}

                  <section className="space-y-2" aria-label="Destaques da temporada">
                    <h3 className="text-label font-black uppercase tracking-widest text-[var(--ui-text-soft)]">Exclusivos da temporada</h3>
                    <PassHighlights pass={pass} state={state} onPreview={setPreview} />
                  </section>
                </div>
              )}>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-label font-black uppercase tracking-widest text-[var(--ui-text-soft)]">Trilhas</h3>
                  <div className="flex items-center gap-2">
                    {state.level > 0 ? (
                      <Button type="button" intent="ghost" onClick={() => document.getElementById(`pass-level-${state.level}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="min-h-9 px-3 text-xs">Meu nível</Button>
                    ) : null}
                    {claimableCount > 0 ? (
                      <Button type="button" intent="primary" onClick={() => { void collectAll(); }} disabled={busy} className="min-h-9 px-3 text-xs">Resgatar tudo ({claimableCount})</Button>
                    ) : null}
                  </div>
                </div>

                <SeasonPassTrack pass={pass} state={state} busy={busy} onClaim={(track, level) => { void collect(track, level); }} onPreview={setPreview} />
              </div>
              </SplitLayout>
            )}
          </TabPanel>

          <TabPanel value="missions" className="pt-4">
            {error && !state ? (
              <StatusBanner tone="danger" title="Não foi possível carregar as missões">
                {error}{' '}<Button type="button" intent="ghost" onClick={() => { void reload(); }} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button>
              </StatusBanner>
            ) : !state ? (
              none ? null : <div className="space-y-3" aria-label="Carregando as missões"><Skeleton className="h-[220px] w-full rounded-2xl" /><Skeleton className="h-[220px] w-full rounded-2xl" /></div>
            ) : <SeasonMissionsPanel state={state} />}
          </TabPanel>

          <TabPanel value="prizes" className="space-y-5 pt-4">
            <SeasonPrizes season={season} reward={reward} onClaimed={setReward} />
          </TabPanel>
        </Tabs>

        <PassRewardPreview reward={preview?.reward ?? null} level={preview?.level ?? 0} imortal={preview?.imortal ?? false} onClose={() => setPreview(null)} />

        <ConfirmDialog
          open={confirmBuy}
          onOpenChange={setConfirmBuy}
          intent="primary"
          title="Comprar a trilha Premium?"
          description={pass ? <span className="flex flex-wrap items-center gap-x-2">Custa <CoinAmount value={pass.premiumPrice} size={14} /> e vale só para esta temporada.</span> : null}
          confirmLabel="Comprar"
          onConfirm={() => { void purchase(); }}
        />
      </PageContainer>
    </AppShell>
  );
}
