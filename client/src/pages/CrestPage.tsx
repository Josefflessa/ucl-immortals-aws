// UCL Immortals — Crest Selection Page
// Between "difficulty" and "coach": pick a club crest (organized by league). Optional — you can
// skip and keep an initials badge. Only the OPEN league's grid renders (plus search results), and
// images are lazy-loaded, so the ~100-crest catalogue never janks.

import { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { useIsPhone } from '../hooks/useIsPhone';
import CrestPicker from '../components/game/crest/CrestPicker';
import TeamIdentityCard from '../components/game/crest/TeamIdentityCard';
import LastTeamCard from '../components/game/crest/LastTeamCard';
import OnlineWaitingScreen from '../components/game/OnlineWaitingScreen';
import { useStartDraft } from '../contexts/game/useStartDraft';
import { lastTeamNeedsAccountData, lastTeamSlot, resolveLastTeam, type LastTeam } from '@shared/game/lastTeam';
import { NATIONAL_TEAMS_TAB, leagueOption } from '../components/game/crest/leagueOptions';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import SelectMenu from '../components/account/SelectMenu';
import { NATIONAL_TEAM_CRESTS, PLAYABLE_CREST_CATALOG as ALL_CREST_GROUPS, PLAYABLE_CRESTS, getCrest } from '@shared/game/crests';
import { crestChoicesFor } from '@shared/game/ruleset';
import Crest from '../components/game/Crest';
import { AppShell, Button, EmptyState, Field, FixedActionBar, Input, PageContainer, Panel, SectionHeader, TopBar } from '../design-system';
const GOLD = '#C9A84C';

export default function CrestPage() {
  const { state, dispatch } = useGame();
  const { account, getEvents, eventCoaches } = useAccount();
  const { start, albumLoading } = useStartDraft();
  // Competição personalizada pode limitar os escudos (lista escolhida ou os que seguem o pool): só entram ligas e clubes liberados, sem seleções.
  const choices = useMemo(() => crestChoicesFor(state.ruleSet), [state.ruleSet]);
  const PLAYABLE_CREST_CATALOG = useMemo(
    () => (choices ? ALL_CREST_GROUPS.map(group => ({ ...group, crests: group.crests.filter(crest => choices.includes(crest.id)) })).filter(group => group.crests.length > 0) : ALL_CREST_GROUPS),
    [choices],
  );
  const [openLeague, setOpenLeague] = useState(PLAYABLE_CREST_CATALOG[0]?.league ?? '');
  const [query, setQuery] = useState('');
  const isPhone = useIsPhone();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unlockedCrests, setUnlockedCrests] = useState<string[]>([]);
  // O atalho do último time com escudo de seleção ou técnico de evento espera saber o que a conta liberou. Os demais aparecem de imediato.
  const [eventsReady, setEventsReady] = useState(false);
  const [starting, setStarting] = useState(false);
  const selected = state.selectedCrestId;

  useEffect(() => {
    if (!account) {
      setUnlockedCrests([]);
      return;
    }
    let active = true;
    void getEvents()
      .then(payload => { if (active) setUnlockedCrests(payload.crests ?? []); })
      .catch(() => { if (active) setUnlockedCrests([]); })
      .finally(() => { if (active) setEventsReady(true); });
    return () => { active = false; };
  }, [account?.id, getEvents]);

  // Atalho "Jogar com o último time". Some quando o treino está aberto, o nome já foi preenchido (ele escolheu, editou ou voltou) ou não há time salvo.
  const slot = lastTeamSlot(state.ruleSet);
  const savedTeam = account?.lastTeams?.[slot];
  const playableFormations = state.mode === 'online' && state.ruleSet?.build.method === 'album'
    ? state.onlinePlayers.find(player => player.socketId === state.socketId)?.albumPlayableFormations ?? []
    : undefined;
  const resolvedLastTeam = useMemo(
    () => (!state.tutorial && (eventsReady || !lastTeamNeedsAccountData(savedTeam)) && !(state.teamName ?? '').trim() ? resolveLastTeam(savedTeam, { ruleSet: state.ruleSet, eventCoaches, unlockedCrests, playableFormations }) : null),
    [state.tutorial, state.teamName, state.ruleSet, eventsReady, savedTeam, eventCoaches, unlockedCrests, playableFormations],
  );
  const applyLastTeam = (team: LastTeam) => {
    dispatch({ type: 'SET_TEAM_NAME', name: team.teamName });
    dispatch({ type: 'SET_CREST', crestId: team.crestId });
    dispatch({ type: 'SET_COACH', coachId: team.coachId });
    dispatch({ type: 'SET_FORMATION', formationId: team.formationId });
  };
  const playLastTeam = async (team: LastTeam) => {
    if (starting) return;
    applyLastTeam(team);
    setStarting(true);
    try { await start(team); } finally { setStarting(false); }
  };
  const lastTeamCard = resolvedLastTeam ? (
    <LastTeamCard
      team={resolvedLastTeam}
      custom={slot === 'custom'}
      busy={starting || (state.mode === 'solo' && albumLoading)}
      onPlay={() => void playLastTeam(resolvedLastTeam)}
      onEdit={() => applyLastTeam(resolvedLastTeam)}
    />
  ) : null;
  // Online: depois do atalho o jogador já está pronto, então espera os demais aqui (a FormationPage faz o mesmo no fluxo normal).
  const me = state.mode === 'online' ? state.onlinePlayers.find(p => p.socketId === state.socketId) : null;

  const search = query.trim().toLowerCase();
  const searchResults = useMemo(
    () => search ? [...PLAYABLE_CRESTS, ...(choices ? [] : NATIONAL_TEAM_CRESTS)].filter(c => (!choices || choices.includes(c.id)) && c.name.toLowerCase().includes(search)) : [],
    [search, choices]
  );

  const pick = (id: string) => {
    const crest = getCrest(id);
    if (crest?.teamType === 'national-team' && !unlockedCrests.includes(id)) return;
    dispatch({ type: 'SET_CREST', crestId: selected === id ? null : id });
  };
  // The club's name is asked here, with its crest (the lobby only ever showed the player's own name).
  const teamName = state.teamName ?? '';
  const nameValid = teamName.trim().length >= 2;
  const handleContinue = () => { if (nameValid) dispatch({ type: 'SET_PHASE', phase: 'coach' }); };
  const handleBack = () => dispatch({ type: 'SET_PHASE', phase: state.ruleSet ? 'custom_models' : 'setup' });

  const activeGroup = PLAYABLE_CREST_CATALOG.find(g => g.league === openLeague);
  const nationalTeamsOpen = openLeague === NATIONAL_TEAMS_TAB;
  const shownCrests = search ? searchResults : nationalTeamsOpen ? NATIONAL_TEAM_CRESTS : (activeGroup?.crests ?? []);
  const selectedDef = getCrest(selected);

  if (me?.ready) {
    return <OnlineWaitingScreen message="Os demais jogadores estão escolhendo o time…" headerRight={<CompetitionExitControl />} />;
  }

  return (
    <AppShell>
      <TopBar title="" right={<CompetitionExitControl />} />

      {isPhone ? (
        // Phone: one screen. The crest big with the name under it; the list of crests opens as a sheet.
        <div className={`mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 pt-3 ${lastTeamCard ? 'pb-56' : 'pb-28'}`}>
          <header className="px-4">
            <h1 className="ui-title">Nome e escudo do time</h1>
            <p className="ui-subtitle">Dê um nome ao seu time e, se quiser, escolha um escudo.</p>
          </header>
          <TeamIdentityCard
            crestId={selected}
            teamName={teamName}
            onTeamName={name => dispatch({ type: 'SET_TEAM_NAME', name })}
            onOpenPicker={() => setPickerOpen(true)}
            onRemoveCrest={() => dispatch({ type: 'SET_CREST', crestId: null })}
            nameValid={nameValid}
            onSubmit={handleContinue}
          />
          <CrestPicker open={pickerOpen} onOpenChange={setPickerOpen} selectedId={selected} unlockedIds={unlockedCrests} allowedIds={choices} onPick={crestId => dispatch({ type: 'SET_CREST', crestId })} />
        </div>
      ) : (
      <PageContainer wide className={lastTeamCard ? 'pb-60' : 'pb-32'}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full">
          <SectionHeader
            title="Nome e escudo do time"
            description="Dê um nome ao seu time e, se quiser, escolha um escudo. O escudo é só visual: não muda nenhum atributo."
            className="mb-6"
          />

          {/* PC: the team card stays on the left while the crest list scrolls on the right.
              Phone: the card comes first, then the list. */}
          <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[var(--ui-rail-w,340px)_minmax(0,1fr)] xl:gap-10">
          <aside className="mb-8 lg:sticky lg:top-6 lg:mb-0">
            <Panel className="p-4 sm:p-5">
              <div className="flex items-center gap-4 lg:flex-col lg:gap-3 lg:text-center">
                <div className="grid size-20 shrink-0 place-items-center rounded-(--ui-radius-lg) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] lg:size-32">
                  <span className="lg:hidden"><Crest crestId={selected} name={teamName.trim() || undefined} size={56} /></span>
                  <span className="hidden lg:block"><Crest crestId={selected} name={teamName.trim() || undefined} size={96} /></span>
                </div>
                <div className="min-w-0 flex-1 lg:w-full">
                  <div className="truncate font-display text-title-lg uppercase leading-none tracking-caps text-[var(--ui-text)]">{teamName.trim() || 'Seu time'}</div>
                  <div className="mt-1.5 flex min-w-0 items-center gap-2 text-label text-[var(--ui-text-muted)] lg:justify-center">
                    <span className="truncate">{selectedDef ? selectedDef.name : 'Sem escudo: usa as iniciais'}</span>
                    {selectedDef ? (
                      <button type="button" onClick={() => dispatch({ type: 'SET_CREST', crestId: null })} className="shrink-0 font-semibold text-[var(--ui-brand-strong)] underline-offset-2 hover:underline">
                        Remover
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
              <Field
                label="Nome do seu time"
                htmlFor="team-name"
                hint={nameValid ? 'Aparece na competição e no histórico.' : 'Use pelo menos 2 letras para continuar.'}
                className="mt-4 border-t border-[var(--ui-line-subtle)] pt-4"
              >
                <Input
                  id="team-name"
                  type="text"
                  value={teamName}
                  onChange={event => dispatch({ type: 'SET_TEAM_NAME', name: event.target.value })}
                  onKeyDown={event => { if (event.key === 'Enter') handleContinue(); }}
                  placeholder="Ex.: Real Madrid Lendário"
                  maxLength={20}
                  autoFocus
                  autoComplete="off"
                />
              </Field>
            </Panel>
          </aside>

          <section className="min-w-0" aria-label="Escudo">
          <SectionHeader
            level="section"
            title="Escudo"
            description={choices ? `Opcional. As regras liberam ${choices.length} ${choices.length === 1 ? 'escudo' : 'escudos'}. Sem escudo, o time usa as iniciais do nome.` : 'Opcional. Sem escudo, o time usa as iniciais do nome.'}
          />

          {/* Search */}
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar clube ou seleção"
            className="mb-3"
            aria-label="Buscar clube ou seleção"
            type="search"
          />

          {/* League filter (hidden while searching) */}
          {!search && (
            // A picker that opens the list, as in the album (not a row of chips to scroll sideways).
            <SelectMenu
              label="Liga"
              value={nationalTeamsOpen ? NATIONAL_TEAMS_TAB : openLeague}
              onChange={setOpenLeague}
              appearance="neutral"
              className="mb-4 w-full"
              buttonClassName="w-full justify-between"
              options={[
                ...(choices ? [] : [leagueOption(NATIONAL_TEAMS_TAB, NATIONAL_TEAM_CRESTS)]),
                ...PLAYABLE_CREST_CATALOG.map(g => leagueOption(g.league, g.crests)),
              ]}
            />
          )}

          {/* Crest grid — only the open league (or search results) renders */}
          <Panel tone="inset" className="p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2 min-[380px]:grid-cols-4 sm:gap-3 md:grid-cols-5 xl:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]">
            {shownCrests.map((c, i) => {
              const isSel = selected === c.id;
              const isUnlocked = c.teamType !== 'national-team' || unlockedCrests.includes(c.id);
              return (
                <motion.button
                  key={c.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: Math.min(i * 0.015, 0.3) }}
                  whileHover={isUnlocked ? { scale: 1.05, y: -2 } : undefined}
                  whileTap={isUnlocked ? { scale: 0.96 } : undefined}
                  onClick={() => pick(c.id)}
                  onDoubleClick={() => {
                    // A browser fires the second click before dblclick. Because a
                    // single click on an already-selected crest clears it, write
                    // the chosen crest again here before moving to the coach step.
                    dispatch({ type: 'SET_CREST', crestId: c.id });
                    handleContinue();
                  }}
                  disabled={!isUnlocked}
                  title={isUnlocked ? 'Clique duas vezes para escolher e continuar' : 'Conclua o evento Brasil em Campo para desbloquear'}
                  className={`ui-choice relative flex flex-col items-center gap-1.5 px-1.5 py-2.5 sm:p-3 ${isUnlocked ? '' : 'cursor-not-allowed opacity-55'}`}
                  data-selected={isSel}
                  style={{
                    background: isSel ? `${GOLD}14` : undefined,
                    border: `1px solid ${isSel ? GOLD : '#1A1A2A'}`,
                    boxShadow: isSel ? `0 0 0 1px ${GOLD}22` : 'none',
                  }}
                >
                  <img src={c.url} alt={c.name} referrerPolicy="no-referrer" decoding="async"
                    className={`h-10 w-10 object-contain sm:h-12 sm:w-12 ${isUnlocked ? '' : 'grayscale'}`}
                    style={{ borderRadius: c.clipToCircle ? '50%' : undefined }} />
                  {!isUnlocked ? <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full border border-white/10 bg-black/75 text-white/80"><Lock size={11} aria-hidden="true" /></span> : null}
                  <span className="w-full truncate text-center text-micro font-semibold leading-ui-tight sm:text-label"
                    style={{ color: isSel ? GOLD : 'var(--ui-text-soft)' }}>
                    {c.name}
                  </span>
                  {!isUnlocked ? <span className="text-micro font-semibold uppercase tracking-caps text-[var(--ui-text-muted)]">Evento</span> : null}
                </motion.button>
              );
            })}
          </div>
          </Panel>
          {search && shownCrests.length === 0 && (
            <EmptyState className="mt-3" title="Nenhum clube encontrado" description={`Não achamos “${query}”. Confira a grafia ou procure pelo nome curto do clube.`} />
          )}
          </section>
          </div>

        </motion.div>
      </PageContainer>
      )}
      {/* O atalho do último time fica na barra fixa, acima dos botões da etapa, para não empurrar o formulário. */}
      <FixedActionBar contentClassName={`xl:items-center xl:justify-between ${lastTeamCard ? 'flex-wrap xl:flex-nowrap' : ''}`}>
        {lastTeamCard ? <div className="basis-full xl:w-[440px] xl:min-w-0 xl:max-w-[45%] xl:basis-auto">{lastTeamCard}</div> : null}
        <div className="contents xl:ml-auto xl:flex xl:items-center xl:gap-3">
        {/* No treino o escudo é a primeira tela: voltar levaria às telas da campanha normal. A saída é o botão Sair do treino. */}
        {state.mode !== 'online' && !state.tutorial && (
          <Button onClick={handleBack} intent="ghost" className="border border-[var(--ui-line-subtle)]">
            ← VOLTAR
          </Button>
        )}
        <Button
          intent="primary"
          size="large"
          onClick={handleContinue}
          disabled={!nameValid}
          className={state.mode === 'online' ? 'w-full xl:ml-auto xl:w-auto xl:min-w-[340px]' : 'flex-1 xl:min-w-[340px] xl:flex-none'}
        >
          ESCOLHER TREINADOR
        </Button>
        </div>
      </FixedActionBar>
    </AppShell>
  );
}
