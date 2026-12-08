// Editor do Time dos Sonhos: monta o XI fixado no Perfil usando cartas do Álbum da conta.
// Reaproveita FormationField, PlayerCard, RolesSelector, Crest e TacticIcon.
import { useMemo, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { COACHES, FORMATIONS, POS_NAME_PT, POS_PT, TACTICS, getCompetitionAlbumBonus, getRarityColor, type Player } from '@shared/game/gameData';
import { PLAYABLE_CRESTS } from '@shared/game/crests';
import { albumLevelForCard } from '@shared/game/album';
import { calculateChemistry, getChemistryLinks, positionFit, getPlayerEffectiveStats, captainBoostFromStarters, type EffectiveStats } from '@shared/game/gameEngine';
import { samePrimaryPosition, secondaryPositionMatches } from '@shared/game/positions';
import { autoPickDreamTeamIds, dreamTeamCardById, type DreamTeam, type DreamTeamAlbumLevel } from '@shared/game/dreamTeam';
import { useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { Button, Chip, EmptyState, GameModal, Input, ModalActions, StatusBanner } from '../../design-system';
import FormationField, { CHEM_LINK_COLOR, FIT_TAG } from '../game/FormationField';
import TeamChemistryModal from '../game/TeamChemistryModal';
import PlayerCard from '../game/PlayerCard';
import RolesSelector, { roleMetricFor, suggestedRoleId, type GameRole, type RoleablePlayer } from '../game/RolesSelector';
import Crest from '../game/Crest';
import SelectMenu from './SelectMenu';
import CrestPicker from '../game/crest/CrestPicker';
import CoachStage from '../game/CoachStage';
import { coachShortName } from '../game/coachStyle';
import TacticIcon from '../game/TacticIcon';

/** A selectable option tile (formation, tactic). */
const optionCard = (selected: boolean) => `flex items-center justify-center rounded-xl border px-2 text-center transition ${selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] hover:border-white/20'}`;

interface DreamTeamEditorProps {
  open: boolean;
  onClose: () => void;
  initial: DreamTeam | null;
}

// O Time dos Sonhos só usa escudos de clube (as seleções dependem de evento).
const CLUB_CREST_IDS = PLAYABLE_CRESTS.map(c => c.id);

type PickerSort = 'fit' | 'overall' | 'rarity' | 'name';
const SORT_OPTIONS: { value: PickerSort; text: string }[] = [
  { value: 'fit', text: 'Melhor encaixe' }, { value: 'overall', text: 'Maior geral' }, { value: 'rarity', text: 'Raridade' }, { value: 'name', text: 'Nome' },
];
const RARITY_ORDER: Player['rarity'][] = ['unique', 'immortal', 'legendary', 'gold', 'silver', 'bronze'];
const RARITY_TEXT: Record<Player['rarity'], string> = { unique: 'Única', immortal: 'Imortal', legendary: 'Lendária', gold: 'Ouro', silver: 'Prata', bronze: 'Bronze' };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-t border-[var(--ui-line-subtle)] pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-xs font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{title}</h3>
      {children}
    </section>
  );
}

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function DreamTeamEditor({ open, onClose, initial }: DreamTeamEditorProps) {
  const { account, eventCoaches, saveDreamTeam } = useAccount();
  const { album } = useAlbum();

  const defaultName = initial?.name ?? account?.lastTeams?.official?.teamName ?? account?.displayName ?? '';
  const defaultCrest = initial?.crestId ?? account?.lastTeams?.official?.crestId ?? account?.favoriteCrestId ?? PLAYABLE_CRESTS[0].id;
  const defaultFormation = initial?.formationId ?? account?.lastTeams?.official?.formationId ?? '4-3-3';
  const defaultCoach = initial?.coachId ?? account?.lastTeams?.official?.coachId ?? COACHES[0].id;

  const [name, setName] = useState(defaultName);
  const [crestId, setCrestId] = useState<string | undefined>(defaultCrest);
  const [formationId, setFormationId] = useState(defaultFormation);
  const [coachId, setCoachId] = useState(defaultCoach);
  const [playStyle, setPlayStyle] = useState(initial?.playStyle ?? 'balanced');
  const [slots, setSlots] = useState<(string | null)[]>(() =>
    initial ? initial.playerIds.slice(0, 11) : Array.from({ length: 11 }, () => null),
  );
  const [captain, setCaptain] = useState<string | undefined>(initial?.captain);
  const [penaltyTaker, setPenaltyTaker] = useState<string | undefined>(initial?.penaltyTaker);
  const [freeKickTaker, setFreeKickTaker] = useState<string | undefined>(initial?.freeKickTaker);
  const [activeRole, setActiveRole] = useState<GameRole | null>(null);
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerFilter, setPickerFilter] = useState<'fit' | 'all'>('fit');
  const [pickerSort, setPickerSort] = useState<PickerSort>('fit');
  const [pickerRarity, setPickerRarity] = useState<'all' | Player['rarity']>('all');
  const [crestPickerOpen, setCrestPickerOpen] = useState(false);
  const [coachPickerOpen, setCoachPickerOpen] = useState(false);
  const [chemistryOpen, setChemistryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Cartas possuídas no Álbum com bônus de estrela já calculado.
  const { ownedCards, ownedIds, albumLevels } = useMemo(() => {
    const cards: Player[] = [];
    const ids: string[] = [];
    const levels: Partial<Record<string, DreamTeamAlbumLevel>> = {};
    if (album) {
      album.stickers.forEach((sticker, cardId) => {
        if (sticker.copies <= 0) return;
        const base = dreamTeamCardById(cardId);
        if (!base) return;
        const lvl = albumLevelForCard(cardId, sticker.copies, sticker.eventMatches ?? 0);
        if (lvl >= 2 && lvl <= 5) levels[cardId] = lvl as DreamTeamAlbumLevel;
        cards.push(lvl >= 2 ? { ...base, competitionAlbumLevel: lvl } : base);
        ids.push(cardId);
      });
    }
    cards.sort((a, b) => (b.overall + getCompetitionAlbumBonus(b)) - (a.overall + getCompetitionAlbumBonus(a)));
    return { ownedCards: cards, ownedIds: ids, albumLevels: levels };
  }, [album]);

  const cardById = useMemo(() => new Map(ownedCards.map(c => [c.id, c])), [ownedCards]);
  const availableCoaches = useMemo(
    () => COACHES.filter(c => !c.eventOnly || eventCoaches.includes(c.id)),
    [eventCoaches],
  );

  const coach = availableCoaches.find(c => c.id === coachId) ?? availableCoaches[0];
  const formation = FORMATIONS.find(f => f.id === formationId) ?? FORMATIONS[0];
  const formationRoles = useMemo(() => formation.positions.map(p => p.role), [formation]);
  const slotPlayers = useMemo<(Player | undefined)[]>(
    () => slots.map(id => (id ? cardById.get(id) : undefined)),
    [slots, cardById],
  );
  const filledPlayers = useMemo(() => slotPlayers.filter((p): p is Player => !!p), [slotPlayers]);
  const filledCount = filledPlayers.length;

  const chemData = useMemo(
    () => calculateChemistry(filledPlayers, coachId, formationRoles, formationId),
    [filledPlayers, coachId, formationRoles, formationId],
  );
  const chemLinks = useMemo(() => getChemistryLinks(slotPlayers), [slotPlayers]);
  const captainBoost = useMemo(
    () => (filledCount > 0 ? captainBoostFromStarters(filledPlayers, captain) ?? undefined : undefined),
    [filledPlayers, filledCount, captain],
  );
  const effectiveStats = useMemo(() => {
    const out: Record<string, EffectiveStats> = {};
    slotPlayers.forEach((p, idx) => {
      if (!p) return;
      out[p.id] = getPlayerEffectiveStats(p, chemData.individual[p.id] ?? 0, chemData.outOfPosition[p.id] ?? false, coachId, chemData.total, playStyle, {
        captainBoost,
        formationId,
        role: formationRoles[idx] ?? p.position,
        isSecondary: chemData.secondaryPos[p.id] ?? false,
      });
    });
    return out;
  }, [slotPlayers, chemData, coachId, playStyle, captainBoost, formationId, formationRoles]);

  const avgOverall = useMemo(() => {
    if (filledCount === 0) return 0;
    const total = filledPlayers.reduce((sum, p) => sum + (effectiveStats[p.id]?.overall ?? p.overall), 0);
    return Math.round(total / filledCount);
  }, [filledPlayers, filledCount, effectiveStats]);

  const rolePlayers = useMemo<RoleablePlayer[]>(() => slotPlayers.flatMap((p, idx) => (p ? [{
    ...p,
    matchRole: formationRoles[idx] ?? p.position,
    effectiveOverall: effectiveStats[p.id]?.overall,
    effectiveStats: effectiveStats[p.id],
  }] : [])), [slotPlayers, formationRoles, effectiveStats]);
  const roleMetrics = useMemo(
    () => (activeRole ? Object.fromEntries(rolePlayers.map(p => [p.id, roleMetricFor(p, activeRole)])) : {}),
    [activeRole, rolePlayers],
  );
  const roleSuggestionId = activeRole ? suggestedRoleId(rolePlayers, activeRole) : null;

  const assignSlot = (slotIdx: number, cardId: string) => {
    setSlots(current => {
      const next = [...current];
      const prevIdx = next.indexOf(cardId);
      if (prevIdx !== -1 && prevIdx !== slotIdx) next[prevIdx] = next[slotIdx];
      next[slotIdx] = cardId;
      return next;
    });
    setPickingSlot(null);
  };

  const swapSlots = (from: number, to: number) => {
    if (from === to) return;
    setSlots(current => {
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };

  const handleAutoFill = () => {
    const picked = autoPickDreamTeamIds(ownedIds, formationId, albumLevels);
    if (picked.length < 11) {
      toast.error('Você precisa de pelo menos 11 cartas no Álbum para montar o Time dos Sonhos.');
      return;
    }
    setSlots(picked);
    const chosenCards = picked.map(id => cardById.get(id)).filter((p): p is Player => !!p);
    const asRoleable: RoleablePlayer[] = chosenCards.map((p, idx) => ({ ...p, matchRole: formationRoles[idx] ?? p.position }));
    setCaptain(suggestedRoleId(asRoleable, 'captain'));
    setPenaltyTaker(suggestedRoleId(asRoleable, 'penalty'));
    setFreeKickTaker(suggestedRoleId(asRoleable, 'freeKick'));
  };

  const openPicker = (index: number) => {
    setPickerQuery('');
    setPickerFilter('fit');
    setPickerSort('fit');
    setPickerRarity('all');
    setPickingSlot(index);
  };

  const handleFieldClick = (player: Player, index: number) => {
    if (activeRole) {
      if (activeRole === 'captain') setCaptain(player.id);
      else if (activeRole === 'penalty') setPenaltyTaker(player.id);
      else setFreeKickTaker(player.id);
      setActiveRole(null);
      return;
    }
    openPicker(index);
  };

  const handleEmptyClick = (index: number) => {
    setActiveRole(null);
    openPicker(index);
  };

  const cleanName = name.replace(/\s+/g, ' ').trim();
  const canSave = cleanName.length >= 2 && filledCount === 11 && !busy;

  const handleSave = async () => {
    if (!canSave) return;
    setBusy(true);
    setError('');
    try {
      const playerIds = slots.filter((id): id is string => !!id);
      const idSet = new Set(playerIds);
      await saveDreamTeam({
        name: cleanName,
        crestId,
        formationId,
        coachId,
        playStyle,
        playerIds,
        captain: captain && idSet.has(captain) ? captain : undefined,
        penaltyTaker: penaltyTaker && idSet.has(penaltyTaker) ? penaltyTaker : undefined,
        freeKickTaker: freeKickTaker && idSet.has(freeKickTaker) ? freeKickTaker : undefined,
      });
      toast.success('Time dos Sonhos salvo no seu perfil.');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o Time dos Sonhos.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError('');
    try {
      await saveDreamTeam(null);
      toast.success('Time dos Sonhos removido do perfil.');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível remover agora.');
    } finally {
      setBusy(false);
    }
  };

  const pickingRole = pickingSlot !== null ? formationRoles[pickingSlot] : null;
  const usedSet = useMemo(() => new Set(slots.filter((id): id is string => !!id)), [slots]);
  const pickerRarities = useMemo(
    () => RARITY_ORDER.filter(rarity => ownedCards.some(card => card.rarity === rarity)),
    [ownedCards],
  );
  // Cada opção traz o encaixe na vaga; por padrão quem encaixa melhor vem primeiro.
  const pickerCards = useMemo(() => {
    if (pickingSlot === null || !pickingRole) return [];
    const q = fold(pickerQuery.trim());
    const isGk = pickingRole === 'GK';
    const fitRank = { native: 0, secondary: 1, off: 2 } as const;
    const power = (card: Player) => card.overall + getCompetitionAlbumBonus(card);
    return ownedCards
      .filter(card => {
        if (q && !fold(`${card.shortName} ${card.fullName ?? ''} ${card.club} ${card.nation}`).includes(q)) return false;
        if (pickerRarity !== 'all' && card.rarity !== pickerRarity) return false;
        if (pickerFilter === 'all') return true;
        return isGk
          ? card.position === 'GK'
          : card.position !== 'GK' && (samePrimaryPosition(card.position, pickingRole) || secondaryPositionMatches(card.secondaryPositions ?? [], pickingRole));
      })
      .map(card => ({ card, fit: positionFit(card, pickingRole) }))
      .sort((a, b) => {
        if (pickerSort === 'name') return a.card.shortName.localeCompare(b.card.shortName, 'pt-BR');
        if (pickerSort === 'rarity') return RARITY_ORDER.indexOf(a.card.rarity) - RARITY_ORDER.indexOf(b.card.rarity) || power(b.card) - power(a.card);
        if (pickerSort === 'overall') return power(b.card) - power(a.card);
        return fitRank[a.fit] - fitRank[b.fit] || power(b.card) - power(a.card);
      });
  }, [ownedCards, pickingSlot, pickingRole, pickerQuery, pickerFilter, pickerRarity, pickerSort]);

  return (
    <>
      <GameModal
        open={open}
        onOpenChange={next => { if (!next && !busy) onClose(); }}
        title="Time dos Sonhos"
        size="xl"
        footer={(
          <ModalActions stack>
            {initial ? (
              <Button type="button" intent="ghost" disabled={busy} onClick={() => void handleRemove()} className="mr-auto text-[var(--ui-danger)]">
                Remover time
              </Button>
            ) : null}
            <Button type="button" intent="ghost" disabled={busy} onClick={onClose}>Cancelar</Button>
            <Button type="button" intent="primary" disabled={!canSave} onClick={() => void handleSave()}>
              {busy ? 'Salvando…' : 'Salvar no perfil'}
            </Button>
          </ModalActions>
        )}
      >
        {ownedCards.length < 11 ? (
          <EmptyState
            title="Álbum ainda em construção"
            description={`Você tem ${ownedCards.length} de 11 cartas necessárias no Álbum. Abra pacotes ou jogue competições para montar seu Time dos Sonhos.`}
          />
        ) : (
          <div className="space-y-4">
            {error ? <StatusBanner tone="danger" title="Não foi possível salvar">{error}</StatusBanner> : null}

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
              {/* Campo interativo */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[var(--ui-line-subtle)] pb-4">
                  <dl className="flex w-full items-center justify-center gap-5 sm:w-auto">
                    {filledCount < 11 ? (
                      <>
                        <div>
                          <dd className="font-display text-4xl leading-none tabular-nums text-[var(--ui-warning)]">{11 - filledCount}</dd>
                          <dt className="mt-1 text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{filledCount === 10 ? 'Vaga livre' : 'Vagas livres'}</dt>
                        </div>
                        <div className="h-9 w-px bg-[var(--ui-line-subtle)]" aria-hidden="true" />
                      </>
                    ) : null}
                    <div>
                      <dd className="font-display text-4xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{avgOverall}</dd>
                      <dt className="mt-1 text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Overall</dt>
                    </div>
                    <div className="h-9 w-px bg-[var(--ui-line-subtle)]" aria-hidden="true" />
                    <div>
                      <dd className="font-display text-4xl leading-none tabular-nums text-[var(--ui-success)]">{chemData.total}</dd>
                      <dt className="mt-1 text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Química</dt>
                    </div>
                  </dl>
                  <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                    <Button type="button" intent="secondary" size="small" disabled={filledCount === 0} onClick={() => setChemistryOpen(true)}>Ver química</Button>
                    <Button type="button" intent="secondary" size="small" onClick={handleAutoFill}>Montar melhor XI</Button>
                  </div>
                </div>

                {activeRole ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ui-brand)]/50 bg-[var(--ui-brand-soft)] px-3 py-2 text-xs font-semibold text-[var(--ui-brand-strong)]">
                    <span>Toque em um titular no campo para definir a função.</span>
                    <button type="button" onClick={() => setActiveRole(null)} className="font-bold underline">Cancelar</button>
                  </div>
                ) : null}

                <FormationField
                  formation={formation}
                  players={slotPlayers}
                  showAlbumLevel
                  showPositionFit
                  albumLevels={albumLevels}
                  showChemLines
                  chemLinks={chemLinks}
                  effectiveStats={effectiveStats}
                  onPlayerClick={handleFieldClick}
                  onEmptyClick={handleEmptyClick}
                  onPlayerDrop={swapSlots}
                  roleSelection={activeRole}
                  roleMetrics={roleMetrics}
                  roleSuggestionId={roleSuggestionId}
                />
                <dl className="space-y-1 text-xs text-[var(--ui-text-muted)]">
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                    <dt className="font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Conexões</dt>
                    {([['club', 'Mesmo clube'], ['nation', 'Mesma nação'], ['country', 'Mesmo país do clube']] as const).map(([type, label]) => (
                      <dd key={type} className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-0.5 w-3 rounded" style={{ background: CHEM_LINK_COLOR[type] }} />
                        {label}
                      </dd>
                    ))}
                  </div>
                </dl>
                <p className="text-center text-xs text-[var(--ui-text-muted)]">
                  Toque em uma posição para escolher uma carta do Álbum ou arraste para trocar de lugar.
                </p>
              </div>

              {/* Controles laterais */}
              <div className="space-y-4">
                <Section title="Identidade">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setCrestPickerOpen(true)}
                      aria-label="Trocar escudo"
                      className="flex shrink-0 flex-col items-center gap-1 rounded-xl border border-[var(--ui-line-strong)] bg-[var(--ui-panel-inset)] px-3 pb-1.5 pt-2.5 transition hover:border-[var(--ui-brand)]"
                    >
                      <Crest crestId={crestId} name={cleanName || 'Time'} size={44} />
                      <span className="text-[11px] font-bold text-[var(--ui-text-muted)]">Trocar</span>
                    </button>
                    <label className="min-w-0 flex-1 space-y-1">
                      <span className="text-xs font-semibold text-[var(--ui-text-muted)]">Nome do time</span>
                      <Input
                        value={name}
                        onChange={e => setName(e.currentTarget.value.slice(0, 24))}
                        placeholder="Ex.: Imortais FC"
                        maxLength={24}
                        className="w-full"
                      />
                    </label>
                  </div>
                </Section>

                <Section title="Formação">
                  <div className="grid grid-cols-3 gap-2">
                    {FORMATIONS.map(f => (
                      <button key={f.id} type="button" aria-pressed={formationId === f.id} onClick={() => setFormationId(f.id)} className={`${optionCard(formationId === f.id)} py-3 font-display text-2xl leading-none ${formationId === f.id ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]'}`}>{f.name}</button>
                    ))}
                  </div>
                </Section>

                <Section title="Técnico">
                  <button
                    type="button"
                    onClick={() => setCoachPickerOpen(true)}
                    className="flex w-full items-center gap-3 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] p-2 text-left transition hover:border-[var(--ui-brand)]"
                  >
                    {coach.photoUrl ? (
                      <img src={coach.photoUrl} alt="" referrerPolicy="no-referrer" className="h-14 w-11 shrink-0 rounded-lg object-cover" style={{ objectPosition: 'center top' }} />
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-[var(--ui-text)]">{coach.name}</span>
                      <span className="block truncate text-xs text-[var(--ui-text-muted)]">{coach.specialAbilityName}</span>
                      <span className="block truncate text-xs text-[var(--ui-text-muted)]">Formação preferida {coach.preferredFormation}</span>
                    </span>
                    <span className="shrink-0 pr-1 text-xs font-bold text-[var(--ui-brand-strong)]">Trocar</span>
                  </button>
                </Section>

                <Section title="Tática">
                  <div className="grid grid-cols-2 gap-2">
                    {TACTICS.map(t => (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={playStyle === t.id}
                        onClick={() => setPlayStyle(t.id)}
                        className={`${optionCard(playStyle === t.id)} flex-col gap-2 py-3.5`}
                      >
                        <TacticIcon tactic={t.id} size={56} />
                        <span className="min-w-0 leading-tight">
                          <span className={`block text-sm font-bold ${playStyle === t.id ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]'}`}>{t.name}</span>
                          <span className="mt-0.5 block text-[11px] text-[var(--ui-text-muted)]">{t.short}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </Section>

                {filledCount > 0 ? (
                  <RolesSelector
                    players={rolePlayers}
                    captainId={captain}
                    penaltyTakerId={penaltyTaker}
                    freeKickTakerId={freeKickTaker}
                    onActivateRole={role => setActiveRole(cur => cur === role ? null : role)}
                    activeRole={activeRole}
                  />
                ) : null}
              </div>
            </div>
          </div>
        )}

      {filledCount > 0 ? (
        <TeamChemistryModal open={chemistryOpen} onOpenChange={setChemistryOpen} starters={filledPlayers} coachName={coach.name} chemistry={chemData} />
      ) : null}

      {/* Seletores aninhados no modal do editor: fora dele, o foco do pai briga com o seletor e a rolagem volta ao topo. */}
      <CrestPicker
        open={crestPickerOpen}
        onOpenChange={setCrestPickerOpen}
        selectedId={crestId ?? null}
        unlockedIds={[]}
        allowedIds={CLUB_CREST_IDS}
        onPick={id => setCrestId(id ?? undefined)}
      />

      <GameModal
        open={coachPickerOpen}
        onOpenChange={setCoachPickerOpen}
        title="Escolha o técnico"
        size="wide"
        footer={<ModalActions><Button type="button" intent="primary" onClick={() => setCoachPickerOpen(false)}>Usar {coachShortName(coach.id, coach.name)}</Button></ModalActions>}
      >
        <CoachStage coaches={availableCoaches} selectedId={coachId} onSelect={setCoachId} />
      </GameModal>

      {/* Modal de escolha de carta do Álbum para a vaga clicada */}
      <GameModal
        open={pickingSlot !== null}
        onOpenChange={next => { if (!next) setPickingSlot(null); }}
        title={pickingRole ? `Escolher ${POS_NAME_PT[pickingRole] ?? pickingRole} (${POS_PT[pickingRole] ?? pickingRole})` : 'Escolher carta'}
        subtitle="Cartas do seu Álbum"
        size="wide"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
              <Input
                value={pickerQuery}
                onChange={e => setPickerQuery(e.currentTarget.value)}
                placeholder="Buscar jogador, clube ou país..."
                aria-label="Buscar carta no Álbum"
                className="w-full pl-8"
              />
            </div>
            <div className="flex gap-1.5">
              <Chip selected={pickerFilter === 'fit'} onClick={() => setPickerFilter('fit')}>Da posição</Chip>
              <Chip selected={pickerFilter === 'all'} onClick={() => setPickerFilter('all')}>Todas ({ownedCards.length})</Chip>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SelectMenu
              label="Ordenar cartas por"
              value={pickerSort}
              onChange={setPickerSort}
              appearance="neutral"
              className="w-44"
              buttonClassName="w-full justify-between"
              options={SORT_OPTIONS.map(o => ({ ...o, label: <span className="block truncate pl-1">{o.text}</span> }))}
            />
            <SelectMenu
              label="Filtrar por raridade"
              value={pickerRarity}
              buttonLabel={<span className="block truncate pl-1">{pickerRarity === 'all' ? 'Raridade' : RARITY_TEXT[pickerRarity]}</span>}
              onChange={setPickerRarity}
              appearance="neutral"
              className="w-44"
              buttonClassName="w-full justify-between"
              options={[
                { value: 'all', text: 'Todas', label: <span className="block truncate pl-1">Todas</span> },
                ...pickerRarities.map(r => ({ value: r, text: RARITY_TEXT[r], color: getRarityColor(r), label: <span className="block truncate pl-1">{RARITY_TEXT[r]}</span> })),
              ]}
            />
            <span className="ml-auto text-xs text-[var(--ui-text-muted)]" aria-live="polite">{pickerCards.length} {pickerCards.length === 1 ? 'carta' : 'cartas'}</span>
          </div>

          {pickerCards.length === 0 ? (
            <EmptyState
              title="Nenhuma carta encontrada"
              description={pickerFilter === 'fit' ? 'Tente alternar para "Todas" para ver o resto do seu Álbum.' : 'Nenhuma carta bateu com essa busca.'}
            />
          ) : (
            <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(130px,1fr))] justify-items-center gap-x-2 gap-y-4 overflow-y-auto py-1">
              {pickerCards.slice(0, 60).map(({ card, fit }) => {
                const inSquad = usedSet.has(card.id);
                const isCurrent = pickingSlot !== null && slots[pickingSlot] === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => { if (pickingSlot !== null) assignSlot(pickingSlot, card.id); }}
                    className={`flex flex-col items-center gap-2 rounded-xl p-1 transition ${inSquad && !isCurrent ? 'opacity-65 hover:opacity-100' : ''}`}
                  >
                    <span className={`relative block rounded-xl transition ${isCurrent ? 'ring-2 ring-[var(--ui-brand)]' : 'hover:scale-[1.03]'}`}>
                      <PlayerCard player={card} compact lite showAlbumLevel albumLevel={albumLevels[card.id]} />
                      {inSquad ? (
                        <span className="absolute right-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--ui-brand-strong)]">
                          {isCurrent ? 'Atual' : 'No XI'}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--ui-text)]">
                      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: FIT_TAG[fit].border }} />
                      {FIT_TAG[fit].text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </GameModal>
      </GameModal>
    </>
  );
}
