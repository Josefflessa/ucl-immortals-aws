// UCL Immortals — Modo Sobrevivência (Modo Personalizado solo). Nada salvo no perfil; só o recorde fica neste aparelho.
import { useMemo, useRef, useState } from 'react';
import { Flame, Heart, HeartPulse, Play, RotateCcw, Shield, Skull, Sparkles, Swords } from 'lucide-react';
import { FORMATIONS, COACHES, getTacticById } from '@shared/game/gameData';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf, type HalftimeSnapshot, type MatchResult, type Team } from '@shared/game/gameEngine';
import { BOSSES, DEFAULT_SURVIVAL_CONFIG, applySurvivalReward, generateSurvivalOpponent, generateSurvivalRewards, newSurvivalRun, survivalAct, survivalLifeCost, survivalMatchCredits, survivalRerollCost, survivalRunAddRelic, survivalRunAfterMatch, survivalRunAfterQuiet, survivalScore, type SurvivalRewardOption, type SurvivalRun, type SurvivalWaveInfo } from '@shared/game/survival';
import { BOSS_RELIC_RARITIES, ELITE_RELIC_RARITIES, RELICS, REST_TRAIN_BOOST, SURVIVAL_EVENTS, applyRelics, boostXI, hasRelic, isCombat, marketStock, pickRelics, relicPrice, resolveEventOption, type NodeKind, type Relic, type StatBoost, type SurvivalEvent } from '@shared/game/survivalRoguelike';
import { botPoolFor } from '@shared/game/ruleset';
import { random } from '@shared/game/random';
import { useGame } from '../contexts/GameContext';
import { AppShell, Badge, Button, GameModal, Metric, PageContainer, Panel, PanelBody, PanelHeader, PanelTitle, Progress, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';
import Crest from '../components/game/Crest';
import CoinIcon from '../components/game/CoinIcon';
import PlayerCard from '../components/game/PlayerCard';
import SquadEditor from '../components/game/SquadEditor';
import ShopTab from '../components/game/ShopTab';
import { ActTrack, AffixList, EventPanel, MarketPanel, NodeCard, RelicList, RelicOffer, RestPanel, SurvivalArt } from '../components/survival/SurvivalParts';
import { MatchReplay } from './MatchSimPage';

type SurvivalTab = 'wave' | 'squad' | 'shop';
type Opponent = { team: Team; info: SurvivalWaveInfo };
// O rival fica preso à partida: sortear outro no meio dela errava o histórico e o prêmio.
type ActiveMatch = { teams: [Team, Team]; result: MatchResult; halftimeSnapshot: HalftimeSnapshot | null; opponent: Opponent };
type RewardRound = { wave: number; boss: boolean; options: SurvivalRewardOption[]; rerolls: number };

const BEST_KEY = 'ucl-survival-best';
const readBest = (): number => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } };
const xiOverall = (t: Team) => Math.round(t.players.slice(0, 11).reduce((sum, p) => sum + p.overall, 0) / 11);
const relicsOf = (ids: readonly string[]) => ids.map(id => RELICS.find(r => r.id === id)).filter((r): r is Relic => Boolean(r));

/** Quão perigosa é a onda para o seu XI atual: compara o overall do rival, já com a escalada da onda, ao seu. */
function threatOf(gap: number): { label: string; tone: 'success' | 'brand' | 'warning' | 'danger' } {
  if (gap <= -4) return { label: 'Favorito', tone: 'success' };
  if (gap <= 1) return { label: 'Equilibrado', tone: 'brand' };
  if (gap <= 5) return { label: 'Perigoso', tone: 'warning' };
  return { label: 'Mortal', tone: 'danger' };
}

