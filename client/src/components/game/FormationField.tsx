// UCL Immortals — FormationField Component
// Tactical field with player positions and chemistry lines

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Player, Formation, POS_PT } from '@shared/game/gameData';
import { baseFormationId, cardFieldSpots, cardFieldY, cardFitScale, formationMoves } from '@shared/game/formationVariants';
import type { AlbumLevel } from '@shared/game/album';
import { positionFit, ChemLink, ChemLinkType } from '@shared/game/gameEngine';
import { ALBUM_FRAME_MAX_REACH } from './AlbumLevelFrame';
import PlayerCard, { type PlayerCardStats } from './PlayerCard';
import type { GameRole, RoleMetric } from './RolesSelector';
import { AssistIcon, CardIcon, InjuryIcon } from './StatusIcon';
import type { MasteryNodeId } from '@shared/game/coachMastery';

const posLabel = (pos: string) => POS_PT[pos] ?? pos;
const FIELD_CARD_WIDTH = 92;
const FIELD_CARD_HEIGHT = 146;
const FIELD_CARD_SIZE_MULTIPLIER = 1.1;
/** A Prancheta move can shrink or grow the cards and shift a player: the change glides instead of jumping. */
const CARD_MOVE_TRANSITION = 'left 200ms ease-out, top 200ms ease-out, width 200ms ease-out, height 200ms ease-out';

// The vertical layout of the card field (tuned per formation so the big cards read as a compact block) lives in
// shared/game/formationVariants.ts (`CARD_FIELD_Y`), so the Prancheta's spacing rules measure the same positions this draws.

// Connection colours by link type — shared with the legend in the squad screen.
export const CHEM_LINK_COLOR: Record<ChemLinkType, string> = {
  club: '#C9A84C',    // mesmo clube
  nation: '#3B82F6',  // mesma nação
  country: '#22C55E', // mesmo país do clube
};

export interface EmergencyGoalkeeperDisplay {
  playerId: string;
  goalkeeperSlotIndex: number;
  vacatedSlotIndex: number;
}

interface FormationFieldProps {
  formation: Formation;
  players: (Player | undefined)[];
  /** The account's own team: its cards show their album levels. */
  showAlbumLevel?: boolean;
  /** Marca em cada titular se ele joga na posição, em uma posição secundária ou fora de posição. */
  showPositionFit?: boolean;
  /** Active Philosophy nodes for contextual characteristic-card tooltips. */
  masteryNodes?: ReadonlySet<MasteryNodeId>;
  /** Album levels that belong to this specific team (used for opponent match views). */
  albumLevels?: Partial<Record<string, AlbumLevel>>;
  showChemLines?: boolean;
  chemLinks?: ChemLink[];
  onPlayerClick?: (player: Player, posIndex: number) => void;
  // On touch devices a long press arms the same choose-a-target flow used by
  // the bench. A normal vertical gesture remains a page scroll.
  onPlayerLongPress?: (posIndex: number) => void;
  // Optional quick reorder for squad-management fields: drag one starter onto another.
  onPlayerDrop?: (fromIndex: number, toIndex: number) => void;
  // The draft lets a card move into an open position: with this on, an empty slot is also a drop target
  // (the source is still always a card), and a tap on it reaches `onEmptyClick`.
  allowEmptyDrop?: boolean;
  onEmptyClick?: (posIndex: number) => void;
  // Optional team-context stats. Omit this in Draft/shop/result previews so the field
  // stays on card values; Meu Time supplies it for both starters and the bench.
  effectiveStats?: Record<string, PlayerCardStats>;
  selectedPlayerIndex?: number | null;
  // Direct role assignment mode: the field becomes a focused picker for one
  // of the three match functions and surfaces only the useful decision stats.
  roleSelection?: GameRole | null;
  roleMetrics?: Record<string, RoleMetric>;
  roleSuggestionId?: string | null;
  // When a player is being moved (starter drag or reserve long-press shortcut),
  // colour every field slot according to that player's position fit.
  positionGuidePlayer?: Player | null;
  // Match mode — when provided, each token shows the live RATING (colour-coded) plus goal/assist
  // markers instead of the chemistry dot. Keyed by player.id (unique within a single XI).
  ratings?: Record<string, number>;
  goalsByPlayer?: Record<string, number>;
  assistsByPlayer?: Record<string, number>;
  // 🟨🟥🩹 Disciplina/lesão por jogador (durante a partida). Expulso é escurecido + 🟥; lesionado 🩹.
  disciplineByPlayer?: Record<string, { yellow: number; red: boolean; injury: boolean }>;
  // When the starting goalkeeper is sent off, the match engine keeps the XI order
  // for identity but moves a line player into the goal. The field mirrors that
  // state: the emergency keeper occupies the GK slot and his old slot is empty.
  emergencyGoalkeeper?: EmergencyGoalkeeperDisplay;
  // Draft: the slot holding a card that is only being considered, lit with a ring and a "NOVO" tag.
  ghostIndex?: number | null;
}

