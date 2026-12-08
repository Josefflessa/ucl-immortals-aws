// UCL Immortals — SquadEditor
// THE single source of truth for the squad-editing UI, shared by the post-draft "Revisão do
// elenco" screen AND the in-league "MEU TIME" tab. Both used to be near-duplicates; now any
// change here shows up in both. It's purely presentational: data + callbacks come from props,
// so each host wires its own state (drafted players vs the league team) and actions.
import TacticIcon from './TacticIcon';
import TraitIcon from './TraitIcon';
import { CardIcon, InjuryIcon } from './StatusIcon';
import { Armchair, ArrowLeftRight, GraduationCap, Info, Minus, Plus, Repeat, Star, TriangleAlert } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { useChemistryOff } from '../../hooks/useChemistryOff';
import { GameContext } from '../../contexts/game/provider';
import { matchPlanAllowed, philosophyAllowed } from '@shared/game/ruleset';
import { useContext, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { playSound } from '../../audio/uiSound';
import { FORMATIONS, COACHES, getRarityColor, getTacticById, PLAYER_SPECIALIZATIONS, Player, POS_PT, displaySecondaries, type PlayerSpecialization } from '@shared/game/gameData';
import {
  calculateChemistry, getPlayerEffectiveStats, getChemistryLinks, getEvolutionLevel,
  MAX_RESERVE_PLAYERS, OOP_STAT_MULT,
  PREFERRED_FORMATION_CHEM_BONUS, getChemistryBonus, MARTIR_DISTRIBUTION_PER_WIN, martirDistributionLimit, PADRINHO_AFILHADO_BOOST, PADRINHO_GOALS_PER_BOOST, captainBoostFromStarters,
  computeCharacteristicBoosts, evolvePointsSpent, evolvePointsBudget, EVOLVE_LEVEL_THRESHOLDS, EVOLVE_POINTS, SPECIALIZATION_LEVEL, SPECIALIZATION_UNLOCK_COST, positionFit, type EffectiveStats,
} from '@shared/game/gameEngine';
import { type AttrKey } from '@shared/game/traits';
import type { MatchPlan } from '@shared/game/gameEngine';
import { samePositionForSlot } from '@shared/game/positions';
import FormationField, { CHEM_LINK_COLOR } from './FormationField';
import CoachStadiumPanel from './CoachStadiumPanel';
import { coachPrimePhotoUrl } from '@shared/game/stadium';
import PlayerCard, { getCardVariants } from './PlayerCard';
import PlayerPortrait from './PlayerPortrait';
import RolesSelector, { roleMetricFor, suggestedRoleId, type GameRole, type RoleablePlayer } from './RolesSelector';
import TacticSelector from './TacticSelector';
import MatchPlanSelector from './MatchPlanSelector';
import FormationSelector from './FormationSelector';
import TeamChemistryModal from './TeamChemistryModal';
import PlayerSheet from './player-sheet/PlayerSheet';
import { buildPlayerSheet } from './player-sheet/playerSheetModel';
import CoachMasteryButton from './CoachMasteryButton';
import SquadHud from './club/SquadHud';
import SquadQuickBar from './club/SquadQuickBar';
import { squadEffectiveStats } from '../../lib/squadEffectiveStats';
import { Button, GameModal, ModalActions, Select } from '../../design-system';
import PlayerSheetModal from './PlayerSheetModal';
import CoinIcon from './CoinIcon';
import { activeMasteryNodes, type CoachMasteryBook } from '@shared/game/coachMastery';
import { teamMasteryInput } from '@shared/game/engine/mastery';
import { getFormation } from '@shared/game/formationVariants';

interface SquadEditorProps {
  /** Reservas que o banco comporta (as regras personalizadas mudam o padrão). */
  reserveLimit?: number;
  players: Player[];                 // full squad (first 11 = XI, rest = bench)
  coachId: string;
  formationId: string;
  playStyle: string;
  matchPlan?: MatchPlan;
  captain?: string | null;
  penaltyTaker?: string | null;
  freeKickTaker?: string | null;
  onSetFormation: (id: string) => void;
  onSetPlayStyle: (id: string) => void;
  onSetMatchPlan?: (plan: MatchPlan) => void;
  onSetCaptain: (id: string) => void;
  onSetPenaltyTaker: (id: string) => void;
  onSetFreeKickTaker: (id: string) => void;
  onSwap: (indexA: number, indexB: number) => void;
  onSetMartirTargets?: (playerId: string, targetIds: string[], distribution: Record<string, number>) => void;
  onSetPadrinhoTarget?: (playerId: string, targetId: string) => void; // 🤵 pick the godchild ("" = automatic)
  showCoachCard?: boolean;           // the manager card (default on)
  footer?: React.ReactNode;          // host-specific action (e.g. "INICIAR DRAFT")
  isKnockout?: boolean;              // 🍿 phase: drives the Pipoqueiro league(+)/knockout(−) preview
  // 🟨🟥🩹 Disponibilidade (suspensão/lesão/amarelos) por playerId + ação de fisioterapia.
  availability?: Record<string, { yellows: number; banned: number; injured: number }>;
  onHealInjury?: (playerId: string) => void;
  canAffordPhysio?: boolean;
  physioFree?: boolean;
  physioCost?: number;               // 🏥 custo da fisioterapia (mostrado no botão + confirmação)
  // ⭐ Técnico Prime (Fase 2): evolução via critério + pontos (só no MEU TIME).
  coachPrime?: boolean;
  /** 🎓 Filosofia de Jogo of the team in this competition (absent before it starts). */
  coachMastery?: CoachMasteryBook;
  /** Missions completed / bets won in this competition (Filosofia: Patrocínio). */
  points?: number;
  analysisLevel?: number;            // 🔎 Núcleo de Análise: progressão de formação/tática.
  stadiumProjectLevel?: number;      // 🏟️ Nível 5 usa a imagem do estádio Prime.
  wins?: number;
  onEvolvePrime?: () => void;
  // ⭐ Cartas Evoluídas: cada nível libera 6 pontos para distribuir (só no MEU TIME).
  onSetEvolvePoint?: (playerId: string, attr: AttrKey, delta: number) => void;
  onSetAutoEvolveAttribute?: (playerId: string, attr: AttrKey | null) => void;
  onUnlockSpecialization?: (playerId: string) => void;
  onChooseSpecialization?: (playerId: string, specialization: PlayerSpecialization) => void;
  onResetEvolvePoints?: (playerId: string) => void;
}

// Atributos com rótulo pt-br (alocador da Carta Evoluída).
const EVOLVE_ATTRS: { key: AttrKey; label: string }[] = [
  { key: 'pace', label: 'RITMO' }, { key: 'shooting', label: 'FINALIZAÇÃO' }, { key: 'passing', label: 'PASSE' }, { key: 'dribbling', label: 'DRIBLE' },
  { key: 'defending', label: 'DEFESA' }, { key: 'physical', label: 'FÍSICO' }, { key: 'vision', label: 'VISÃO' }, { key: 'composure', label: 'COMPOSTURA' },
];

export default function SquadEditor({
  reserveLimit = MAX_RESERVE_PLAYERS,
  players, coachId, formationId, playStyle,
  matchPlan,
  captain, penaltyTaker, freeKickTaker,
  onSetFormation, onSetPlayStyle, onSetMatchPlan, onSetCaptain, onSetPenaltyTaker, onSetFreeKickTaker, onSwap, onSetMartirTargets, onSetPadrinhoTarget,
  showCoachCard = true, footer, isKnockout = false,
  availability, onHealInjury, canAffordPhysio, physioFree = false, physioCost = 150,
  coachPrime, coachMastery, points, analysisLevel = 1, stadiumProjectLevel = 1, wins, onEvolvePrime,
  onSetEvolvePoint, onSetAutoEvolveAttribute, onUnlockSpecialization, onChooseSpecialization, onResetEvolvePoints,
}: SquadEditorProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [chemOpen, setChemOpen] = useState(false);
  const chemOff = useChemistryOff();
  const rules = useContext(GameContext)?.state.ruleSet;
  const philosophyOn = philosophyAllowed(rules);
  // 🔍 Ver o card do jogador em tela cheia (só visualização).
  // 🏥 Fisioterapia: guarda o id do jogador aguardando CONFIRMAÇÃO (nada de comprar num clique só).
  const [confirmPhysioFor, setConfirmPhysioFor] = useState<string | null>(null);
  // Atalho de troca: segurar uma reserva arma o modo de substituição; o titular
  // escolhido no campo só é trocado depois da confirmação do usuário.
  const [pendingSwap, setPendingSwap] = useState<{ fromIndex: number; toIndex: number } | null>(null);
  const [benchSwapSourceIndex, setBenchSwapSourceIndex] = useState<number | null>(null);
  const [starterSwapSourceIndex, setStarterSwapSourceIndex] = useState<number | null>(null);
  const [benchDraggingIndex, setBenchDraggingIndex] = useState<number | null>(null);
  const [activeRole, setActiveRole] = useState<GameRole | null>(null);
  const [fieldSettingsPanel, setFieldSettingsPanel] = useState<'formation' | 'tactic' | 'coach' | null>(null);
  const fieldPreviewRef = useRef<HTMLDivElement>(null);
  const benchHoldTimerRef = useRef<number | null>(null);
  const benchHoldClickGuardRef = useRef(false);
  const benchSwapRevealPendingRef = useRef(false);
  const benchDragClickGuardRef = useRef(false);
  const benchPointerStartRef = useRef<{ index: number; x: number; y: number } | null>(null);
  const [isDesktopInput, setIsDesktopInput] = useState(false);

  // Native HTML5 dragging is reliable with a mouse/trackpad and gives the same
  // interaction as the titular cards. Touch devices keep the long-press shortcut
  // because native draggable elements are inconsistent on mobile browsers.
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setIsDesktopInput(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  // 🟨🟥🩹 Badge de disponibilidade de um jogador (ou null se está tudo certo).
  const availBadge = (playerId: string): { icon: ReactNode; txt: string; color: string } | null => {
    const a = availability?.[playerId];
    if (!a) return null;
    if (a.banned > 0) return { icon: <CardIcon color="red" />, txt: `SUSP · ${a.banned} ${a.banned === 1 ? 'JOGO' : 'JOGOS'}`, color: '#EF4444' };
    if (a.injured > 0) return { icon: <InjuryIcon />, txt: `LESÃO · ${a.injured} ${a.injured === 1 ? 'JOGO' : 'JOGOS'}`, color: '#F59E0B' };
    if (a.yellows > 0) return { icon: <CardIcon color="yellow" />, txt: `×${a.yellows}`, color: '#EAB308' };
    return null;
  };
  const disciplineChips = (playerId: string) => {
    const a = availability?.[playerId];
    if (!a) return [];
    return [
      ...(a.yellows > 0 ? [{ key: 'yellow', icon: <CardIcon color="yellow" />, label: `${a.yellows}`, title: `${a.yellows} cartão${a.yellows === 1 ? '' : 'ões'} amarelo${a.yellows === 1 ? '' : 's'}`, color: '#EAB308' }] : []),
      ...(a.banned > 0 ? [{ key: 'banned', icon: <CardIcon color="red" />, label: `${a.banned}J`, title: `Suspenso por ${a.banned} jogo${a.banned === 1 ? '' : 's'}`, color: '#EF4444' }] : []),
      ...(a.injured > 0 ? [{ key: 'injured', icon: <InjuryIcon />, label: `${a.injured}J`, title: `Lesionado por ${a.injured} jogo${a.injured === 1 ? '' : 's'}`, color: '#F59E0B' }] : []),
    ];
  };

  const formation = getFormation(formationId);
  const activeTactic = getTacticById(playStyle);
  const coach = COACHES.find(c => c.id === coachId);
  const coachDisplayPhoto = (coachPrime && coachPrimePhotoUrl(coachId)) || coach?.photoUrl;
  // These calculations are shared by the field, player cards and detail modal.
  // Keep them stable while the user only changes the selected card; this avoids
  // recalculating the whole squad just to open/close or browse the modal.
  const xi = useMemo(() => players.slice(0, 11), [players]);
  const bench = useMemo(() => players.slice(11), [players]);
  const formationRoles = useMemo(() => formation?.positions.map(p => p.role) ?? [], [formation]);
  const masteryNodes = useMemo(() => activeMasteryNodes({ coachId, coachMastery }), [coachId, coachMastery]);
  const chemData = useMemo(() => calculateChemistry(xi, coachId, formationRoles, formationId, bench, masteryNodes), [xi, coachId, formationRoles, formationId, bench, masteryNodes]);
  const chemLinks = useMemo(() => getChemistryLinks(xi), [xi, coachId]);
  const captainBoost = useMemo(() => captainBoostFromStarters(xi, captain ?? undefined) ?? undefined, [xi, captain]);
  const masteryInput = useMemo(() => teamMasteryInput({
    coachId, coachPrime, coachMastery, formationId, captain: captain ?? undefined,
    penaltyTaker: penaltyTaker ?? undefined, freeKickTaker: freeKickTaker ?? undefined, credits: points,
  }), [coachId, coachPrime, coachMastery, formationId, captain, penaltyTaker, freeKickTaker, points]);
  const charBoosts = useMemo(() => computeCharacteristicBoosts(players, chemData.total, formationRoles, masteryInput), [players, chemData.total, formationRoles, masteryInput]); // 🩸❤️🪑 team-effect characteristics

  // A química usa o verde como identidade visual fixa nesta síntese do elenco;
  // o valor continua indicando o nível real, sem mudar o cálculo.
  const chemColor = '#22C55E';

  const teamOverall = useMemo(() => xi.length === 11
    ? Math.round(xi.reduce((sum, p, idx) => {
      const eff = getPlayerEffectiveStats(p, chemData.individual[p.id] ?? 0, chemData.outOfPosition[p.id] ?? false, coachId, chemData.total, playStyle, { captainBoost, charBoosts, isKnockout, formationId, coachPrime, analysisLevel, role: formationRoles[idx] ?? p.position, isSecondary: chemData.secondaryPos[p.id] ?? false, credits: points });
      return sum + eff.overall;
    }, 0) / 11)
    : null, [xi, chemData, coachId, playStyle, captainBoost, charBoosts, isKnockout, formationId, coachPrime, analysisLevel, formationRoles, points]);

  // Meu Time is the only card context that renders effective values. Draft, shop and
  // reinforcement pickers omit this map and therefore keep the card's own values.
  const effectiveStatsById: Record<string, EffectiveStats> = useMemo(() => squadEffectiveStats({
    players, coachId, formationId, playStyle, captain, isKnockout, coachPrime, analysisLevel, credits: points,
    coachMastery, penaltyTaker, freeKickTaker,
  }), [players, coachId, formationId, playStyle, captain, isKnockout, coachPrime, analysisLevel, points, coachMastery, penaltyTaker, freeKickTaker]);

  const rolePlayers: RoleablePlayer[] = useMemo(() => xi.map((player, idx) => ({
    ...player,
    matchRole: formationRoles[idx] ?? player.position,
    effectiveOverall: effectiveStatsById[player.id]?.overall,
    effectiveStats: effectiveStatsById[player.id],
  })), [xi, formationRoles, effectiveStatsById]);
  const roleMetrics = useMemo(() => activeRole
    ? Object.fromEntries(rolePlayers.map(player => [player.id, roleMetricFor(player, activeRole, masteryNodes)]))
    : {}, [activeRole, rolePlayers, masteryNodes]);
  const roleSuggestionId = activeRole ? suggestedRoleId(rolePlayers, activeRole, masteryNodes) : null;

  const getChemPreview = (candidateIdx: number) => {
    if (selectedIndex === null) return { total: chemData.total, diff: 0 };
    const temp = [...players];
    const swap = temp[selectedIndex];
    temp[selectedIndex] = temp[candidateIdx];
    temp[candidateIdx] = swap;
    const preview = calculateChemistry(temp.slice(0, 11), coachId, formationRoles, formationId, temp.slice(11), masteryNodes);
    return { total: preview.total, diff: preview.total - chemData.total };
  };

  const selectedPlayer = selectedIndex !== null ? players[selectedIndex] : null;
  // The sheet (numbers, sources, explanations) comes from the same model as the report modal.
  const selectedSheet = useMemo(() => (selectedPlayer && selectedIndex !== null ? buildPlayerSheet({
    player: selectedPlayer,
    players,
    index: selectedIndex,
    coachId,
    formationId,
    playStyle,
    captainId: captain,
    isKnockout,
    coachPrime,
    analysisLevel,
    stadiumProjectLevel,
    credits: points,
    coachMastery,
    penaltyTaker,
    freeKickTaker,
  }) : null), [selectedPlayer, selectedIndex, players, coachId, formationId, playStyle, captain, isKnockout, coachPrime, analysisLevel, stadiumProjectLevel, points, coachMastery, penaltyTaker, freeKickTaker]);

  const clearBenchHoldTimer = () => {
    if (benchHoldTimerRef.current !== null) {
      window.clearTimeout(benchHoldTimerRef.current);
      benchHoldTimerRef.current = null;
    }
  };

  // On a phone the field is taller than the screen, so centring it hides a whole line of players:
  // align its top under the page header instead (scroll-mt on the field's wrapper).
  const scrollToField = (behavior: ScrollBehavior) => {
    const phone = window.matchMedia('(max-width: 1023px)').matches;
    fieldPreviewRef.current?.scrollIntoView({ behavior, block: phone ? 'start' : 'center' });
  };

  const revealFieldPreview = () => {
    clearBenchHoldTimer();
    // Scroll only after the reserve touch is released. Scrolling while the
    // pointer is still down can retarget its synthetic click to a field card.
    scrollToField('auto');
  };

  const startBenchSwapSelection = () => {
    const start = benchPointerStartRef.current;
    if (!start) return;
    setBenchSwapSourceIndex(start.index);
    setStarterSwapSourceIndex(null);
    setActiveRole(null);
    setSelectedIndex(null);
    // Releasing the long press also produces a click on the reserve card. That
    // click must not reopen its player modal after the shortcut was armed.
    benchHoldClickGuardRef.current = true;
    benchSwapRevealPendingRef.current = true;
  };

  const handleBenchPointerDown = (event: PointerEvent<HTMLDivElement>, index: number) => {
    if (isDesktopInput || activeRole) return;
    if (event.button !== 0) return;
    clearBenchHoldTimer();
    benchPointerStartRef.current = { index, x: event.clientX, y: event.clientY };
    // The gesture is intentionally a long press for every input type. It only
    // reveals the field and arms a selection; the next click chooses the target.
    benchHoldTimerRef.current = window.setTimeout(startBenchSwapSelection, 280);
  };

  const handleBenchPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (isDesktopInput) return;
    const start = benchPointerStartRef.current;
    if (!start) return;
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (distance > 12) {
      clearBenchHoldTimer();
      benchPointerStartRef.current = null;
    }
  };

  const handleBenchPointerEnd = () => {
    if (isDesktopInput) return;
    clearBenchHoldTimer();
    benchPointerStartRef.current = null;
    if (benchSwapRevealPendingRef.current) {
      benchSwapRevealPendingRef.current = false;
      window.requestAnimationFrame(revealFieldPreview);
    }
    // The long press itself is followed by a synthetic click in browsers.
    // Ignore that one click, then restore normal reserve-card selection.
    if (benchHoldClickGuardRef.current) {
      window.setTimeout(() => { benchHoldClickGuardRef.current = false; }, 0);
    }
  };

  const handleBenchDragStart = (event: DragEvent<HTMLDivElement>, index: number) => {
    if (!isDesktopInput) return;
    clearBenchHoldTimer();
    benchPointerStartRef.current = null;
    benchDragClickGuardRef.current = true;
    setBenchDraggingIndex(index);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    event.dataTransfer.setData('application/x-ucl-player-index', String(index));

    // Use the complete compact card as the native ghost, rather than only the
    // portrait nested inside it.
    const cardElement = event.currentTarget.querySelector<HTMLElement>('[data-player-card="true"]') ?? event.currentTarget;
    const cardRect = cardElement.getBoundingClientRect();
    event.dataTransfer.setDragImage(cardElement, cardRect.width / 2, cardRect.height / 2);
  };

  const handleBenchDragEnd = () => {
    setBenchDraggingIndex(null);
    window.setTimeout(() => { benchDragClickGuardRef.current = false; }, 0);
  };

  const requestPlayerSwap = (fromIndex: number, toIndex: number) => {
    if (fromIndex < 0 || fromIndex >= players.length || toIndex < 0 || toIndex >= players.length || fromIndex === toIndex) return;
    if (!players[fromIndex] || !players[toIndex]) return;
    setPendingSwap({ fromIndex, toIndex });
  };

  const startStarterSwapSelection = (index: number) => {
    setStarterSwapSourceIndex(index);
    setBenchSwapSourceIndex(null);
    setActiveRole(null);
    setSelectedIndex(null);
  };

  const activateRoleSelection = (role: GameRole) => {
    const nextRole = activeRole === role ? null : role;
    setActiveRole(nextRole);
    if (nextRole) {
      window.requestAnimationFrame(() => scrollToField('smooth'));
    }
  };

  const activeRoleLabel = activeRole === 'captain'
    ? 'CAPITÃO'
    : activeRole === 'penalty'
      ? 'BATEDOR DE PÊNALTI'
      : activeRole === 'freeKick'
        ? 'COBRADOR DE FALTA'
        : null;

  const confirmPlayerSwap = () => {
    if (!pendingSwap) return;
    onSwap(pendingSwap.fromIndex, pendingSwap.toIndex);
    setPendingSwap(null);
    setSelectedIndex(null);
  };

  const pendingFromPlayer = pendingSwap ? players[pendingSwap.fromIndex] : null;
  const pendingToPlayer = pendingSwap ? players[pendingSwap.toIndex] : null;
  const pendingTargetRole = pendingSwap ? formationRoles[pendingSwap.toIndex] : undefined;
  const pendingSourceRole = pendingSwap ? formationRoles[pendingSwap.fromIndex] : undefined;
  const pendingIsStarterSwap = pendingSwap ? pendingSwap.fromIndex < 11 : false;

  return (
    <motion.div initial={false} className="space-y-4 max-lg:flex max-lg:flex-col max-lg:gap-3 max-lg:space-y-0 xl:grid xl:grid-cols-[clamp(360px,calc((100dvh-12rem)*0.585),620px)_minmax(0,1fr)] xl:grid-rows-[repeat(5,auto)_1fr] xl:items-start xl:gap-x-8 xl:gap-y-4 xl:space-y-0">
      {/* Phone: numbers, then the three quick buttons, then the field. Plan and roles come after the bench. PC (xl): the same blocks in the same order down the right column (numbers, quick buttons, bench, plan, roles) with the field fixed beside them. */}
      <div className="lg:hidden max-lg:order-1 xl:col-start-2 xl:row-start-1 xl:block">
        <SquadHud overall={teamOverall} chemistry={chemOff ? null : chemData.total} chemColor={chemColor} onOpenChemistry={() => setChemOpen(true)} />
      </div>
      <div className="space-y-2 lg:hidden max-lg:order-2 xl:col-start-2 xl:row-start-2 xl:block" onPointerDown={event => event.stopPropagation()}>
        <SquadQuickBar formationName={formation?.name ?? formationId} tactic={activeTactic} coach={coach && showCoachCard ? coach : undefined} coachPhoto={coachDisplayPhoto} coachPrime={!!coachPrime} onOpen={setFieldSettingsPanel} />
        {coach && showCoachCard && philosophyOn && <div className="overflow-hidden rounded-lg border border-primary/60"><CoachMasteryButton /></div>}
      </div>
      {/* Desktop: chemistry beside plan + roles (same height), then formation, tactic and
          coach in one full-width row. Mobile keeps the stack. */}
      {/* PC (xl): a química e os atalhos de formação, tática e técnico vêm do HUD e da barra rápida do celular, então esta grade some e só o plano e as funções entram na coluna da direita. */}
      <div className="space-y-4 max-lg:contents lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:contents">
      <div className="space-y-4 max-lg:hidden xl:hidden">
      {/* Team overall + chemistry summary */}
      <div className="rounded-xl p-4 lg:flex lg:h-full lg:flex-col xl:h-auto" style={{ background: '#0F0F1A', border: `1px solid ${chemColor}44` }}>
        {teamOverall !== null && (
          <div className="flex items-center justify-between mb-3 pb-3 border-b" style={{ borderColor: 'var(--ui-surface-3)' }}>
            <span className="text-title-sm leading-none tracking-display" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FFF' }}>GERAL DO TIME</span>
            <span className="text-2xl font-black" style={{ fontFamily: 'var(--font-display), sans-serif', color: 'var(--ui-brand-strong)' }}>{teamOverall}</span>
          </div>
        )}
        {!chemOff && <>
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-title-sm leading-none tracking-display" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FFF' }}>QUÍMICA DO TIME</span>
          <span className="text-2xl font-black tabular-nums" style={{ fontFamily: 'var(--font-display), sans-serif', color: chemColor }}>{chemData.total}</span>
        </div>
        <div className="h-2 rounded-full" style={{ background: 'var(--ui-surface-3)' }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, chemData.total)}%`, background: chemColor }} />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {(() => {
            const g = getChemistryBonus(chemData.total);
            if (g.special === 0) return <span className="text-[13px] text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>Chegue a 50 para liberar o bônus global</span>;
            const chip = 'inline-flex items-center rounded-md border px-2.5 py-1 text-[13px] font-black';
            const chipStyle = { borderColor: 'var(--ui-brand-line)', background: 'var(--ui-brand-soft)', color: 'var(--ui-brand-strong)', fontFamily: 'var(--font-game), sans-serif' };
            return (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Bônus global do time">
                <span className="mr-1 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>Bônus global</span>
                <span className={chip} style={chipStyle}>+{g.passing} passe</span>
                <span className={chip} style={chipStyle}>+{g.pace} ritmo</span>
                <span className={chip} style={chipStyle}>+{g.special} em todos</span>
              </div>
            );
          })()}
          <button
            type="button"
            onClick={() => setChemOpen(true)}
            aria-haspopup="dialog"
            aria-label="Ver a química do time em detalhes"
            className="mx-auto inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:mx-0 text-[13px] font-black uppercase tracking-wider transition-colors hover:bg-[#C9A84A18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
            style={{ color: 'var(--ui-brand-strong)', borderColor: '#C9A84A66', background: '#C9A40A0D', fontFamily: 'var(--font-game), sans-serif' }}
          >
            <Info size={15} aria-hidden="true" />
            <span>Ver química</span>
          </button>
        </div>
        </>}
        <TeamChemistryModal open={chemOpen} onOpenChange={setChemOpen} starters={xi} reserves={bench} coachName={coach?.name} chemistry={chemData} />
      </div>
      </div>

      <div className="space-y-4 max-lg:order-4 xl:contents">

      {onSetMatchPlan && matchPlanAllowed(rules) ? (
        <div className="xl:col-start-2 xl:row-start-4"><MatchPlanSelector value={matchPlan} playStyle={playStyle} onChange={onSetMatchPlan} /></div>
      ) : null}

      <div className="xl:col-start-2 xl:row-start-5"><RolesSelector
        players={rolePlayers}
        captainId={captain}
        penaltyTakerId={penaltyTaker}
        freeKickTakerId={freeKickTaker}
        onActivateRole={activateRoleSelection}
        activeRole={activeRole}
        masteryNodes={masteryNodes}
      /></div>

      </div>

      {/* Controles rápidos do campo: formação e tática em cima, técnico abaixo,
          todos fora da área jogável para nunca cobrir as cartas. */}
      <div className="mt-3 w-full space-y-2 max-lg:hidden lg:col-span-2 lg:mt-0 lg:grid lg:grid-cols-3 lg:items-start lg:gap-2 lg:space-y-0 xl:hidden" onPointerDown={event => event.stopPropagation()}>
        <div className="grid w-full grid-cols-2 gap-2 lg:col-span-2 xl:col-span-1">
          <button
            type="button"
            onClick={() => setFieldSettingsPanel('formation')}
            className="flex min-h-[60px] min-w-0 flex-col justify-center rounded-lg border border-primary/60 bg-[#080F0AEE] px-2 py-2 text-left shadow-lg backdrop-blur-sm transition-colors hover:bg-[#1A2A1A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title="Abrir configurações da formação"
          >
            <span className="block truncate text-caption font-black tracking-wide-caps text-[#B4B4C4]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>FORMAÇÃO</span>
            <span className="flex h-7 min-w-0 items-center truncate whitespace-nowrap text-base font-black leading-tight text-[#F0D77A] sm:text-[17px]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{formation?.name ?? formationId}</span>
          </button>
          <button
            type="button"
            onClick={() => setFieldSettingsPanel('tactic')}
            className="flex min-h-[60px] min-w-0 flex-col justify-center rounded-lg border border-[#818CF899] bg-[#080F0AEE] px-2 py-2 text-left shadow-lg backdrop-blur-sm transition-colors hover:bg-[#1A2A1A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8]"
            title="Abrir configurações da tática"
          >
            <span className="block truncate text-caption font-black tracking-wide-caps text-[#B4B4C4]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>TÁTICA</span>
            <span className="flex h-7 min-w-0 items-center gap-1.5 text-base font-black leading-tight text-[#C7D2FE] sm:text-[17px]" style={{ fontFamily: 'var(--font-display), sans-serif' }}><TacticIcon tactic={activeTactic.id} fallback={activeTactic.icon} size={28} /><span className="min-w-0 truncate whitespace-nowrap">{activeTactic.name}</span></span>
          </button>
        </div>
        {coach && showCoachCard && (
          <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-primary/60 bg-[#080F0AF2] shadow-lg backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setFieldSettingsPanel('coach')}
              className="group flex min-h-[76px] w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#122016] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              title="Abrir informações do treinador e do estádio"
            >
              <span className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md border border-primary/60 bg-[#15151F] sm:h-16 sm:w-16">
                {coachDisplayPhoto ? (
                  <img
                    src={coachDisplayPhoto}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-brand-strong"><GraduationCap size={16} strokeWidth={2.4} aria-hidden="true" /></span>
                )}
                {coachPrime && <img src="/coaches/prime/moldura.webp" alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-caption font-black tracking-wide-caps text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  TREINADOR
                  {coachPrime && <span className="rounded-sm bg-[var(--ui-brand-strong)] px-1.5 py-px text-micro font-black text-[var(--ui-brand-ink)]">PRIME</span>}
                </span>
                <span className="block whitespace-normal break-words text-title-sm font-black leading-ui-tight text-[#F0D77A]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{coach.name}</span>
                <span className="block truncate text-label text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{coach.philosophy}</span>
              </span>
            </button>
            {/* 🎓 Filosofia de Jogo: faixa do próprio card do treinador, com o progresso da Escola. */}
            <CoachMasteryButton />
          </div>
        )}
      </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-10 max-lg:order-3 max-lg:gap-3 xl:contents">
        {formation && (
          <div ref={fieldPreviewRef} className="ui-gesture-surface lg:w-[420px] xl:col-start-1 xl:row-span-6 xl:row-start-1 xl:w-[clamp(360px,calc((100dvh-12rem)*0.585),620px)] xl:justify-self-center xl:self-start xl:sticky xl:top-[var(--squad-sticky-top,6rem)] flex-shrink-0 space-y-2 scroll-mt-6 max-lg:scroll-mt-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)]">
            {(benchSwapSourceIndex !== null || starterSwapSourceIndex !== null) && players[benchSwapSourceIndex ?? starterSwapSourceIndex!] && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-xl border border-primary/40 bg-[#17151B] px-3.5 py-3 text-sm leading-snug"
                style={{ color: '#F4D56A', fontFamily: 'var(--font-game), sans-serif' }}
              >
                <span className="min-w-0 flex-1">
                  {benchSwapSourceIndex !== null
                    ? <>Escolha no campo quem vai sair para entrar <b>{players[benchSwapSourceIndex].shortName}</b>.</>
                    : <>Escolha no campo quem vai trocar com <b>{players[starterSwapSourceIndex!].shortName}</b>.</>}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBenchSwapSourceIndex(null);
                    setStarterSwapSourceIndex(null);
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/40 text-xl font-black text-[#F4D56A] transition-colors hover:bg-[#C9A84A22] xl:h-8 xl:w-8"
                  aria-label="Cancelar escolha de substituição"
                  title="Cancelar"
                >
                  ×
                </button>
              </div>
            )}
            {activeRole && (
              <div
                role="status"
                className="mb-2 flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm leading-snug xl:gap-2 xl:rounded-lg xl:px-3 xl:py-2"
                style={{ color: '#F4D56A', background: '#17151B', borderColor: '#C9A84C66', fontFamily: 'var(--font-game), sans-serif' }}
              >
                <span className="min-w-0 flex-1">
                  <b className="block tracking-widest xl:text-[13px] xl:leading-tight">ESCOLHA O {activeRoleLabel}</b>
                  <span className="mt-1 block text-[13px] text-[#D0CBAE] xl:hidden">Toque em um titular no campo para definir a função.</span>
                  {roleSuggestionId && (() => {
                    const suggestion = xi.find(player => player.id === roleSuggestionId);
                    return suggestion ? (
                      <span className="mt-2 flex items-center gap-2 text-[13px] text-primary xl:mt-1">
                        <span className="h-10 w-8 shrink-0 overflow-hidden rounded bg-[#10101d] xl:h-7 xl:w-6">
                          <PlayerPortrait
                            playerId={suggestion.id}
                            photoUrl={suggestion.photoUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            style={{ objectPosition: 'center top' }}
                          />
                        </span>
                        <span>★ Sugestão: <b>{suggestion.shortName}</b></span>
                      </span>
                    ) : null;
                  })()}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveRole(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/40 text-xl font-black text-[#F4D56A] transition-colors hover:bg-[#C9A84A22]"
                  aria-label="Cancelar escolha da função"
                  title="Cancelar"
                >
                  ×
                </button>
              </div>
            )}
            <FormationField
              formation={formation}
              players={xi}
              showAlbumLevel
              masteryNodes={masteryNodes}
              onPlayerLongPress={startStarterSwapSelection}
              // Reuse the same compact match indicators on the tactical field:
              // suspension (red), injury and accumulated yellows.
              disciplineByPlayer={Object.fromEntries(
                Object.entries(availability ?? {}).map(([playerId, status]) => [playerId, {
                  yellow: status.yellows,
                  red: status.banned > 0,
                  injury: status.injured > 0,
                }]),
              )}
              effectiveStats={effectiveStatsById}
              showChemLines={!activeRole && !chemOff}
              chemLinks={chemLinks}
              roleSelection={activeRole}
              roleMetrics={roleMetrics}
              roleSuggestionId={roleSuggestionId}
              selectedPlayerIndex={selectedIndex}
              positionGuidePlayer={benchSwapSourceIndex !== null
                ? players[benchSwapSourceIndex] ?? null
                : starterSwapSourceIndex !== null
                  ? players[starterSwapSourceIndex] ?? null
                : benchDraggingIndex !== null
                  ? players[benchDraggingIndex] ?? null
                  : null}
              onPlayerClick={(_player, posIndex) => {
                // The synthetic click from a reserve long-press may land on
                // a field card if the page scrolls during that same gesture.
                // Consume it without treating it as the user's target choice.
                if (benchHoldClickGuardRef.current) {
                  benchHoldClickGuardRef.current = false;
                  return;
                }
                if (activeRole) {
                  if (activeRole === 'captain') onSetCaptain(_player.id);
                  if (activeRole === 'penalty') onSetPenaltyTaker(_player.id);
                  if (activeRole === 'freeKick') onSetFreeKickTaker(_player.id);
                  setActiveRole(null);
                  return;
                }
                if (benchSwapSourceIndex !== null) {
                  requestPlayerSwap(benchSwapSourceIndex, posIndex);
                  setBenchSwapSourceIndex(null);
                  return;
                }
                if (starterSwapSourceIndex !== null) {
                  requestPlayerSwap(starterSwapSourceIndex, posIndex);
                  setStarterSwapSourceIndex(null);
                  return;
                }
                setSelectedIndex(posIndex);
              }}
              onPlayerDrop={requestPlayerSwap}
            />
            {!activeRole && (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px]" style={{ fontFamily: 'var(--font-game), sans-serif', color: '#8A8A9A' }}>
                <span className="font-bold tracking-wider text-[var(--ui-text-faint)]">CONEXÕES:</span>
                {([['club', 'Mesmo clube'], ['nation', 'Mesma nação'], ['country', 'Mesmo país do clube']] as const).map(([t, label]) => (
                  <span key={t} className="flex items-center gap-1">
                    <span style={{ width: 12, height: 2.5, borderRadius: 2, background: CHEM_LINK_COLOR[t], display: 'inline-block' }} />
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="flex-1 min-w-0 xl:contents">
          {/* The starters are already on the field, so the card list only shows on larger screens. */}
          <div className="text-caption font-bold tracking-wide-caps mb-3 max-lg:hidden xl:hidden" style={{ color: '#FFF', fontFamily: 'var(--font-game), sans-serif' }}>TITULARES</div>
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-4 max-lg:hidden xl:hidden">
            {xi.map((player, index) => {
              const ab = availBadge(player.id);
              return (
                <div key={player.id} className="relative">
                  <PlayerCard player={player} showAlbumLevel masteryNodes={masteryNodes} effectiveStats={effectiveStatsById[player.id]} chemScore={chemOff ? undefined : chemData.individual[player.id]} showChemistry={!chemOff} compact
                    selected={selectedIndex === index} onClick={() => setSelectedIndex(index)} />
                  {ab && <span className="absolute -top-1 left-1/2 -translate-x-1/2 text-[12px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap z-10"
                    style={{ background: '#0A0A14', color: ab.color, border: `1px solid ${ab.color}88`, fontFamily: 'var(--font-game), sans-serif' }}><span className="inline-flex items-center gap-1">{ab.icon}{ab.txt}</span></span>}
                </div>
              );
            })}
          </div>

          <div className="ui-gesture-surface mt-5 pt-4 border-t max-lg:mt-0 max-lg:border-t-0 max-lg:pt-0 xl:col-start-2 xl:row-start-3 xl:mt-0 xl:border-t-0 xl:pt-0" style={{ borderColor: 'var(--ui-surface-3)' }}>
            <div className="text-caption font-black tracking-wide-caps mb-2 flex items-center gap-2" style={{ color: 'var(--ui-info)', fontFamily: 'var(--font-game), sans-serif' }}>
              <span className="inline-flex items-center"><Armchair {...INLINE_ICON} />BANCO / RESERVAS</span> <span style={{ color: bench.length > reserveLimit ? '#FCA5A5' : 'var(--ui-text-faint)' }}>({bench.length}/{reserveLimit})</span>
            </div>
            {bench.length > 0 ? (
              <>
                <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                  {bench.map((player, i) => {
                    const ab = availBadge(player.id);
                    return (
                      <div
                        key={player.id}
                        className={`relative cursor-pointer ${isDesktopInput ? 'cursor-grab active:cursor-grabbing' : ''}`}
                        // Let a vertical finger movement scroll the page; the
                        // long press still arms the reserve-to-starter swap.
                        style={{ touchAction: isDesktopInput ? undefined : 'pan-y', opacity: 1 }}
                        draggable={isDesktopInput}
                        onDragStart={event => handleBenchDragStart(event, 11 + i)}
                        onDragEnd={handleBenchDragEnd}
                        onPointerDown={event => handleBenchPointerDown(event, 11 + i)}
                        onPointerMove={handleBenchPointerMove}
                        onPointerUp={handleBenchPointerEnd}
                        onPointerCancel={handleBenchPointerEnd}
                        title={isDesktopInput ? 'Arraste sobre um titular para trocar' : 'Segure para escolher no campo quem será substituído'}
                      >
                        <PlayerCard player={player} showAlbumLevel masteryNodes={masteryNodes} effectiveStats={effectiveStatsById[player.id]} compact selected={selectedIndex === 11 + i || benchSwapSourceIndex === 11 + i}
                          onClick={() => {
                            if (activeRole) return;
                            if (benchHoldClickGuardRef.current || benchDragClickGuardRef.current) {
                              benchHoldClickGuardRef.current = false;
                              benchDragClickGuardRef.current = false;
                              return;
                            }
                            setSelectedIndex(11 + i);
                          }} />
                        {ab && <span className="absolute -top-1 left-1/2 -translate-x-1/2 text-[12px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap z-10"
                          style={{ background: '#0A0A14', color: ab.color, border: `1px solid ${ab.color}88`, fontFamily: 'var(--font-game), sans-serif' }}><span className="inline-flex items-center gap-1">{ab.icon}{ab.txt}</span></span>}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[13px] mt-2" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>
                  Segure (ou arraste) uma reserva até o titular que ela vai substituir.
                </p>
              </>
            ) : (
              <p className="text-[13px]" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                Sem reservas ainda. As contratações do <b style={{ color: 'var(--ui-brand-strong)' }}>recrutamento</b> aparecem aqui no banco.
              </p>
            )}
          </div>
        </div>
      </div>

      <GameModal
        open={fieldSettingsPanel !== null}
        onOpenChange={open => { if (!open) setFieldSettingsPanel(null); }}
        size="wide"
        title={fieldSettingsPanel === 'formation' ? 'Formação' : fieldSettingsPanel === 'tactic' ? 'Tática do time' : 'Treinador'}
        closeLabel="Fechar configurações do campo"
        bodyClassName="overflow-x-hidden"
      >
        {fieldSettingsPanel === 'formation' ? (
          <FormationSelector value={formationId} onChange={onSetFormation} analysisLevel={analysisLevel} lineup={xi} />
        ) : fieldSettingsPanel === 'tactic' ? (
          <TacticSelector value={playStyle} onChange={onSetPlayStyle} analysisLevel={analysisLevel} />
        ) : coach ? (
          <CoachStadiumPanel
            coach={coach}
            formation={formation}
            coachPrime={!!coachPrime}
            stadiumProjectLevel={stadiumProjectLevel}
            wins={wins}
            points={points}
            onEvolve={onEvolvePrime}
          />
        ) : null}
      </GameModal>

      <div className="max-lg:order-5 xl:col-span-2 xl:row-start-7">{footer}</div>

      {/* Player sheet + management (swap, evolution, Mártir, physio) */}
      <>
        {selectedIndex !== null && selectedPlayer && selectedSheet && (
          <PlayerSheetModal
            player={selectedPlayer}
            where={selectedSheet.isStarter ? `titular · ${POS_PT[selectedSheet.formationRole] ?? selectedSheet.formationRole}` : 'reserva'}
            size="xl"
            onClose={() => setSelectedIndex(null)}
          >
            <div className="relative z-10 space-y-5">
              {/* 🟨🟥🩹 Faixa compacta de disponibilidade — só aparece quando o jogador tem alguma pendência. */}
              {(() => {
                const a = availability?.[selectedPlayer.id];
                if (!a || (a.banned === 0 && a.injured === 0 && a.yellows === 0)) return null;
                return (
                  <div className="flex flex-col items-stretch gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: '#1d1d2f', background: '#12060688' }}>
                    <div className="min-w-0 text-xs font-bold leading-tight" style={{ fontFamily: 'var(--font-game), sans-serif', color: a.banned > 0 ? '#FCA5A5' : a.injured > 0 ? '#FCD34D' : 'var(--ui-warning)' }}>
                      <span className="inline-flex items-center gap-1.5">{a.banned > 0 ? <><CardIcon color="red" size="1.15em" />{`Suspenso — fora de ${a.banned} jogo(s)`}</> : a.injured > 0 ? <><InjuryIcon size="1.15em" />{`Lesionado — fora de ${a.injured} jogo(s)`}</> : <><CardIcon color="yellow" size="1.15em" />{`${a.yellows} amarelo(s) acumulado(s)`}</>}</span>
                    </div>
                    {a.injured > 0 && onHealInjury && (
                      <button disabled={!canAffordPhysio} onClick={() => setConfirmPhysioFor(selectedPlayer.id)}
                        type="button"
                        className="flex w-full flex-shrink-0 items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-black tracking-wider whitespace-nowrap disabled:opacity-40 transition-transform active:scale-95 sm:w-auto"
                        style={{ fontFamily: 'var(--font-game), sans-serif', background: '#0E7490', color: '#ECFEFF', border: '1px solid #22D3EE55' }}
                        title={canAffordPhysio ? undefined : `Faltam créditos (custa ${physioCost})`}>
                        <span className="flex min-w-0 items-center gap-2">
                          <img src="/projects/medical.webp" alt="" aria-hidden="true" className="h-8 w-8 flex-shrink-0 object-contain" />
                          <span className="flex flex-col leading-none">
                            <span>FISIOTERAPIA</span>
                            <span className="mt-1 text-[12px] font-bold tracking-wide" style={{ color: '#A5F3FC' }}>−1 JOGO DE LESÃO</span>
                          </span>
                        </span>
                        <span className="flex flex-col items-end rounded-lg px-2.5 py-2 leading-none" style={{ background: '#083344', color: '#67E8F9' }}>
                          <span className="text-sm font-black tabular-nums">{physioFree ? 'GRÁTIS' : physioCost}</span>
                          {!physioFree && <span className="mt-0.5 text-[12px] tracking-wider">CRÉDITOS</span>}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })()}


              {/* Desktop: the sheet on the left (kept in view), the actions on the right. */}
              <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-5 lg:space-y-0">
                <div className="lg:sticky lg:top-0 xl:static">
                  <PlayerSheet model={selectedSheet} collapsibleBreakdown />
                </div>
                <div className="min-w-0 space-y-5">
                {/* 🩸 Mártir — split the growing all-attribute transfer pool between two starters. */}
                {selectedPlayer.martir && onSetMartirTargets && selectedIndex < 11 && (() => {
                  const others = players.slice(0, 11).filter(p => p.id !== selectedPlayer.id);
                  const current = (selectedPlayer.martirTargets ?? []).filter(id => others.some(o => o.id === id));
                  const distribution = selectedPlayer.martirDistribution ?? {};
                  const wins = Math.max(0, Math.floor(selectedPlayer.martirWins ?? 0));
                  const limit = martirDistributionLimit(wins);
                  const assigned = current.reduce((sum, id) => sum + Math.max(0, Math.floor(distribution[id] ?? 0)), 0);
                  const toggle = (id: string) => {
                    let next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
                    if (next.length > 2) next = next.slice(next.length - 2);
                    const nextDistribution = Object.fromEntries(next
                      .filter(targetId => (distribution[targetId] ?? 0) > 0)
                      .map(targetId => [targetId, Math.floor(distribution[targetId])]));
                    onSetMartirTargets(selectedPlayer.id, next, nextDistribution);
                  };
                  const setAmount = (id: string, value: number) => {
                    const otherAssigned = current.filter(targetId => targetId !== id)
                      .reduce((sum, targetId) => sum + Math.max(0, Math.floor(distribution[targetId] ?? 0)), 0);
                    const amount = Math.max(0, Math.min(limit - otherAssigned, Math.floor(value || 0)));
                    const nextDistribution = { ...distribution };
                    if (amount > 0) nextDistribution[id] = amount;
                    else delete nextDistribution[id];
                    onSetMartirTargets(selectedPlayer.id, current, nextDistribution);
                  };
                  return (
                    <div className="rounded-xl p-3" style={{ background: '#1a0808', border: '1px solid #B91C1C55' }}>
                      <div className="text-caption font-black tracking-wide-caps" style={{ color: '#F87171', fontFamily: 'var(--font-game), sans-serif' }}><TraitIcon trait="martir" fallback="🩸" size={18} className="mr-1 align-[-0.25em]" />SACRIFÍCIO DO MÁRTIR</div>
                      <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                        Começa com <b style={{ color: '#fff' }}>6 pontos</b> para distribuir entre dois titulares. Cada ponto tira <b style={{ color: '#F87171' }}>−1 em tudo do Mártir</b> e dá <b style={{ color: '#fff' }}>+1 em tudo</b> ao escolhido; cada vitória com ele titular libera mais <b style={{ color: '#fff' }}>+{MARTIR_DISTRIBUTION_PER_WIN}</b> pontos.
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2" style={{ background: '#0d090d', border: '1px solid #B91C1C33' }}>
                        <span className="text-[12px] font-bold" style={{ color: '#D1D5DB', fontFamily: 'var(--font-game), sans-serif' }}>LIMITE {limit} PONTOS · {wins} VITÓRIAS</span>
                        <span className="text-[12px] font-black" style={{ color: '#FCA5A5', fontFamily: 'var(--font-game), sans-serif' }}>{assigned}/{limit} DISTRIBUÍDOS</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {others.map(o => {
                          const sel = current.includes(o.id);
                          return (
                            <button key={o.id} onClick={() => toggle(o.id)}
                              className="text-[13px] font-bold px-2 py-1 rounded-lg transition-all active:scale-95"
                              style={{ background: sel ? '#B91C1C33' : '#07070f', color: sel ? '#F87171' : '#9A9AAA', border: `1px solid ${sel ? '#B91C1C' : '#1A1A2A'}`, fontFamily: 'var(--font-game), sans-serif' }}>
                              {sel ? '✓ ' : ''}{o.shortName}
                            </button>
                          );
                        })}
                      </div>
                      {current.length === 2 ? (
                        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                          {current.map(id => {
                            const target = others.find(player => player.id === id)!;
                            const amount = Math.max(0, Math.floor(distribution[id] ?? 0));
                            const maxForTarget = limit - current.filter(targetId => targetId !== id)
                              .reduce((sum, targetId) => sum + Math.max(0, Math.floor(distribution[targetId] ?? 0)), 0);
                            return (
                              <div key={id} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2" style={{ background: '#0d090d', border: '1px solid #B91C1C33' }}>
                                <span className="min-w-0 whitespace-normal break-words text-[13px] font-bold leading-tight text-white" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{target.shortName}</span>
                                <span className="flex shrink-0 items-center gap-1">
                                  <button type="button" aria-label={`Diminuir ponto do Mártir para ${target.shortName}`} disabled={amount <= 0}
                                    onClick={() => setAmount(id, amount - 1)}
                                    className="grid h-8 w-8 place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35"
                                    style={{ background: '#171018', border: '1px solid #7F1D1D', color: '#FCA5A5' }}>
                                    <Minus size={14} strokeWidth={3} />
                                  </button>
                                  <input aria-label={`Pontos do Mártir para ${target.shortName}`} type="number" min={0} max={maxForTarget} step={1} value={amount}
                                    onChange={event => setAmount(id, Number(event.target.value))}
                                    className="w-[4.5rem] rounded-md px-2 py-1 text-center text-[13px] font-black text-white outline-none"
                                    style={{ background: '#171018', border: '1px solid #7F1D1D', fontFamily: 'var(--font-game), sans-serif' }} />
                                  <button type="button" aria-label={`Aumentar ponto do Mártir para ${target.shortName}`} disabled={amount >= maxForTarget}
                                    onClick={() => setAmount(id, amount + 1)}
                                    className="grid h-8 w-8 place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35"
                                    style={{ background: '#171018', border: '1px solid #7F1D1D', color: '#FCA5A5' }}>
                                    <Plus size={14} strokeWidth={3} />
                                  </button>
                                  <span className="text-[11px] font-bold" style={{ color: '#FCA5A5', fontFamily: 'var(--font-game), sans-serif' }}>EM TUDO</span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2 text-[12px] font-bold" style={{ color: '#FCA5A5', fontFamily: 'var(--font-game), sans-serif' }}>Escolha 2 titulares para distribuir os pontos.</p>
                      )}
                    </div>
                  );
                })()}

                {/* 🤵 Padrinho — escolhe o afilhado (um titular) que recebe +3 em tudo. */}
                {selectedPlayer.padrinho && onSetPadrinhoTarget && selectedIndex < 11 && (() => {
                  const others = players.slice(0, 11).filter(p => p.id !== selectedPlayer.id);
                  const chosen = others.some(o => o.id === selectedPlayer.padrinhoTarget) ? selectedPlayer.padrinhoTarget : undefined;
                  const effective = selectedSheet?.godchild?.id;
                  const hasPadrinhoPrinciple = selectedSheet?.masteryNodes.has('p_padrinho') ?? false;
                  const godchildBoost = PADRINHO_AFILHADO_BOOST + (hasPadrinhoPrinciple ? 1 : 0);
                  const padrinhoBoostPerMilestone = 1 + (hasPadrinhoPrinciple ? 1 : 0);
                  return (
                    <div className="rounded-xl p-3" style={{ background: '#120c1f', border: '1px solid #C4B5FD44' }}>
                      <div className="text-caption font-black tracking-wide-caps" style={{ color: '#C4B5FD', fontFamily: 'var(--font-game), sans-serif' }}><TraitIcon trait="padrinho" fallback="🤵" size={18} className="mr-1 align-[-0.25em]" />AFILHADO DO PADRINHO</div>
                      <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                        Escolha <b style={{ color: '#fff' }}>1 titular</b> que recebe <b style={{ color: '#C4B5FD' }}>+{godchildBoost} em todos os atributos</b>. A cada {PADRINHO_GOALS_PER_BOOST} gols dele com ambos titulares, o Padrinho ganha +{padrinhoBoostPerMilestone} permanente em tudo.
                        {!chosen && <> Sem escolher, vai automático para o titular de maior geral.</>}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {others.map(o => {
                          const sel = o.id === effective;
                          return (
                            <button key={o.id} onClick={() => onSetPadrinhoTarget(selectedPlayer.id, o.id === chosen ? '' : o.id)}
                              className="text-[13px] font-bold px-2 py-1 rounded-lg transition-all active:scale-95"
                              style={{ background: sel ? '#C4B5FD26' : '#07070f', color: sel ? '#C4B5FD' : '#9A9AAA', border: `1px solid ${sel ? '#C4B5FD' : '#1A1A2A'}`, fontFamily: 'var(--font-game), sans-serif' }}>
                              {sel ? '✓ ' : ''}{o.shortName}{sel && !chosen ? ' (auto)' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* ⭐ Evolução cumulativa — nível 4 escolhe uma especialização Imortal */}
                {(onSetEvolvePoint || onSetAutoEvolveAttribute) && selectedPlayer.rarity !== 'unique' && (() => {
                  const evolutionLevel = getEvolutionLevel(selectedPlayer);
                  const evolved = evolutionLevel > 0;
                  const ep = selectedPlayer.evolvePoints ?? {};
                  const spent = evolvePointsSpent(ep);
                  const unlockedPoints = evolvePointsBudget(evolutionLevel);
                  const availablePoints = Math.max(0, unlockedPoints - spent);
                  const hasFutureEvolveLevel = evolutionLevel < 3;
                  const apps = selectedPlayer.appearances ?? 0;
                  const maxLevel = selectedPlayer.rarity === 'immortal' ? SPECIALIZATION_LEVEL : 3;
                  const needsSpecializationUnlock = selectedPlayer.rarity === 'immortal'
                    && evolutionLevel === 3
                    && selectedPlayer.specializationUnlocked !== true;
                  const nextThreshold = evolutionLevel < maxLevel ? EVOLVE_LEVEL_THRESHOLDS[evolutionLevel + 1] : null;
                  const progressTarget = needsSpecializationUnlock
                    ? EVOLVE_LEVEL_THRESHOLDS[3]
                    : nextThreshold ?? EVOLVE_LEVEL_THRESHOLDS[maxLevel];
                  const progressCurrent = Math.min(apps, progressTarget);
                  const progressLabel = evolutionLevel < maxLevel ? `PROGRESSO · NÍVEL ${evolutionLevel} → ${evolutionLevel + 1}` : `PROGRESSO · NÍVEL ${maxLevel}`;
                  const specializationEntries = (Object.keys(PLAYER_SPECIALIZATIONS) as PlayerSpecialization[]).map(id => [id, PLAYER_SPECIALIZATIONS[id]] as const);
                  const evolutionProgress = (
                    <div className="rounded-lg px-3 py-2.5 mb-3" style={{ background: '#0A0A12', border: '1px solid var(--ui-surface-3)' }}>
                      <div className="flex items-center justify-between text-[12px] font-black mb-1.5" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                        <span style={{ color: '#8A8A9A', letterSpacing: '.06em' }}>{progressLabel}</span>
                        <span style={{ color: '#C9C9D5' }}>{progressCurrent}/{progressTarget}</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--ui-surface-3)' }}>
                        <div className="h-full rounded-full" style={{ width: `${progressTarget ? progressCurrent / progressTarget * 100 : 100}%`, background: 'linear-gradient(90deg,#0a7a2f,#22C55E)' }} />
                      </div>
                      <div className="text-[12px] mt-1.5 leading-snug" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                        {needsSpecializationUnlock
                          ? `Nível 3 concluído. Desbloqueie o nível 4 por ${SPECIALIZATION_UNLOCK_COST} créditos.`
                          : evolutionLevel < maxLevel
                          ? `Faltam ${Math.max(0, progressTarget - apps)} titularidade${Math.max(0, progressTarget - apps) === 1 ? '' : 's'} para liberar o nível ${evolutionLevel + 1}.`
                          : evolutionLevel === 3 && selectedPlayer.rarity === 'immortal'
                            ? `Faltam ${Math.max(0, progressTarget - apps)} titularidade${Math.max(0, progressTarget - apps) === 1 ? '' : 's'} para liberar o nível 4.`
                            : evolutionLevel === 4 ? 'Nível máximo alcançado.' : 'Nível máximo disponível para esta carta.'}
                      </div>
                    </div>
                  );
                  return (
                    <div className="rounded-xl overflow-hidden" style={{ background: '#0F0F1A', border: `1px solid ${evolved ? '#22C55E55' : '#1A1A2A'}` }}>
                      <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--ui-surface-3)', background: '#0A0A12' }}>
                        <span className="text-caption font-black tracking-wide-caps" style={{ color: evolved ? 'var(--ui-success)' : 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}><Star {...INLINE_ICON} fill="currentColor" />EVOLUÇÃO · NÍVEL {evolutionLevel}/{maxLevel}</span>
                        {evolved && <span className="text-[13px] font-black" style={{ color: availablePoints > 0 ? '#4ADE80' : 'var(--ui-success)', fontFamily: 'var(--font-game), sans-serif' }}>{availablePoints > 0 ? `+${availablePoints} DISPONÍVEIS` : `+${spent} APLICADOS`}</span>}
                      </div>
                      <div className="p-3.5">
                        {evolutionProgress}
                        {onSetAutoEvolveAttribute && (
                          <label className="mb-3 block rounded-lg p-3" style={{ background: '#0A0A12', border: '1px solid var(--ui-surface-3)' }}>
                            <span className="block text-caption font-black tracking-wide-caps" style={{ color: '#C9C9D5', fontFamily: 'var(--font-game), sans-serif' }}>AUTOMATIZAR PRÓXIMAS EVOLUÇÕES</span>
                            <Select
                              className="mt-2"
                              aria-label="Automatizar próximas evoluções"
                              value={selectedPlayer.autoEvolveAttribute ?? ''}
                              onValueChange={value => {
                                const attr = EVOLVE_ATTRS.find(attribute => attribute.key === value)?.key ?? null;
                                onSetAutoEvolveAttribute(selectedPlayer.id, attr);
                              }}
                              options={[
                                { value: '', label: 'Manual' },
                                ...EVOLVE_ATTRS.map(attribute => ({
                                  value: attribute.key,
                                  label: attribute.label,
                                  disabled: !hasFutureEvolveLevel && selectedPlayer.autoEvolveAttribute !== attribute.key,
                                })),
                              ]}
                            />
                            <span className="mt-1.5 block text-[12px] leading-snug" style={{ color: '#777789', fontFamily: 'var(--font-game), sans-serif' }}>
                              {selectedPlayer.autoEvolveAttribute && hasFutureEvolveLevel
                                ? `Os próximos pacotes de +${EVOLVE_POINTS} irão para ${EVOLVE_ATTRS.find(attribute => attribute.key === selectedPlayer.autoEvolveAttribute)?.label.toLowerCase()}. Pontos já liberados continuam como estão.`
                                : selectedPlayer.autoEvolveAttribute
                                  ? 'Os níveis que liberam pontos já foram concluídos. Você ainda pode desligar a preferência.'
                                  : 'Sem automação: você distribui os pontos liberados.'}
                            </span>
                          </label>
                        )}
                        {evolved && evolutionLevel < SPECIALIZATION_LEVEL && (
                          <div className="text-[12px] mb-2 leading-snug" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>
                            Cada nível libera <b style={{ color: '#C9C9D5' }}>+{EVOLVE_POINTS}</b>. Você pode colocar todos os pontos no mesmo atributo.
                          </div>
                        )}
                        {onSetEvolvePoint && evolved && evolutionLevel > 0 && (
                          <div className="grid grid-cols-2 gap-2">
                            {EVOLVE_ATTRS.map(a => (
                              <button
                                key={a.key}
                                disabled={availablePoints < EVOLVE_POINTS}
                                onClick={() => onSetEvolvePoint(selectedPlayer.id, a.key, EVOLVE_POINTS)}
                                className="flex items-center justify-center rounded-lg px-3 py-2.5 text-[13px] font-black transition-transform active:scale-[0.98]"
                                style={{
                                  background: (ep[a.key] ?? 0) > 0 ? '#0a2114' : '#0A0A12',
                                  color: (ep[a.key] ?? 0) > 0 ? '#4ADE80' : availablePoints >= EVOLVE_POINTS ? '#C9C9D5' : 'var(--ui-text-faint)',
                                  border: `1px solid ${(ep[a.key] ?? 0) > 0 ? '#22C55E88' : '#1A1A2A'}`,
                                  cursor: availablePoints >= EVOLVE_POINTS ? 'pointer' : 'default',
                                  fontFamily: 'var(--font-game), sans-serif',
                                }}
                              >
                                <span>{a.label}{(ep[a.key] ?? 0) > 0 ? ` · +${ep[a.key]}` : ''}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {onResetEvolvePoints && spent > 0 && (
                          <button onClick={() => onResetEvolvePoints(selectedPlayer.id)} className="w-full mt-2.5 py-2.5 rounded-lg text-[13px] font-black tracking-wide transition-transform active:scale-[0.98]" style={{ background: 'var(--ui-surface-3)', color: 'var(--ui-text-muted)', border: '1px solid var(--ui-line)', fontFamily: 'var(--font-game), sans-serif' }}>↺ RESETAR PONTOS</button>
                        )}
                        {needsSpecializationUnlock && onUnlockSpecialization && (
                          <div className="mt-3 rounded-lg p-3" style={{ background: '#151207', border: '1px solid #C9A84C66' }}>
                            <div className="text-caption font-black tracking-wide-caps" style={{ color: '#F5D76E', fontFamily: 'var(--font-game), sans-serif' }}>DESBLOQUEIO DO NÍVEL 4</div>
                            <div className="text-[12px] mt-1 mb-2.5 leading-snug" style={{ color: '#A9A9B8', fontFamily: 'var(--font-game), sans-serif' }}>
                              Pague uma vez para liberar a especialização. Depois disso, você poderá trocar a escolha sem pagar novamente.
                            </div>
                            <button
                              type="button"
                              disabled={(points ?? 0) < SPECIALIZATION_UNLOCK_COST}
                              onClick={() => onUnlockSpecialization(selectedPlayer.id)}
                              className="w-full rounded-lg px-3 py-2.5 text-[13px] font-black tracking-wide transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                              style={{ background: '#C9A84C22', color: '#F5D76E', border: '1px solid #C9A84C88', fontFamily: 'var(--font-game), sans-serif' }}
                            >
                              DESBLOQUEAR · {SPECIALIZATION_UNLOCK_COST} CRÉDITOS
                            </button>
                            <div className="mt-1.5 text-center text-[12px]" style={{ color: '#777789', fontFamily: 'var(--font-game), sans-serif' }}>
                              Saldo: {points ?? 0} créditos
                            </div>
                          </div>
                        )}
                        {evolutionLevel === SPECIALIZATION_LEVEL && selectedPlayer.rarity === 'immortal' && onChooseSpecialization && (
                          <div className="mt-3 rounded-lg p-3" style={{ background: '#0A0A12', border: '1px solid #C9A84C55' }}>
                            <div className="text-caption font-black tracking-wide-caps" style={{ color: '#F5D76E', fontFamily: 'var(--font-game), sans-serif' }}>{selectedPlayer.specialization ? 'ALTERAR ESPECIALIZAÇÃO' : 'ESCOLHA UMA ESPECIALIZAÇÃO'}</div>
                            <div className="text-[12px] mt-1 mb-2.5 leading-snug" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>{selectedPlayer.specialization ? 'Clique em outra opção para trocar a escolha.' : 'Escolha uma área para receber +6 nos dois atributos relacionados.'}</div>
                            <div className="grid grid-cols-2 gap-2">
                              {specializationEntries.map(([id, definition]) => (
                                <button key={id} type="button" onClick={() => onChooseSpecialization(selectedPlayer.id, id)} className="relative overflow-hidden min-h-[104px] rounded-lg p-3 text-left transition-transform active:scale-[0.98]" style={{ border: `${selectedPlayer.specialization === id ? 2 : 1}px solid ${definition.color}${selectedPlayer.specialization === id ? '' : '88'}`, boxShadow: selectedPlayer.specialization === id ? `0 0 0 1px ${definition.color}55, 0 0 16px ${definition.color}33` : 'none', background: `linear-gradient(180deg,rgba(5,5,12,.18),rgba(5,5,12,.78)),url(${definition.texture}) center/cover` }}>
                                  <span className="relative z-10 flex items-center gap-1.5 text-[13px] font-black" style={{ color: definition.color, fontFamily: 'var(--font-game), sans-serif' }}><span>{definition.icon}</span>{definition.label}</span>
                                  <span className="relative z-10 mt-1.5 block text-[13px] leading-tight" style={{ color: '#F3F4F6', fontFamily: 'var(--font-game), sans-serif' }}>+6 {definition.attributeLabel}</span>
                                  {selectedPlayer.specialization === id && <span className="relative z-10 mt-2 inline-flex rounded px-1.5 py-0.5 text-caption font-black tracking-caps" style={{ color: '#090910', background: definition.color, fontFamily: 'var(--font-game), sans-serif' }}>✓ ESCOLHIDA</span>}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Swap candidates list — grouped Titulares / Reservas, com indicador de encaixe na vaga */}
                <div className="space-y-3">
                  {(() => {
                    // Encaixe da TROCA: quem entra numa vaga de formação e em qual papel.
                    // - Titular selecionado → o CANDIDATO entra no slot selecionado.
                    // - Reserva selecionada → o SELECIONADO entra no slot do titular candidato.
                    const starterSel = selectedIndex !== null && selectedIndex < 11;
                    const headerRole = starterSel ? (formationRoles[selectedIndex!] ?? null) : null;
                    const swapFit = (candidate: Player, idx: number): { fit: 'native' | 'secondary' | 'off' | null; role: string | null; occupant: Player; coringaInGoal: boolean } => {
                      const role = starterSel ? (formationRoles[selectedIndex!] ?? null) : (idx < 11 ? (formationRoles[idx] ?? null) : null);
                      const occupant = starterSel ? candidate : selectedPlayer!;
                      // A Coringa has no position penalty, but an outfielder in goal still defends with 70%.
                      const coringaInGoal = role === 'GK' && !!occupant.coringa && occupant.position !== 'GK';
                      return { fit: role ? positionFit(occupant, role) : null, role, occupant, coringaInGoal };
                    };
                    const fitRank = (c: Player, idx: number) => {
                      const { fit: f, coringaInGoal } = swapFit(c, idx);
                      return coringaInGoal ? 1 : f === 'native' ? 2 : f === 'secondary' ? 1 : 0;
                    };

                    const renderCandidate = (candidate: Player, idx: number) => {
                      const preview = getChemPreview(idx);
                      const diffColor = preview.diff > 0 ? '#22C55E' : preview.diff < 0 ? '#EF4444' : '#8A8A9A';
                      const diffLabel = preview.diff > 0 ? `+${preview.diff}` : `${preview.diff}`;
                      const variants = getCardVariants(candidate);
                      const candidateDisciplineChips = disciplineChips(candidate.id);
                      const { fit, role, coringaInGoal } = swapFit(candidate, idx);
                      const nativeFit = fit === 'native' && !coringaInGoal;
                      const secFit = fit === 'secondary' || coringaInGoal;
                      const fits = nativeFit || secFit;
                      const borderCol = role ? (nativeFit ? '#22C55E66' : secFit ? '#F59E0B66' : '#EF444455') : '#161626';
                      const bgCol = role ? (nativeFit ? '#08120b' : secFit ? '#141008' : '#120a0a') : '#07070f';
                      return (
                        <div key={candidate.id}
                          onClick={() => { playSound('swap'); onSwap(selectedIndex!, idx); setSelectedIndex(null); }}
                          className="flex flex-col gap-2.5 p-3 rounded-xl cursor-pointer border hover:brightness-125 active:scale-[0.98] transition-all"
                          style={{ background: bgCol, borderColor: borderCol }}>
                          <div className="flex items-start gap-3">
                          <div className="flex w-14 flex-shrink-0 flex-col items-center gap-1 self-start">
                            <div className="w-14 h-14 rounded-lg overflow-hidden flex items-center justify-center bg-[#10101d]" style={{ border: `1.5px solid ${getRarityColor(candidate.rarity)}` }}>
                              <PlayerPortrait
                                playerId={candidate.id}
                                photoUrl={candidate.photoUrl}
                                alt={candidate.shortName}
                                className="w-full h-full object-cover"
                                style={{ objectPosition: 'center top', scale: '1.2' }}
                                fallback={<span className="text-sm font-bold" style={{ color: getRarityColor(candidate.rarity) }}>⚽</span>}
                              />
                            </div>
                            <span className="text-[12px] font-black leading-none text-[var(--ui-text-soft)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>GER {candidate.overall}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            {/* nome + características */}
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="min-w-0 whitespace-normal break-words text-sm font-black leading-tight text-white" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{candidate.shortName.toUpperCase()}</span>
                              {variants.map(v => (
                                <span key={v.key} title={v.label} className="inline-flex flex-shrink-0"><TraitIcon trait={v.key} fallback={v.icon} size={24} /></span>
                              ))}
                            </div>
                            {/* posições (nativa + secundárias) + GER */}
                            <div className="mt-1.5 grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                              <span className="text-[11px] font-bold tracking-wide-caps text-[var(--ui-text-faint)]">PRINCIPAL</span>
                              <div className="flex flex-wrap gap-1">
                                <span className="text-[12px] font-black px-1.5 py-0.5 rounded" style={{ background: '#1c1c2e', color: 'var(--ui-brand)', border: '1px solid var(--ui-brand)' }}>{POS_PT[candidate.position] ?? candidate.position}</span>
                              </div>
                              <span className="text-[11px] font-bold tracking-wide-caps text-[var(--ui-text-faint)]">SECUNDÁRIAS</span>
                              <div className="flex flex-wrap gap-1">
                                {displaySecondaries(candidate).length === 0
                                  ? <span className="text-[12px] font-bold text-[var(--ui-text-faint)]">nenhuma</span>
                                  : displaySecondaries(candidate).map(pos => (
                                    <span key={pos} className="text-[12px] font-bold px-1.5 py-0.5 rounded" style={{ background: (starterSel && secFit && role && samePositionForSlot(pos, role)) ? '#7a5c0f' : '#12121c', color: (starterSel && secFit && role && samePositionForSlot(pos, role)) ? '#ffe8b0' : 'var(--ui-text-soft)', border: '1px solid var(--ui-line)' }}>{POS_PT[pos] ?? pos}</span>
                                  ))}
                              </div>
                            </div>
                            {candidateDisciplineChips.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {candidateDisciplineChips.map(status => (
                                  <span key={status.key} title={status.title} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] font-black leading-none" style={{ background: `${status.color}18`, border: `1px solid ${status.color}66`, color: status.color, fontFamily: 'var(--font-game), sans-serif' }}>
                                    {status.icon}{status.label}
                                  </span>
                                ))}
                              </div>
                            )}
                            {/* selo de encaixe na vaga (quem ocupa o slot após a troca) */}
                          </div>
                          </div>
                          {/* rodapé: o que a troca faz na vaga (esquerda) e na química do time (direita) */}
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-2.5" style={{ borderColor: 'rgba(255,255,255,.08)', fontFamily: 'var(--font-game), sans-serif' }}>
                            <div className="flex min-w-0 flex-wrap gap-1 whitespace-nowrap">
                              {role && nativeFit && <span className="text-[12px] font-black px-1.5 py-0.5 rounded" style={{ background: '#0a7a2f', color: '#eafff0' }}>✓ ENCAIXA NA VAGA{starterSel ? '' : ` (${POS_PT[role] ?? role})`}</span>}
                              {role && secFit && <span className="text-[12px] font-black px-1.5 py-0.5 rounded" style={{ background: '#3a2708', color: '#F59E0B', border: '1px solid #F59E0B66' }}>{coringaInGoal ? <><TraitIcon trait="coringa" fallback="🃏" size={14} className="mr-1 align-[-0.2em]" />CORINGA NO GOL · DEFENDE COM 70%</> : <><Repeat {...INLINE_ICON} />2ª POSIÇÃO · −10%</>}{starterSel ? '' : ` (${POS_PT[role] ?? role})`}</span>}
                              {role && !fits && <span className="text-[12px] font-black px-1.5 py-0.5 rounded" style={{ background: '#3a0a0a', color: 'var(--ui-danger)', border: '1px solid #EF444455' }}><TriangleAlert {...INLINE_ICON} />FORA DE POSIÇÃO · −{Math.round((1 - OOP_STAT_MULT) * 100)}%{starterSel ? '' : ` (${POS_PT[role] ?? role})`}</span>}
                            </div>
                            {!chemOff && <div className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap" title="Química do time hoje e depois da troca">
                              <span className="text-[11px] font-bold tracking-wide-caps text-[var(--ui-text-faint)]">QUÍMICA</span>
                              <span className="text-[13px] font-bold tabular-nums text-[var(--ui-text-muted)]">{preview.total - preview.diff}</span>
                              <span aria-hidden="true" className="text-[12px] text-[var(--ui-text-faint)]">→</span>
                              <span className="text-[15px] font-black tabular-nums" style={{ color: diffColor }}>{preview.total}</span>
                              <span className="rounded px-1.5 py-0.5 text-[12px] font-black tabular-nums" style={{ background: `${diffColor}22`, color: diffColor }}>{preview.diff === 0 ? 'igual' : `${preview.diff > 0 ? '▲' : '▼'} ${Math.abs(preview.diff)}`}</span>
                            </div>}
                          </div>
                        </div>
                      );
                    };

                    // Ordena: quem encaixa na vaga primeiro, depois maior overall.
                    const sortFit = (a: { c: Player; i: number }, b: { c: Player; i: number }) => fitRank(b.c, b.i) - fitRank(a.c, a.i) || b.c.overall - a.c.overall;
                    const starters = players.map((c, i) => ({ c, i })).filter(({ i }) => i < 11 && i !== selectedIndex).sort(sortFit);
                    const bench = players.map((c, i) => ({ c, i })).filter(({ i }) => i >= 11 && i !== selectedIndex).sort(sortFit);
                    const fitsSlot = ({ c, i }: { c: Player; i: number }) => fitRank(c, i) > 0;
                    const Section = ({ title, color, items }: { title: ReactNode; color: string; items: { c: Player; i: number }[] }) => {
                      if (items.length === 0) return null;
                      return (
                        <div className="space-y-2">
                          <div className="text-caption font-black tracking-wide-caps" style={{ color, fontFamily: 'var(--font-game), sans-serif' }}>{title}</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{items.map(({ c, i }) => renderCandidate(c, i))}</div>
                        </div>
                      );
                    };
                    // Nobody fits (e.g. a keeper slot with no backup keeper): warn that any swap plays out of position.
                    const noneFits = [...starters, ...bench].every(item => !fitsSlot(item));
                    return (
                      <>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-caption font-bold text-[#8A8A9A] tracking-wide-caps" style={{ fontFamily: 'var(--font-game), sans-serif' }}>TROCAR COM</span>
                          {headerRole && (
                            <span className="text-[12px] font-black px-2 py-0.5 rounded" style={{ background: '#1c1c2e', color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>VAGA: {POS_PT[headerRole] ?? headerRole}</span>
                          )}
                        </div>
                        <div className="space-y-4">
                          {noneFits && starters.length + bench.length > 0 && <div className="rounded-lg px-3 py-2 text-[12px] text-[#F59E0B]" style={{ background: '#F59E0B12', border: '1px solid #F59E0B44', fontFamily: 'var(--font-game), sans-serif' }}><TriangleAlert {...INLINE_ICON} />Ninguém do elenco joga nesta posição. Qualquer troca aqui deixa o substituto fora de posição.</div>}
                          {/* A starter is usually replaced from the bench, so the bench comes first. */}
                          {starterSel ? (
                            <>
                              <Section title={<><Armchair {...INLINE_ICON} />RESERVAS / BANCO</>} color="#818CF8" items={bench} />
                              <Section title="TITULARES (TROCA DE POSIÇÃO)" color="#22C55E" items={starters} />
                            </>
                          ) : (
                            <>
                              <Section title="TITULARES" color="#22C55E" items={starters} />
                              <Section title={<><Armchair {...INLINE_ICON} />RESERVAS / BANCO</>} color="#818CF8" items={bench} />
                            </>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
                </div>
              </div>
            </div>
          </PlayerSheetModal>
        )}

        {/* 🏥 Confirmação da fisioterapia — evita comprar num clique só. */}
        {confirmPhysioFor && (() => {
          const pp = players.find(p => p.id === confirmPhysioFor);
          if (!pp) return null;
          const inj = availability?.[confirmPhysioFor]?.injured ?? 0;
          return (
            <GameModal
              open
              onOpenChange={open => { if (!open) setConfirmPhysioFor(null); }}
              stacked
              size="sm"
              tone="info"
              title="Fisioterapia"
              icon={<img src="/projects/medical.webp" alt="" className="h-7 w-7 object-contain" />}
              subtitle={<b>{pp.shortName}</b>}
              footer={
                <ModalActions>
                  <Button intent="ghost" onClick={() => setConfirmPhysioFor(null)}>Cancelar</Button>
                  <Button intent="primary" disabled={!canAffordPhysio} onClick={() => { onHealInjury?.(confirmPhysioFor); setConfirmPhysioFor(null); }}>
                    {physioFree ? 'Tratar · grátis' : <>Tratar · <CoinIcon />{physioCost}</>}
                  </Button>
                </ModalActions>
              }
            >
              <p className="text-sm leading-relaxed text-(--ui-text-soft)">
                Reduz <b className="text-(--ui-text)">1 jogo</b> da lesão. Fica <b className="text-(--ui-text)">{Math.max(0, inj - 1)} {Math.max(0, inj - 1) === 1 ? 'jogo' : 'jogos'}</b> de fora.
              </p>
            </GameModal>
          );
        })()}

      </>

      {/* Confirmação da troca rápida — soltar um card nunca altera o elenco sozinho. */}
      {pendingSwap && pendingFromPlayer && pendingToPlayer && (
        <GameModal
          open
          onOpenChange={open => { if (!open) setPendingSwap(null); }}
          size="sm"
          title={pendingIsStarterSwap ? 'Trocar de posição?' : 'Colocar no time?'}
          icon={<ArrowLeftRight />}
          footer={
            <ModalActions>
              <Button intent="ghost" onClick={() => setPendingSwap(null)}>Cancelar</Button>
              <Button intent="primary" onClick={confirmPlayerSwap}>Confirmar</Button>
            </ModalActions>
          }
        >
          <div className="space-y-2" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
            <div className="rounded-xl border border-[#22C55E44] bg-[#22C55E0D] px-3 py-2.5">
              <div className="text-caption font-black tracking-wide-caps text-[#4ADE80]">{pendingIsStarterSwap ? 'VAI PARA A POSIÇÃO' : 'ENTRA EM CAMPO'}</div>
              <div className="mt-1 flex items-center justify-between gap-3 text-sm font-bold text-white">
                <span className="min-w-0 flex-1 whitespace-normal break-words leading-tight">{pendingFromPlayer.shortName}</span>
                <span className="shrink-0 text-xs text-[#86EFAC]">→ {POS_PT[pendingTargetRole ?? ''] ?? pendingTargetRole ?? 'TITULAR'}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#F59E0B44] bg-[#F59E0B0D] px-3 py-2.5">
              <div className="text-caption font-black tracking-wide-caps text-[#FBBF24]">{pendingIsStarterSwap ? 'TROCA DE POSIÇÃO' : 'SAI DA VAGA'}</div>
              <div className="mt-1 flex items-center justify-between gap-3 text-sm font-bold text-white">
                <span className="min-w-0 flex-1 whitespace-normal break-words leading-tight">{pendingToPlayer.shortName}</span>
                <span className="shrink-0 text-xs text-[#FCD34D]">→ {pendingIsStarterSwap ? (POS_PT[pendingSourceRole ?? ''] ?? pendingSourceRole ?? 'TITULAR') : 'BANCO'}</span>
              </div>
            </div>
          </div>
        </GameModal>
      )}

    </motion.div>
  );
}