export default function SurvivalPage() {
  const { state, dispatch } = useGame();
  const team = state.playerTeam;
  const config = state.ruleSet?.survival ?? DEFAULT_SURVIVAL_CONFIG;
  const pool = useMemo(() => (state.ruleSet ? botPoolFor(state.ruleSet) : undefined), [state.ruleSet]);
  // Elenco e caixa do início: "Nova corrida" volta a eles, sem herdar melhorias, relíquias nem dinheiro da corrida anterior.
  const start = useRef({ team: state.playerTeam, points: state.points });

  const [tab, setTab] = useState<SurvivalTab>('wave');
  const [run, setRun] = useState<SurvivalRun>(() => newSurvivalRun(config));
  const [runKey, setRunKey] = useState(0);
  const [best, setBest] = useState(readBest);
  const [newRecord, setNewRecord] = useState(false);
  const [chosen, setChosen] = useState<NodeKind | null>(null);
  const [opponent, setOpponent] = useState<Opponent | null>(null);
  const [event, setEvent] = useState<SurvivalEvent | null>(null);
  const [stock, setStock] = useState<Relic[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<ActiveMatch | null>(null);
  const [rewards, setRewards] = useState<RewardRound | null>(null);
  const [relicPick, setRelicPick] = useState<Relic[] | null>(null);

  if (!team) return null;

  const ownedIds = () => new Set(team.players.map(p => p.id));
  const setPoints = (points: number) => dispatch({ type: 'SURVIVAL_SYNC', points });
  const addRelic = (id: string) => setRun(r => survivalRunAddRelic(r, id));

  const chooseNode = (kind: NodeKind) => {
    setNotice(null);
    setChosen(kind);
    if (isCombat(kind)) setOpponent(generateSurvivalOpponent(run.wave, config, { name: team.name, crestId: team.crestId }, pool, { elite: kind === 'elite', extraPct: run.curse }));
    else if (kind === 'event') setEvent(SURVIVAL_EVENTS[Math.floor(random() * SURVIVAL_EVENTS.length)]);
    else if (kind === 'market') setStock(marketStock(run.relics, run.wave));
  };
  // Passo sem partida resolvido: a onda avança e o mapa volta.
  const leaveQuiet = (text?: string) => { setRun(survivalRunAfterQuiet); setChosen(null); setNotice(text ?? null); };

  const startWave = () => {
    if (!opponent || run.over) return;
    const home: Team = applyRelics({ ...team, credits: state.points }, run.relics);
    if (state.ruleSet?.match.halftimePause) {
      const snap = simulateFirstHalf(home, opponent.team, true, opponent.info.isBoss, true, false);
      setActiveMatch({ teams: [snap.home, snap.away], result: snap.firstHalf, halftimeSnapshot: snap, opponent });
      return;
    }
    setActiveMatch({ teams: [home, opponent.team], result: simulateMatch(home, opponent.team, true, opponent.info.isBoss, true, false), halftimeSnapshot: null, opponent });
  };

  const finishMatch = () => {
    if (!activeMatch) return;
    const res = activeMatch.result;
    const won = res.winner === team.id;
    const { info: waveInfo, team: rival } = activeMatch.opponent;
    const next = survivalRunAfterMatch(run, waveInfo, rival.name, won, res.homeGoals, res.awayGoals);
    setActiveMatch(null);
    setOpponent(null);
    setChosen(null);
    setNotice(!won && hasRelic(run.relics, 'segunda-chance') ? 'A Segunda Chance absorveu a derrota e se foi.' : null);
    setRun(next);
    setPoints(state.points + survivalMatchCredits(waveInfo, won, run.relics));
    if (won) {
      setRewards({ wave: waveInfo.wave, boss: waveInfo.isBoss, options: generateSurvivalRewards(waveInfo.wave, waveInfo.isBoss, ownedIds(), pool), rerolls: 0 });
      if (waveInfo.isBoss || waveInfo.elite) setRelicPick(pickRelics(run.relics, waveInfo.isBoss ? BOSS_RELIC_RARITIES : ELITE_RELIC_RARITIES, 3));
    }
    if (next.over) {
      const record = survivalScore(next) > best;
      setNewRecord(record);
      if (record) { setBest(survivalScore(next)); try { localStorage.setItem(BEST_KEY, String(survivalScore(next))); } catch { /* sem armazenamento: o recorde só vale nesta sessão */ } }
    }
  };

  const restart = () => {
    dispatch({ type: 'SURVIVAL_SYNC', team: start.current.team ?? undefined, points: start.current.points, reset: true });
    setRun(newSurvivalRun(config));
    setRunKey(k => k + 1);
    setRewards(null);
    setRelicPick(null);
    setChosen(null);
    setOpponent(null);
    setNotice(null);
    setNewRecord(false);
    setTab('wave');
  };

  const pickReward = (opt: SurvivalRewardOption) => {
    const applied = applySurvivalReward(team, opt);
    dispatch({ type: 'SURVIVAL_SYNC', team: applied.team, ...(applied.creditsDelta > 0 ? { points: state.points + applied.creditsDelta } : {}) });
    setRun(r => ({ ...r, perks: [...r.perks, opt.title] }));
    setRewards(null);
  };

  const freeReroll = Boolean(rewards && rewards.rerolls === 0 && hasRelic(run.relics, 'caderno'));
  const rerollCost = rewards && !freeReroll ? survivalRerollCost(rewards.rerolls) : 0;
  const rerollRewards = () => {
    if (!rewards || state.points < rerollCost) return;
    if (rerollCost) setPoints(state.points - rerollCost);
    setRewards({ ...rewards, options: generateSurvivalRewards(rewards.wave, rewards.boss, ownedIds(), pool), rerolls: rewards.rerolls + 1 });
  };

  const lifeCost = survivalLifeCost(run.wave);
  const buyLife = () => {
    if (run.lives >= run.maxLives || state.points < lifeCost) return;
    setPoints(state.points - lifeCost);
    setRun(r => ({ ...r, lives: r.lives + 1 }));
  };

  const trainTeam = (boost: StatBoost) => dispatch({ type: 'SURVIVAL_SYNC', team: boostXI(team, boost) });
  const eventCost = (i: number) => -(event?.options[i].credits ?? 0);
  const pickEvent = (i: number) => {
    if (!event) return;
    const out = resolveEventOption(event.options[i]);
    if (out.boost) trainTeam(out.boost);
    if (out.credits) setPoints(Math.max(0, state.points + out.credits));
    let text = out.won === undefined ? event.options[i].hint : out.won ? 'A aposta deu certo: +300 créditos.' : 'A aposta falhou: -300 créditos.';
    if (out.relic) {
      const [relic] = pickRelics(run.relics, [out.relic], 1);
      if (relic) { addRelic(relic.id); text = `Você levou a relíquia ${relic.name}.`; }
    }
    setRun(r => ({ ...r, lives: Math.min(r.maxLives, r.lives + out.lives), curse: r.curse + out.rivalPct }));
    leaveQuiet(`${event.title}: ${text}`);
  };

  if (activeMatch) {
    const snap = activeMatch.halftimeSnapshot;
    return (
      <MatchReplay
        teams={activeMatch.teams} replayResult={activeMatch.result} onFinish={finishMatch}
        halftime={snap ? { snapshot: snap, onResume: (h, a, subs) => setActiveMatch({ teams: [h, a], result: simulateSecondHalf(snap, h, a, subs), halftimeSnapshot: null, opponent: activeMatch.opponent }) } : undefined}
      />
    );
  }

  const info = opponent?.info;
  const myOverall = xiOverall(applyRelics(team, run.relics));
  // O overall dos jogadores do rival já vem com a escalada da onda.
  const effOpp = opponent ? xiOverall(opponent.team) : 0;
  const threat = threatOf(effOpp - myOverall);
  const act = survivalAct(run.wave, run.bossEvery);
  const nextBoss = act.n * run.bossEvery;
  const bossNext = BOSSES[(act.n - 1) % BOSSES.length];
  const stars = opponent ? [...opponent.team.players.slice(0, 11)].sort((a, b) => b.overall - a.overall).slice(0, 3) : [];
  const meta = opponent && info ? [
    FORMATIONS.find(f => f.id === opponent.team.formationId)?.name ?? opponent.team.formationId,
    COACHES.find(c => c.id === opponent.team.coachId)?.name,
    getTacticById(opponent.team.playStyle).name,
    info.uniques > 0 ? `${info.uniques} ${info.uniques === 1 ? 'Única' : 'Únicas'}` : null,
  ].filter(Boolean) : [];
  const ownedRelics = relicsOf(run.relics);

  const fightPanel = opponent && info ? (
    <Panel style={info.isBoss ? { borderColor: 'rgba(239, 68, 68, 0.55)' } : undefined}>
      <PanelHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {info.isBoss || info.elite ? <Flame size={18} className="text-rose-400" aria-hidden="true" /> : <Swords size={18} className="text-[var(--ui-brand)]" aria-hidden="true" />}
          <PanelTitle>{info.isBoss ? `Chefe · ${info.bossTitle}` : info.elite ? `Elite · Onda ${run.wave}` : `Confronto · Onda ${run.wave}`}</PanelTitle>
        </div>
        <div className="flex gap-1.5"><Badge tone={threat.tone}>{threat.label}</Badge><Badge tone={info.isBoss ? 'danger' : 'brand'}>Força {info.strengthPct}%</Badge></div>
      </PanelHeader>
      <PanelBody className="space-y-4">
        <div className="flex flex-col items-center gap-4 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] p-4 sm:flex-row">
          {info.bossId ? <SurvivalArt name={`boss-${info.bossId}`} size={84} /> : <Crest crestId={opponent.team.crestId} name={opponent.team.name} size={64} />}
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="truncate font-display text-3xl uppercase leading-none text-[var(--ui-text)]">{opponent.team.name}</div>
            <div className="mt-1.5 text-xs text-[var(--ui-text-muted)]">{meta.join(' · ')}</div>
          </div>
          <Button type="button" intent="primary" size="large" onClick={startWave}><Play size={16} aria-hidden="true" />Jogar Onda {run.wave}</Button>
        </div>
        <div>
          <div className="mb-1.5 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Afixos do rival</div>
          <AffixList ids={info.affixes} />
        </div>
        <div className="space-y-2.5">
          <StrengthBar label={team.name} value={myOverall} top={Math.max(myOverall, effOpp)} tone="success" />
          <StrengthBar label={`${opponent.team.name} (com a escalada)`} value={effOpp} top={Math.max(myOverall, effOpp)} tone={threat.tone === 'success' ? 'brand' : threat.tone} />
        </div>
        <div>
          <div className="mb-2 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Craques do rival</div>
          <div className="flex flex-wrap justify-center gap-3 sm:justify-start">{stars.map(p => <PlayerCard key={p.id} player={p} compact lite />)}</div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Metric label="Prêmio da vitória" value={<span className="inline-flex items-center gap-1 text-[var(--ui-brand-strong)]"><CoinIcon />+{survivalMatchCredits(info, true, run.relics)}</span>} />
          <Metric label="Se perder" value={<span className="inline-flex items-center gap-1"><CoinIcon />+{survivalMatchCredits(info, false, run.relics)}</span>} detail={hasRelic(run.relics, 'segunda-chance') ? 'e a Segunda Chance salva a vida' : 'e perde 1 vida'} />
          <Metric className="col-span-2 sm:col-span-1" label="Chefe do ato" value={`Onda ${nextBoss}`} detail={bossNext.title} />
        </div>
      </PanelBody>
    </Panel>
  ) : null;

  const mapPanel = (
    <Panel>
      <PanelHeader><PanelTitle>Escolha seu caminho</PanelTitle></PanelHeader>
      <PanelBody className="space-y-3">
        {notice ? <StatusBanner tone="default">{notice}</StatusBanner> : null}
        <p className="text-sm text-[var(--ui-text-muted)]">{run.nodes.length === 1 && run.nodes[0] === 'boss' ? 'O Chefe do ato bloqueia a passagem.' : 'Cada passo é uma onda. Passos sem partida também contam: o rival seguinte chega mais forte.'}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          {run.nodes.map((kind, i) => <NodeCard key={`${kind}-${i}`} kind={kind} bossId={kind === 'boss' ? bossNext.id : undefined} onChoose={() => chooseNode(kind)} />)}
        </div>
      </PanelBody>
    </Panel>
  );

  const stepPanel = chosen === null ? mapPanel
    : isCombat(chosen) ? fightPanel
      : chosen === 'rest' ? <RestPanel canHeal={run.lives < run.maxLives} onHeal={() => { setRun(r => ({ ...r, lives: Math.min(r.maxLives, r.lives + 1) })); leaveQuiet('Descanso: 1 vida recuperada.'); }} onTrain={() => { trainTeam(REST_TRAIN_BOOST); leaveQuiet('Descanso: +1 em todos os atributos do XI.'); }} />
        : chosen === 'market' ? <MarketPanel stock={stock} points={state.points} onBuy={relic => { setPoints(state.points - relicPrice(relic)); addRelic(relic.id); setStock(s => s.filter(r => r.id !== relic.id)); }} onLeave={() => leaveQuiet()} />
          : event ? <EventPanel event={event} canAfford={i => state.points >= eventCost(i) && !(event.options[i].lives && run.lives >= run.maxLives)} onPick={pickEvent} /> : null;

  return (
    <AppShell>
      <PageContainer wide className="space-y-4 py-5 pb-24 sm:py-7">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-1)] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Crest crestId={team.crestId} name={team.name} size={42} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-brand)]"><Skull size={13} aria-hidden="true" />Sobrevivência</div>
              <h1 className="truncate font-display text-2xl uppercase leading-none text-[var(--ui-text)]">{team.name}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[var(--ui-panel-inset)] px-3 py-1.5" role="img" aria-label={`${run.lives} de ${run.maxLives} vidas`}>
              {Array.from({ length: run.maxLives }, (_, i) => <Heart key={i} size={15} aria-hidden="true" className={i < run.lives ? 'fill-rose-500 text-rose-500' : 'text-white/20'} />)}
            </div>
            <Badge tone="brand">Onda {run.wave}</Badge>
            <Badge tone="success">{run.wins} {run.wins === 1 ? 'vitória' : 'vitórias'}</Badge>
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[var(--ui-panel-inset)] px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--ui-brand-strong)]"><CoinIcon />{state.points}</div>
            <Button type="button" intent="ghost" size="small" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}>Sair</Button>
          </div>
        </header>

        {run.over ? (
          <Panel>
            <PanelBody className="flex flex-col items-center gap-5 py-8 text-center">
              <Skull size={44} className="text-[var(--ui-brand)]" aria-hidden="true" />
              <div>
                <div className="text-xs font-black uppercase tracking-wide-caps text-rose-400">Fim da corrida · {act.name}</div>
                <h2 className="mt-1 font-display text-4xl uppercase text-[var(--ui-text)]">{survivalScore(run)} pontos</h2>
                <p className="mt-1 text-sm text-[var(--ui-text-muted)]">{newRecord ? 'Novo recorde neste aparelho!' : `Recorde neste aparelho: ${best} pontos.`}</p>
              </div>
              <div className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-5">
                <Metric label="Vitórias" value={run.wins} />
                <Metric label="Chefes" value={run.bosses} />
                <Metric label="Elites" value={run.elites} />
                <Metric label="Gols" value={`${run.gf}:${run.ga}`} />
                <Metric label="Relíquias" value={run.relics.length} />
              </div>
              {ownedRelics.length ? <div className="flex flex-wrap justify-center gap-1.5">{ownedRelics.map(r => <Badge key={r.id}>{r.name}</Badge>)}</div> : null}
              <WaveHistory run={run} />
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Button type="button" intent="primary" size="large" onClick={restart}><RotateCcw size={16} aria-hidden="true" />Nova corrida</Button>
                <Button type="button" intent="secondary" size="large" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}>Voltar ao menu</Button>
              </div>
              <p className="max-w-md text-xs text-[var(--ui-text-faint)]">Nova corrida recomeça com o elenco e o caixa do início, sem as relíquias e melhorias desta.</p>
            </PanelBody>
          </Panel>
        ) : (
          <Tabs value={tab} onValueChange={v => setTab(v as SurvivalTab)}>
            <TabList aria-label="Navegação do Sobrevivência" className="ui-tabs--equal">
              <Tab value="wave"><Swords size={15} aria-hidden="true" />Onda {run.wave}</Tab>
              <Tab value="squad"><Shield size={15} aria-hidden="true" />Meu Time</Tab>
              <Tab value="shop"><Sparkles size={15} aria-hidden="true" />Loja</Tab>
            </TabList>
            <TabPanel value="wave" className="pt-4">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="space-y-4">
                  <Panel><PanelBody><ActTrack run={run} /></PanelBody></Panel>
                  {stepPanel}
                </div>
                <div className="space-y-4">
                  <Panel>
                    <PanelHeader><PanelTitle>Relíquias</PanelTitle></PanelHeader>
                    <PanelBody className="space-y-3">
                      <RelicList relics={ownedRelics} />
                      {run.perks.length ? (
                        <div>
                          <div className="mb-1.5 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Melhorias da corrida</div>
                          <div className="flex flex-wrap gap-1.5">{run.perks.map((perk, i) => <Badge key={`${perk}-${i}`}>{perk}</Badge>)}</div>
                        </div>
                      ) : null}
                    </PanelBody>
                  </Panel>
                  <Panel>
                    <PanelHeader><PanelTitle>Vida extra</PanelTitle></PanelHeader>
                    <PanelBody className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[var(--ui-text-muted)]">{run.lives >= run.maxLives ? 'Vidas cheias.' : 'Recupera 1 vida perdida.'}</span>
                      <Button type="button" intent="secondary" size="small" disabled={run.lives >= run.maxLives || state.points < lifeCost} onClick={buyLife}><CoinIcon />{lifeCost}</Button>
                    </PanelBody>
                  </Panel>
                  {run.history.length ? <Panel><PanelHeader><PanelTitle>Últimas ondas</PanelTitle></PanelHeader><PanelBody><WaveHistory run={run} /></PanelBody></Panel> : null}
                </div>
              </div>
            </TabPanel>
            <TabPanel value="squad" className="pt-4">
              <SquadEditor
                players={team.players} coachId={team.coachId} formationId={team.formationId} playStyle={team.playStyle ?? 'balanced'}
                captain={team.captain} penaltyTaker={team.penaltyTaker} freeKickTaker={team.freeKickTaker}
                onSwap={(a, b) => { const next = [...team.players]; [next[a], next[b]] = [next[b], next[a]]; dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, players: next } }); }}
                onSetFormation={formationId => dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, formationId } })}
                onSetPlayStyle={playStyle => dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, playStyle } })}
                onSetCaptain={captain => dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, captain } })}
                onSetPenaltyTaker={penaltyTaker => dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, penaltyTaker } })}
                onSetFreeKickTaker={freeKickTaker => dispatch({ type: 'SURVIVAL_SYNC', team: { ...team, freeKickTaker } })}
              />
            </TabPanel>
            <TabPanel value="shop" className="pt-4"><ShopTab key={runKey} /></TabPanel>
          </Tabs>
        )}

        <GameModal open={Boolean(relicPick?.length)} onOpenChange={() => undefined} title="Relíquia conquistada" subtitle="Escolha 1 relíquia. Ela vale até o fim da corrida" size="xl" dismissible={false}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {relicPick?.map(r => <RelicOffer key={r.id} relic={r} onTake={() => { addRelic(r.id); setRelicPick(null); }} />)}
          </div>
        </GameModal>

        <GameModal open={Boolean(rewards) && !relicPick} onOpenChange={() => undefined} title={`Vitória na Onda ${rewards?.wave ?? ''}!`} subtitle="Escolha 1 melhoria para a próxima onda" size="xl" dismissible={false}>
          {rewards ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {rewards.options.map(opt => (
                  <button key={opt.id} type="button" onClick={() => pickReward(opt)} className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)] p-4 text-center transition hover:-translate-y-1 hover:border-[var(--ui-brand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-brand)]">
                    {opt.kind === 'player' ? <PlayerCard player={opt.player} compact lite /> : (
                      <div className="grid size-24 place-items-center rounded-2xl border border-[var(--ui-brand)]/40 bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]">
                        {opt.kind === 'trait' ? <Sparkles size={36} aria-hidden="true" /> : <HeartPulse size={36} aria-hidden="true" />}
                      </div>
                    )}
                    <div>
                      <div className="font-display text-xl uppercase leading-tight text-[var(--ui-text)]">{opt.title}</div>
                      <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{opt.subtitle}</p>
                    </div>
                    <span className="mt-auto rounded-lg bg-[var(--ui-brand)] px-3 py-1.5 text-xs font-black uppercase tracking-wide text-black">Escolher</span>
                  </button>
                ))}
              </div>
              <div className="flex justify-center">
                <Button type="button" intent="secondary" size="small" disabled={state.points < rerollCost} onClick={rerollRewards}>
                  <RotateCcw size={14} aria-hidden="true" />Sortear de novo {freeReroll ? 'grátis' : <><CoinIcon />{rerollCost}</>}
                </Button>
              </div>
            </div>
          ) : null}
        </GameModal>
      </PageContainer>
    </AppShell>
  );
}