const POSITION_COLORS: Record<string, string> = {
  GK: '#F59E0B',
  CB: '#3B82F6', LB: '#3B82F6', RB: '#3B82F6',
  CDM: '#10B981', CM: '#10B981', CAM: '#10B981', LM: '#10B981', RM: '#10B981',
  LW: '#EF4444', RW: '#EF4444', ST: '#EF4444',
};

export default function FormationField({
  formation,
  players,
  showAlbumLevel = false,
  showPositionFit = false,
  masteryNodes,
  albumLevels,
  showChemLines = false,
  chemLinks,
  onPlayerClick,
  onPlayerLongPress,
  onPlayerDrop,
  allowEmptyDrop = false,
  onEmptyClick,
  effectiveStats = {},
  selectedPlayerIndex = null,
  roleSelection = null,
  roleMetrics = {},
  roleSuggestionId = null,
  positionGuidePlayer = null,
  ratings,
  goalsByPlayer,
  assistsByPlayer,
  disciplineByPlayer,
  emergencyGoalkeeper,
  ghostIndex = null,
}: FormationFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const fieldId = useId().replace(/:/g, '');
  const [fieldPixelWidth, setFieldPixelWidth] = useState(0);
  // The move transition (below) is switched on only after the field has been painted: measuring the width before the first paint
  // already forces a style pass, so a transition from the start would animate the cards from the guessed size to the real one.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const didDragRef = useRef(false);
  const mobileHoldTimerRef = useRef<number | null>(null);
  const mobileHoldRef = useRef<{ index: number; pointerId: number; startX: number; startY: number; triggered: boolean } | null>(null);
  const dragOverIndexRef = useRef<number | null>(null);
  const [nativeDragEnabled, setNativeDragEnabled] = useState(false);
  const ratingMode = !!ratings;
  const canReorderPlayers = !!onPlayerDrop && !roleSelection;
  const canUseNativeDrag = canReorderPlayers && nativeDragEnabled;
  // A starter gets its guide from the native drag state. A reserve is supplied
  // by SquadEditor after its long press, so the user can release the gesture
  // and then click the titular target without losing the guide.
  const guidedPlayer = positionGuidePlayer ?? (draggingIndex !== null ? players[draggingIndex] : null);
  const positionGuideActive = canReorderPlayers && !!guidedPlayer && (
    positionGuidePlayer !== null || draggingIndex !== null
  );
  const ratingColor = (r: number) => r >= 8.5 ? '#d4af37' : r >= 7.5 ? '#22c55e' : r >= 6.5 ? '#e5e7eb' : r <= 5.3 ? '#ef4444' : '#f59e0b';
  // Intrinsic aspect used for the SVG viewBox + token sizing maths. The field itself is now
  // FLUID: it fills its container up to maxW and keeps this aspect ratio, so it never overflows
  // on mobile (no sideways drag) and stays centred. Positions are placed in % of the field.
  const fieldWidth = 760;
  const fieldHeight = 1300;
  const maxW = 760;

  // Measured before the first paint, so the cards never show at a guessed size and then shrink.
  useLayoutEffect(() => {
    const node = fieldRef.current;
    if (!node) return;
    const updateWidth = () => setFieldPixelWidth(node.clientWidth || node.getBoundingClientRect().width);
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // HTML5 drag-and-drop is kept for mouse/trackpad input, while touch/pen uses
  // Pointer Events below. Mobile browsers do not consistently start a native
  // drag from a draggable element, so exposing `draggable` there would leave
  // the user with a press that does nothing (or drags only the image).
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setNativeDragEnabled(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  // A drag originating in the bench lives outside this component's field-card
  // handlers. Listen at document level so a cancelled drag or a drop on empty
  // grass can never leave an old destination highlighted.
  useEffect(() => {
    if (!canReorderPlayers) return;
    const clearDragState = () => {
      dragOverIndexRef.current = null;
      setDraggingIndex(null);
      setDragOverIndex(null);
    };
    document.addEventListener('dragend', clearDragState);
    document.addEventListener('drop', clearDragState);
    return () => {
      document.removeEventListener('dragend', clearDragState);
      document.removeEventListener('drop', clearDragState);
    };
  }, [canReorderPlayers]);

  // Five compact cards is the tightest supported row (5-3-2). Size the same
  // card used by the TITULARES section from the rendered field width so it
  // remains readable while preserving separation on narrow screens.
  const roomyCardScale = Math.min(1, Math.max(0.46, fieldPixelWidth > 0 ? (fieldPixelWidth * 0.18 - 8) / FIELD_CARD_WIDTH : 0.9)) * FIELD_CARD_SIZE_MULTIPLIER;
  // A Prancheta-adjusted shape can bring two players close: the cards shrink just enough that no card body sits on another
  // (the album level frame may still reach into the gap, as everywhere else). Untouched formations are never resized.
  const movedSlots = useMemo(() => Object.keys(formationMoves(formation.id)).map(Number), [formation.id]);
  const fitScale = movedSlots.length > 0 && fieldPixelWidth > 0
    ? cardFitScale(cardFieldSpots(baseFormationId(formation.id), formation.positions), movedSlots, {
      // With the album level shown, the frame reaches past the card body. Half of that reach counts: the frame is a thin ornament and
      // the game already lets one touch its neighbour a little (up to about 8% here, 4% in the plain formations), while the cards keep their size.
      w: (FIELD_CARD_WIDTH * roomyCardScale / fieldPixelWidth) * 100 * (showAlbumLevel ? 1 + Math.max(ALBUM_FRAME_MAX_REACH.left, ALBUM_FRAME_MAX_REACH.right) / 2 : 1),
      h: (FIELD_CARD_HEIGHT * roomyCardScale / (fieldPixelWidth * (fieldHeight / fieldWidth))) * 100 * (showAlbumLevel ? 1 + Math.max(ALBUM_FRAME_MAX_REACH.top, ALBUM_FRAME_MAX_REACH.bottom) / 2 : 1),
    })
    : 1;
  const cardScale = roomyCardScale * fitScale;
  // Keep the native drop target exactly aligned with the visible scaled card.
  // The previous fixed wrapper was wider than the card on narrow fields, so a
  // drop on nearby grass could still be interpreted as a drop on the player.
  const displayedCardWidth = FIELD_CARD_WIDTH * cardScale;
  const displayedCardHeight = FIELD_CARD_HEIGHT * cardScale;
  // The display order still belongs to the original XI. For the special red-card goalkeeper state, the
  // emergency line player is rendered in goal and his old position is left vacant (a visible 10-man side).
  const slotView = (index: number) => {
    const isEmergencyGoalkeeperSlot = emergencyGoalkeeper?.goalkeeperSlotIndex === index;
    const isVacatedSlot = emergencyGoalkeeper?.vacatedSlotIndex === index;
    const emergencyPlayer = emergencyGoalkeeper ? players.find(p => p?.id === emergencyGoalkeeper.playerId) : undefined;
    const player = isEmergencyGoalkeeperSlot ? emergencyPlayer : isVacatedSlot ? undefined : players[index];
    return { player, isEmergencyGoalkeeperSlot, isVacatedSlot };
  };
  // Keep the formation's original depth instead of snapping positions into broad
  // row bands. This matters in shapes such as 4-3-3, where the central striker
  // is intentionally ahead of the wingers. The small clamp keeps the outer card
  // edges inside the field, especially for the goalkeeper at 92%.
  const visualY = (y: number, positionIndex?: number) =>
    positionIndex === undefined ? Math.min(90, Math.max(10, y)) : cardFieldY(baseFormationId(formation.id), positionIndex, y);

  const handlePlayerDragStart = (event: DragEvent<HTMLDivElement>, index: number) => {
    if (!canUseNativeDrag || !players[index]) return;
    didDragRef.current = true;
    dragOverIndexRef.current = null;
    setDraggingIndex(index);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    event.dataTransfer.setData('application/x-ucl-player-index', String(index));

    // Browsers otherwise pick the first draggable child (the portrait) as the
    // native ghost image. Use the whole positioned card so the shortcut feels
    // like moving a card, not just dragging its photo.
    const cardElement = event.currentTarget.querySelector<HTMLElement>('[data-player-card="true"]') ?? event.currentTarget;
    const cardRect = cardElement.getBoundingClientRect();
    event.dataTransfer.setDragImage(cardElement, cardRect.width / 2, cardRect.height / 2);
  };

  const readDraggedIndex = (event: DragEvent<HTMLDivElement>) => {
    const rawIndex = event.dataTransfer.getData('application/x-ucl-player-index') || event.dataTransfer.getData('text/plain');
    const sourceIndex = Number(rawIndex);
    return Number.isInteger(sourceIndex) && sourceIndex >= 0 ? sourceIndex : null;
  };

  const handlePlayerDragOver = (event: DragEvent<HTMLDivElement>, index: number) => {
    const sourceIndex = draggingIndex ?? readDraggedIndex(event);
    const hasPlayerPayload = event.dataTransfer.types.includes('application/x-ucl-player-index');
    if (!canReorderPlayers || (sourceIndex === null && !hasPlayerPayload) || sourceIndex === index || (!players[index] && !allowEmptyDrop)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverIndexRef.current !== index) {
      dragOverIndexRef.current = index;
      setDragOverIndex(index);
    }
  };

  const handlePlayerDrop = (event: DragEvent<HTMLDivElement>, targetIndex: number) => {
    if (!canReorderPlayers || (!players[targetIndex] && !allowEmptyDrop)) return;
    event.preventDefault();
    const sourceIndex = draggingIndex ?? readDraggedIndex(event);
    if (sourceIndex !== null && sourceIndex !== targetIndex) {
      onPlayerDrop?.(sourceIndex, targetIndex);
    }
    dragOverIndexRef.current = null;
    setDraggingIndex(null);
    setDragOverIndex(null);
  };

  const handleFieldDrop = () => {
    // A drop on the field background is intentionally a no-op: it cancels the
    // pending target instead of guessing which nearby player was intended.
    dragOverIndexRef.current = null;
    setDraggingIndex(null);
    setDragOverIndex(null);
  };

  const handlePlayerDragEnd = () => {
    dragOverIndexRef.current = null;
    setDraggingIndex(null);
    setDragOverIndex(null);
    // A native drag may be followed by a synthetic click. Ignore that click, but
    // release the guard on the next task so a later intentional click still works.
    window.setTimeout(() => { didDragRef.current = false; }, 0);
  };

  // The click that can follow a long press is swallowed, but only for a moment: when the browser sends none
  // (the finger drifted into a scroll, the pointer was cancelled), the guard must not eat the tap on the target.
  const releaseClickGuardSoon = () => {
    window.setTimeout(() => { didDragRef.current = false; }, 400);
  };

  const clearMobileHold = () => {
    if (mobileHoldTimerRef.current !== null) {
      window.clearTimeout(mobileHoldTimerRef.current);
      mobileHoldTimerRef.current = null;
    }
    mobileHoldRef.current = null;
  };

  const handlePlayerPointerDown = (event: ReactPointerEvent<HTMLDivElement>, index: number) => {
    // Desktop keeps native drag-and-drop. On touch/pen, do not capture or
    // cancel the pointer here: the browser must remain free to scroll.
    if (!canReorderPlayers || event.pointerType === 'mouse' || !players[index] || event.button !== 0) return;
    // With a player already chosen to swap, every touch is the choice of the target: a slow tap must not count as a new hold.
    if (positionGuidePlayer !== null) return;
    clearMobileHold();
    const hold = { index, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, triggered: false };
    mobileHoldRef.current = hold;
    mobileHoldTimerRef.current = window.setTimeout(() => {
      const current = mobileHoldRef.current;
      if (!current || current.pointerId !== hold.pointerId || current.index !== index) return;
      current.triggered = true;
      // Prevent the synthetic click after the long press from opening the modal.
      didDragRef.current = true;
      onPlayerLongPress?.(index);
    }, 280);
  };

  const handlePlayerPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = mobileHoldRef.current;
    if (!current || current.pointerId !== event.pointerId || event.pointerType === 'mouse' || current.triggered) return;

    // Any intentional movement before the hold is a scroll/gesture, not a
    // reorder. Cancelling the timer lets the browser handle vertical panning.
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
    if (distance >= 12) clearMobileHold();
  };

  const handlePlayerPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = mobileHoldRef.current;
    if (!current || current.pointerId !== event.pointerId || event.pointerType === 'mouse') return;
    const wasLongPress = current.triggered;
    clearMobileHold();
    if (wasLongPress) {
      event.preventDefault();
      didDragRef.current = true;
      releaseClickGuardSoon();
    }
  };

  const handlePlayerPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = mobileHoldRef.current;
    if (!current || current.pointerId !== event.pointerId || event.pointerType === 'mouse') return;
    if (current.triggered) { didDragRef.current = true; releaseClickGuardSoon(); }
    clearMobileHold();
  };

  useEffect(() => () => clearMobileHold(), []);

  return (
    <div className="mx-auto w-full" style={{ maxWidth: maxW }}>
      <div
        ref={fieldRef}
        className="relative isolate rounded-xl overflow-hidden"
        onDrop={handleFieldDrop}
        style={{
          width: '100%',
          aspectRatio: `${fieldWidth} / ${fieldHeight}`,
          background: [
            'radial-gradient(ellipse at 50% 44%, rgba(35, 126, 57, 0.22) 0%, rgba(9, 49, 19, 0) 64%)',
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0%, rgba(255,255,255,0.025) 7%, rgba(0,0,0,0.02) 7%, rgba(0,0,0,0.02) 14%)',
            'linear-gradient(180deg, #08250E 0%, #0B3516 48%, #08270F 100%)',
          ].join(','),
          border: '1px solid #2E7D43',
          boxShadow: 'inset 0 0 0 1px rgba(110, 201, 113, 0.12), inset 0 0 42px rgba(0, 0, 0, 0.24), 0 12px 30px rgba(0, 0, 0, 0.2)',
        }}
      >
      {/* Field markings — scales with the container via viewBox */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox={`0 0 ${fieldWidth} ${fieldHeight}`}
        preserveAspectRatio="none"
        style={{ opacity: 0.46 }}
      >
        {/* Subtle field wash keeps the markings legible without competing with cards. */}
        <defs>
          <linearGradient id={`${fieldId}-lines`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#73C87A" stopOpacity="0.72" />
            <stop offset="50%" stopColor="#4DAB5B" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#73C87A" stopOpacity="0.72" />
          </linearGradient>
        </defs>

        {/* Outer border */}
        <rect x="10" y="10" width={fieldWidth - 20} height={fieldHeight - 20}
          fill="none" stroke={`url(#${fieldId}-lines)`} strokeWidth="2" rx="5" />

        {/* Center line */}
        <line x1="10" y1={fieldHeight / 2} x2={fieldWidth - 10} y2={fieldHeight / 2}
          stroke="#5CAF67" strokeWidth="1.4" />

        {/* Center circle */}
        <circle cx={fieldWidth / 2} cy={fieldHeight / 2} r={45}
          fill="rgba(68, 171, 88, 0.035)" stroke="#5CAF67" strokeWidth="1.35" />
        <circle cx={fieldWidth / 2} cy={fieldHeight / 2} r="3"
          fill="#78D17C" />

        {/* Top penalty area */}
        <rect x={fieldWidth * 0.25} y="10" width={fieldWidth * 0.5} height={fieldHeight * 0.18}
          fill="rgba(72, 176, 88, 0.025)" stroke="#4DAB5B" strokeWidth="1.25" />
        {/* Top goal area */}
        <rect x={fieldWidth * 0.35} y="10" width={fieldWidth * 0.3} height={fieldHeight * 0.08}
          fill="none" stroke="#4DAB5B" strokeWidth="1.25" />
        <circle cx={fieldWidth / 2} cy={fieldHeight * 0.18} r="2.2" fill="#78D17C" />

        {/* Bottom penalty area */}
        <rect x={fieldWidth * 0.25} y={fieldHeight - fieldHeight * 0.18 - 10}
          width={fieldWidth * 0.5} height={fieldHeight * 0.18}
          fill="rgba(72, 176, 88, 0.025)" stroke="#4DAB5B" strokeWidth="1.25" />
        {/* Bottom goal area */}
        <rect x={fieldWidth * 0.35} y={fieldHeight - fieldHeight * 0.08 - 10}
          width={fieldWidth * 0.3} height={fieldHeight * 0.08}
          fill="none" stroke="#4DAB5B" strokeWidth="1.25" />
        <circle cx={fieldWidth / 2} cy={fieldHeight * 0.82} r="2.2" fill="#78D17C" />

      </svg>

      {/* Chemistry connection web — real links (club / nation / coach / partner), colour
          coded. Selecting a player highlights only their connections. Drawn in its own
          full-opacity SVG (the markings layer above is dimmed to 30%). */}
      {showChemLines && chemLinks && chemLinks.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${fieldWidth} ${fieldHeight}`} preserveAspectRatio="none">
          {chemLinks.map((link, idx) => {
            const posA = formation.positions[link.aIndex];
            const posB = formation.positions[link.bIndex];
            if (!posA || !posB) return null;
            const x1 = (posA.x / 100) * fieldWidth, y1 = (visualY(posA.y, link.aIndex) / 100) * fieldHeight;
            const x2 = (posB.x / 100) * fieldWidth, y2 = (visualY(posB.y, link.bIndex) / 100) * fieldHeight;
            const color = CHEM_LINK_COLOR[link.type];
            const hasSel = selectedPlayerIndex !== null && selectedPlayerIndex < formation.positions.length;
            const touchesSel = hasSel && (link.aIndex === selectedPlayerIndex || link.bIndex === selectedPlayerIndex);
            const opacity = hasSel ? (touchesSel ? 1 : 0.14) : 0.62;
            const width = touchesSel ? 3.2 : 2;
            return (
              <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={color} strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            );
          })}
        </svg>
      )}

      {/* Player tokens — positioned in % of the field so they track the fluid size */}
      {formation.positions.map((pos, index) => {
        const { player } = slotView(index);
        const posColor = POSITION_COLORS[pos.role] || '#8A8A9A';

        const disc = player ? disciplineByPlayer?.[player.id] : undefined;
        const sentOff = !!disc?.red;
        const roleMetric = roleSelection && player ? roleMetrics[player.id] : undefined;
        const isRoleSuggestion = !!roleSelection && player?.id === roleSuggestionId;
        const roleAccent = roleSelection === 'captain' ? '#F5B731' : roleSelection === 'penalty' ? '#D4DAE3' : '#3B82F6';
        const positionFitType = positionGuideActive && guidedPlayer
          ? positionFit(guidedPlayer, pos.role)
          : null;
        const positionGuideColor = positionFitType === 'native'
          ? '#22C55E'
          : positionFitType === 'secondary'
            ? '#EAB308'
            : positionFitType === 'off'
              ? '#EF4444'
              : null;
        // Do not colour the source card itself during a starter/long-press
        // swap; the remaining cards are the possible destinations. For a
        // reserve source, all eleven field cards are destinations.
        const isPositionGuideTarget = positionGuideColor !== null
          && index !== draggingIndex
          && player?.id !== guidedPlayer?.id;

        return (
          <motion.div
            key={index}
            className={`absolute flex items-center justify-center ${canReorderPlayers && player ? 'cursor-grab active:cursor-grabbing' : ''} ${dragOverIndex === index ? 'z-20' : ''}`}
            data-player-slot={index}
            style={{
              left: `${pos.x}%`, top: `${visualY(pos.y, index)}%`, width: displayedCardWidth, height: displayedCardHeight, transition: settled ? CARD_MOVE_TRANSITION : undefined,
              // Vertical gestures belong to the page. Reordering on touch is
              // explicitly armed by a long press, just like the bench.
              touchAction: canReorderPlayers && player ? 'pan-y' : undefined,
              ...(isPositionGuideTarget ? {
                borderRadius: 12,
                boxShadow: `0 0 0 2px ${positionGuideColor}, 0 0 14px ${positionGuideColor}99`,
              } : roleSelection && player ? {
                borderRadius: 12,
                boxShadow: isRoleSuggestion
                  ? `0 0 0 2px ${roleAccent}, 0 0 20px ${roleAccent}CC`
                  : `0 0 0 1px ${roleAccent}66`,
              } : {}),
            }}
            transformTemplate={(_, generated) => `translate(-50%, -50%) ${generated}`}
            // No entry animation anywhere: the cards are simply there when the screen opens (project rule: no cascade on entry).
            initial={false}
            draggable={canUseNativeDrag && !!player}
            // Use the native capture handlers because Framer Motion reserves
            // onDragStart/onDragEnd for its own pointer-drag API.
            onDragStartCapture={event => handlePlayerDragStart(event, index)}
            onDragOver={event => handlePlayerDragOver(event, index)}
            onDragLeave={event => {
              const related = event.relatedTarget;
              if (!(related instanceof Node) || !event.currentTarget.contains(related)) {
                if (dragOverIndexRef.current === index) {
                  dragOverIndexRef.current = null;
                  setDragOverIndex(null);
                }
              }
            }}
            onDrop={event => handlePlayerDrop(event, index)}
            onDragEndCapture={handlePlayerDragEnd}
            onPointerDown={event => handlePlayerPointerDown(event, index)}
            onPointerMove={handlePlayerPointerMove}
            onPointerUp={handlePlayerPointerUp}
            onPointerCancel={handlePlayerPointerCancel}
            onClick={() => {
              if (didDragRef.current) {
                didDragRef.current = false;
                return;
              }
              if (player) onPlayerClick?.(player, index);
              else onEmptyClick?.(index);
            }}
            title={canReorderPlayers && player
              ? (nativeDragEnabled ? 'Arraste sobre outro jogador para trocar' : 'Segure para escolher o jogador que será trocado')
              : undefined}
          >
            <div className="relative" style={{ width: FIELD_CARD_WIDTH, height: FIELD_CARD_HEIGHT, transform: `scale(${cardScale})`, transformOrigin: 'center center', opacity: draggingIndex === index ? 0.52 : 1, transition: settled ? 'transform 200ms ease-out' : undefined }}>
              {roleSelection && player && roleMetric && (
                <div
                  className="absolute left-1/2 top-[-30px] z-30 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-1.5 text-[12px] font-black leading-none"
                  style={{ color: '#FFF', background: '#08080FCC', border: `1px solid ${isRoleSuggestion ? roleAccent : `${roleAccent}66`}`, fontFamily: 'var(--font-game), sans-serif' }}
                >
                  {isRoleSuggestion ? '★ ' : ''}{roleMetric.primaryLabel} {roleMetric.primaryValue}
                  {roleMetric.secondaryLabel ? ` · ${roleMetric.secondaryLabel} ${roleMetric.secondaryValue}` : ''}
                  {roleMetric.traitLabel ? ` · ${roleMetric.traitLabel}` : ''}
                </div>
              )}
              <div style={{ opacity: sentOff ? 0.42 : 1, filter: sentOff ? 'grayscale(1)' : 'none' }}>
                {player ? (
                  <PlayerCard player={player} compact lite effectiveStats={effectiveStats[player.id]} albumLevel={albumLevels?.[player.id]} showAlbumLevel={showAlbumLevel} masteryNodes={masteryNodes} />
                ) : (
                  <div
                    className="flex flex-col items-center justify-center rounded-xl"
                    aria-label={`Posição ${posLabel(pos.role)}`}
                    style={{
                      width: 92,
                      height: 146,
                      color: posColor,
                      background: 'linear-gradient(160deg, rgba(9, 18, 28, 0.88), rgba(9, 11, 20, 0.96))',
                      border: `1px dashed ${posColor}99`,
                      boxShadow: isPositionGuideTarget
                        ? `0 0 0 2px ${positionGuideColor}, 0 0 14px ${positionGuideColor}99`
                        : `inset 0 0 0 1px ${posColor}22, 0 4px 12px rgba(0, 0, 0, 0.22)`,
                      fontFamily: 'var(--font-game), sans-serif',
                      textShadow: '0 1px 3px rgba(0, 0, 0, 0.8)',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--font-display), sans-serif', fontSize: 25, lineHeight: 1 }}>
                      {posLabel(pos.role)}
                    </span>
                    <span style={{ marginTop: 4, fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', color: '#A7A7B8' }}>
                      POSIÇÃO
                    </span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}

      {/* The marks live in their own layer above every card, so a neighbouring card can never cover them.
          The rating and goal pills keep the card's scale; the card and injury chip does not, so it stays
          readable on a phone. */}
      <div className="pointer-events-none absolute inset-0" style={{ zIndex: 30 }}>
        {formation.positions.map((pos, index) => {
          const { player, isEmergencyGoalkeeperSlot, isVacatedSlot } = slotView(index);
          const r = player ? ratings?.[player.id] : undefined;
          const g = player ? (goalsByPlayer?.[player.id] ?? 0) : 0;
          const a = player ? (assistsByPlayer?.[player.id] ?? 0) : 0;
          const disc = player ? disciplineByPlayer?.[player.id] : undefined;
          return (
            <div
              key={index}
              className="absolute flex items-center justify-center"
              style={{ left: `${pos.x}%`, top: `${visualY(pos.y, index)}%`, width: displayedCardWidth, height: displayedCardHeight, transform: 'translate(-50%, -50%)', transition: settled ? CARD_MOVE_TRANSITION : undefined }}
            >
              <div className="relative" style={{ width: FIELD_CARD_WIDTH, height: FIELD_CARD_HEIGHT, transform: `scale(${cardScale})`, transformOrigin: 'center center', transition: settled ? 'transform 200ms ease-out' : undefined }}>
              {showPositionFit && player ? <FitTag fit={positionFit(player, pos.role)} label={posLabel(pos.role)} /> : null}
              {ratingMode && player && r !== undefined && (
                <span
                  className="absolute left-1/2 rounded font-black leading-none"
                  style={{
                    bottom: -9, transform: 'translateX(-50%)', fontSize: 12, padding: '3px 5px',
                    color: ratingColor(r), background: '#0B0B14', border: `1px solid ${ratingColor(r)}`,
                    fontFamily: 'var(--font-game), sans-serif', whiteSpace: 'nowrap', zIndex: 5,
                  }}
                >
                  {r.toFixed(1)}
                </span>
              )}
              {ratingMode && isEmergencyGoalkeeperSlot && player && (
                <span
                  className="absolute rounded-full font-black leading-none"
                  style={{ bottom: -9, left: -9, fontSize: 9, padding: '2px 4px', color: '#FDE68A', background: '#29200A', border: '1px solid #D4AF37', fontFamily: 'var(--font-game), sans-serif', whiteSpace: 'nowrap', zIndex: 5 }}
                >
                  GK
                </span>
              )}
              {ratingMode && isVacatedSlot && (
                <span
                  className="absolute rounded-full font-black leading-none"
                  style={{ bottom: -9, right: -9, fontSize: 8, padding: '2px 4px', color: '#9CA3AF', background: '#11111B', border: '1px solid #4B5563', fontFamily: 'var(--font-game), sans-serif', whiteSpace: 'nowrap', zIndex: 5 }}
                >
                  VAGA
                </span>
              )}
              </div>
              {player && disc && (disc.red || disc.injury || disc.yellow > 0) ? <StatusChip disc={disc} /> : null}
              {ratingMode && player && (g > 0 || a > 0) ? <GoalChip goals={g} assists={a} /> : null}
              {ghostIndex === index && player ? <GhostMark /> : null}
            </div>
          );
        })}
      </div>

      </div>
    </div>
  );
}

export const FIT_TAG = {
  native: { color: '#86EFAC', border: '#22C55E', suffix: '', text: 'Na posição' },
  secondary: { color: '#FDE047', border: '#EAB308', suffix: ' · 2ª', text: '2ª posição' },
  off: { color: '#FCA5A5', border: '#EF4444', suffix: ' · fora', text: 'Fora de posição' },
} as const;

/** A tag on top of the card: the slot's position, coloured by how well the player fits it. */
function FitTag({ fit, label }: { fit: keyof typeof FIT_TAG; label: string }) {
  const tag = FIT_TAG[fit];
  return (
    <span
      className="absolute left-1/2 rounded-full font-black leading-none"
      style={{ top: -9, transform: 'translateX(-50%)', fontSize: 10, padding: '3px 6px', color: tag.color, background: '#0B0B14', border: `1px solid ${tag.border}`, fontFamily: 'var(--font-game), sans-serif', whiteSpace: 'nowrap', zIndex: 5 }}
    >
      {label}{tag.suffix}
    </span>
  );
}

/** The look shared by the marks that sit on a card's corner: same height and soft dark chip, not scaled with the card. */
/** Height of the box every glyph of a corner chip sits in. */
const ICON_BOX = 14;
/** The ball emoji's drawing sits a little off the centre of its line box; this puts it level with the rest. */
const BALL_NUDGE = 1.5;

const CORNER_CHIP: CSSProperties = {
  minHeight: 20,
  padding: '2px 4px',
  background: 'rgba(8,8,16,.78)',
  border: '1px solid rgba(255,255,255,.22)',
  boxShadow: '0 1px 4px rgba(0,0,0,.55)',
};

/** A ring and a tag over the card that is only being considered, not yet in the team. */
function GhostMark() {
  return (
    <>
      <span aria-hidden="true" className="absolute inset-0 rounded-xl motion-safe:animate-pulse" style={{ boxShadow: '0 0 0 2px var(--ui-brand-strong), 0 0 16px rgba(232,200,74,.85)' }} />
      <span
        className="absolute left-1/2 -top-2 -translate-x-1/2 rounded-full px-1.5 py-0.5 text-[9px] font-black leading-none"
        style={{ background: 'var(--ui-brand-strong)', color: 'var(--ui-brand-ink)', fontFamily: 'var(--font-game), sans-serif' }}
      >
        NOVO
      </span>
    </>
  );
}

type Discipline = { yellow: number; red: boolean; injury: boolean };

/** Goals and assists of a player in the match, on the card's top-right corner. */
function GoalChip({ goals, assists }: { goals: number; assists: number }) {
  const label = [goals > 0 ? `${goals} ${goals === 1 ? 'gol' : 'gols'}` : null, assists > 0 ? `${assists} ${assists === 1 ? 'assistência' : 'assistências'}` : null].filter(Boolean).join(', ');
  // Every piece sits in a box of the same fixed height, centred, so the ball (an emoji with its own font
  // metrics), the drawn "A" and the digits share one line instead of drifting by a pixel or two.
  const part = (icon: ReactNode, count: number) => (
    <span className="inline-flex items-center gap-0.5" style={{ height: ICON_BOX }}>
      <span aria-hidden="true" className="inline-flex items-center justify-center" style={{ width: ICON_BOX, height: ICON_BOX }}>{icon}</span>
      {count > 1 ? <span className="inline-flex items-center" style={{ height: ICON_BOX, lineHeight: `${ICON_BOX}px` }}>{count}</span> : null}
    </span>
  );
  return (
    <span
      role="img"
      aria-label={label}
      className="absolute flex items-center gap-1 rounded-full font-black"
      style={{ ...CORNER_CHIP, top: -9, right: -9, fontSize: 12, color: '#FFF', fontFamily: 'var(--font-game), sans-serif', whiteSpace: 'nowrap' }}
    >
      {goals > 0 ? part(<span style={{ fontSize: 12, lineHeight: 1, transform: `translateY(${BALL_NUDGE}px)` }}>⚽</span>, goals) : null}
      {assists > 0 ? part(<AssistIcon size={ICON_BOX - 1} />, assists) : null}
    </span>
  );
}

/** Card and injury marks of a player, at a fixed size (not the card's scale), on a soft dark chip: readable on a phone without shouting. */
function StatusChip({ disc }: { disc: Discipline }) {
  const label = [
    disc.red ? 'Expulso' : disc.yellow > 1 ? 'Dois cartões amarelos' : disc.yellow === 1 ? 'Cartão amarelo' : null,
    disc.injury ? 'Lesionado' : null,
  ].filter(Boolean).join(', ');
  return (
    <span
      role="img"
      aria-label={label}
      className="absolute flex items-center gap-0.5 rounded-full leading-none"
      style={{ ...CORNER_CHIP, top: -9, left: -9 }}
    >
      {disc.red ? <CardIcon color="red" size={13} /> : disc.yellow > 1 ? <CardIcon color="yellow" count={2} size={13} /> : disc.yellow === 1 ? <CardIcon color="yellow" size={13} /> : null}
      {disc.injury ? <InjuryIcon size={13} /> : null}
    </span>
  );
}
