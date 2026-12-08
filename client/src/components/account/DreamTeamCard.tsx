// Cartão do Time dos Sonhos no Perfil (próprio e público/amigos) + X1 Relâmpago (duelo assíncrono).
import { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { COACHES, FORMATIONS, TACTICS, type Player } from '@shared/game/gameData';
import { calculateChemistry, getChemistryLinks, type MatchResult, type Team } from '@shared/game/gameEngine';
import { buildDreamTeamForMatch, dreamTeamSummary, resolveDreamTeamPlayers, simulateDreamTeamDuel, type DreamTeam } from '@shared/game/dreamTeam';
import { useAccount, type AccountProfile } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { Button, GameModal, Panel, PanelBody, PanelHeader, PanelTitle } from '../../design-system';
import FormationField from '../game/FormationField';
import CardZoomModal from '../album/CardZoomModal';
import Crest from '../game/Crest';
import TacticIcon from '../game/TacticIcon';
import { MatchReplay } from '../../pages/MatchSimPage';
import DreamTeamEditor from './DreamTeamEditor';

interface DreamTeamCardProps {
  profile: AccountProfile;
  isOwn: boolean;
}

export default function DreamTeamCard({ profile, isOwn }: DreamTeamCardProps) {
  const { account } = useAccount();
  const { album } = useAlbum();
  const [editorOpen, setEditorOpen] = useState(false);
  const [lineupOpen, setLineupOpen] = useState(false);
  const [zoomed, setZoomed] = useState<Player | null>(null);
  const [duel, setDuel] = useState<{ teams: [Team, Team]; result: MatchResult; finished: boolean } | null>(null);

  const dream: DreamTeam | null = profile.dreamTeam ?? null;
  const myDream: DreamTeam | null = account?.dreamTeam ?? null;

  const view = useMemo(() => {
    if (!dream) return null;
    const players = resolveDreamTeamPlayers(dream);
    const formation = FORMATIONS.find(f => f.id === dream.formationId) ?? FORMATIONS[0];
    const roles = formation.positions.map(p => p.role);
    const chem = calculateChemistry(players, dream.coachId, roles, dream.formationId);
    const summary = dreamTeamSummary(dream);
    const tactic = TACTICS.find(t => t.id === dream.playStyle) ?? TACTICS[0];
    const coach = COACHES.find(c => c.id === dream.coachId);
    return { players, formation, chem, summary, tactic, coach, chemLinks: getChemistryLinks(players) };
  }, [dream]);

  const startQuickDuel = () => {
    if (!dream || !account) return;
    if (!myDream) {
      toast.info('Monte o seu Time dos Sonhos primeiro para desafiar amigos.');
      setEditorOpen(true);
      return;
    }
    const home = buildDreamTeamForMatch(myDream, {
      id: account.id,
      displayName: account.displayName,
      pitchKey: album?.pitchKey ?? null,
      goalSkinKey: account.goalSkinKey,
      clashSkinKey: account.clashSkinKey,
    }, false);
    const away = buildDreamTeamForMatch(dream, {
      id: profile.id,
      displayName: profile.displayName,
      goalSkinKey: profile.goalSkinKey,
      clashSkinKey: profile.clashSkinKey,
    }, true);
    const result = simulateDreamTeamDuel(home, away);
    setDuel({ teams: [home, away], result, finished: false });
  };

  // Perfil de outro jogador sem Time dos Sonhos não ocupa espaço à toa.
  if (!isOwn && !dream) return null;

  return (
    <>
      <Panel>
        <PanelHeader className="flex flex-wrap items-center justify-between gap-2">
          <PanelTitle className="truncate">Time dos Sonhos</PanelTitle>
          {isOwn ? (
            <Button type="button" intent={dream ? 'secondary' : 'primary'} size="small" onClick={() => setEditorOpen(true)}>
              {dream ? 'Editar time' : 'Montar meu time'}
            </Button>
          ) : account && account.id !== profile.id ? (
            <Button type="button" intent="primary" size="small" onClick={startQuickDuel}>Desafiar para um X1</Button>
          ) : null}
        </PanelHeader>

        <PanelBody>
          {!dream || !view ? (
            <p className="max-w-prose text-sm text-[var(--ui-text-muted)]">
              Escolha 11 titulares entre as cartas do seu Álbum. Seu time fica no perfil e amigos podem te desafiar para um X1 Relâmpago.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
                <div className="flex min-w-0 items-center gap-4">
                  <Crest crestId={dream.crestId} name={dream.name} size={64} />
                  <div className="min-w-0">
                    <div className="break-words font-display text-3xl uppercase leading-none text-[var(--ui-text)]">{dream.name}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[var(--ui-text-muted)]">
                      <span>{view.summary.formationName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <TacticIcon tactic={view.tactic.id} size={14} />
                        {view.tactic.name}
                      </span>
                    </div>
                  </div>
                </div>

                <dl className="flex items-center gap-6">
                  <div>
                    <dd className="font-display text-5xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{view.summary.overall}</dd>
                    <dt className="mt-1 text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Overall</dt>
                  </div>
                  <div className="h-10 w-px bg-[var(--ui-line-subtle)]" aria-hidden="true" />
                  <div>
                    <dd className="font-display text-5xl leading-none tabular-nums text-[var(--ui-success)]">{view.summary.chemistry}</dd>
                    <dt className="mt-1 text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Química</dt>
                  </div>
                </dl>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[var(--ui-line-subtle)] pt-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  {view.coach?.photoUrl ? (
                    <img src={view.coach.photoUrl} alt="" referrerPolicy="no-referrer" className="size-9 shrink-0 rounded-full object-cover" style={{ objectPosition: 'center top' }} />
                  ) : null}
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Técnico</div>
                    <div className="truncate text-sm font-bold text-[var(--ui-text)]">{view.summary.coachName}</div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-expanded={lineupOpen}
                  onClick={() => setLineupOpen(open => !open)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-xs font-black uppercase tracking-wide-caps text-[var(--ui-brand-strong)] transition hover:bg-[var(--ui-brand-soft)] focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"
                >
                  {lineupOpen ? 'Ocultar escalação' : 'Ver escalação'}
                  <ChevronDown size={14} aria-hidden="true" className={lineupOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
              </div>
              {lineupOpen ? (
                <div className="mx-auto w-full max-w-[540px]">
                  <FormationField
                    formation={view.formation}
                    players={view.players}
                    showAlbumLevel={isOwn}
                    albumLevels={dream.albumLevels}
                    showChemLines
                    chemLinks={view.chemLinks}
                    onPlayerClick={setZoomed}
                  />
                </div>
              ) : null}
            </div>
          )}
        </PanelBody>
      </Panel>

      {zoomed ? <CardZoomModal player={zoomed} onClose={() => setZoomed(null)} /> : null}

      {editorOpen ? (
        <DreamTeamEditor
          open
          onClose={() => setEditorOpen(false)}
          initial={isOwn ? dream : myDream}
        />
      ) : null}

      {duel ? (
        <GameModal
          open
          size="full"
          dismissible={false}
          title={<span className="sr-only">X1 Relâmpago · Time dos Sonhos</span>}
          onOpenChange={open => { if (!open) setDuel(null); }}
          className="bg-[var(--ui-bg)]"
          bodyClassName="!overflow-hidden !p-0"
        >
          {!duel.finished ? (
            <MatchReplay
              teams={duel.teams}
              replayResult={duel.result}
              neutralFinal
              onFinish={() => setDuel(current => current ? { ...current, finished: true } : null)}
            />
          ) : (
            <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center px-4 py-4 text-center sm:py-10">
              <div className="w-full space-y-5 rounded-2xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-1)] p-6 shadow-2xl">
                <div className="text-xs font-black uppercase tracking-wide-caps text-[var(--ui-brand)]">X1 Relâmpago · Time dos Sonhos</div>
                <div className="flex items-center justify-center gap-5">
                  <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <Crest crestId={duel.teams[0].crestId} name={duel.teams[0].name} size={48} />
                    <span className="max-w-full truncate text-sm font-bold text-[var(--ui-text)]">{duel.teams[0].name}</span>
                  </div>
                  <div className="shrink-0">
                    <div className="font-display text-5xl leading-none tabular-nums text-[var(--ui-brand-strong)]">
                      {duel.result.homeGoals} × {duel.result.awayGoals}
                    </div>
                    {duel.result.homePenalties !== undefined && duel.result.awayPenalties !== undefined ? (
                      <div className="mt-1 text-xs font-bold text-[var(--ui-text-muted)]">
                        Pênaltis: {duel.result.homePenalties} × {duel.result.awayPenalties}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <Crest crestId={duel.teams[1].crestId} name={duel.teams[1].name} size={48} />
                    <span className="max-w-full truncate text-sm font-bold text-[var(--ui-text)]">{duel.teams[1].name}</span>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Button type="button" intent="primary" onClick={startQuickDuel}>
                    <RotateCcw size={15} aria-hidden="true" />Revanche
                  </Button>
                  <Button type="button" intent="secondary" onClick={() => setDuel(null)}>
                    <X size={15} aria-hidden="true" />Voltar ao perfil
                  </Button>
                </div>
              </div>
            </div>
          )}
        </GameModal>
      ) : null}
    </>
  );
}