/** Barra de 60 até o maior overall em disputa (mínimo 100), para o rival de onda alta não estourar a escala. */
function StrengthBar({ label, value, top, tone }: { label: string; value: number; top: number; tone: 'success' | 'brand' | 'warning' | 'danger' }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs"><span className="truncate font-bold text-[var(--ui-text-muted)]">{label}</span><span className="font-black tabular-nums text-[var(--ui-text)]">OVR {value}</span></div>
      <Progress value={value - 60} max={Math.max(100, top) - 60} tone={tone} aria-label={`Overall de ${label}`} />
    </div>
  );
}

function WaveHistory({ run }: { run: SurvivalRun }) {
  return (
    <ul className="w-full max-w-2xl space-y-1.5 text-left">
      {run.history.slice(-6).reverse().map((h, i) => (
        <li key={`${h.wave}-${i}`} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--ui-surface-2)] px-3 py-2 text-xs">
          <span className="flex min-w-0 items-center gap-1.5">{h.boss || h.elite ? <Flame size={12} className="shrink-0 text-rose-400" aria-label={h.boss ? 'Chefe' : 'Elite'} /> : null}<span className="font-black tabular-nums text-[var(--ui-text-faint)]">Onda {h.wave}</span><span className="truncate text-[var(--ui-text)]">{h.opponent}</span></span>
          <span className="flex shrink-0 items-center gap-2"><span className="font-black tabular-nums text-[var(--ui-text)]">{h.gf}:{h.ga}</span><Badge tone={h.won ? 'success' : 'danger'}>{h.won ? 'V' : 'D'}</Badge></span>
        </li>
      ))}
    </ul>
  );
}
