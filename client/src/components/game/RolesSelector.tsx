// UCL Immortals — Captain, penalty-taker & free-kick-taker selector
// Shared by the squad-review screen (after the draft) and the league "MEU TIME"
// tab (between matches). Lets the manager choose who wears the armband and who
// takes the penalties that occur DURING a match.
//
// The effect numbers below mirror the engine so the UI never lies:
//  - Captain: the captain's single best BASE attribute is boosted +CAPTAIN_BOOST for every
//      teammate (gameEngine.captainBestStatFromStarters / CAPTAIN_BOOST = +3, multiplied with Capitão Nato + Braçadeira)
//  - Penalty taker: takes in-match penalties, shoots first in the shootout and gets +5 composure;
//      success scales with effective composure (+ penalty traits when PLAYER_STYLES_ENABLED).
//  - Free-kick taker: takes direct free kicks; success scales with effective (shooting + composure) / 2.

import { useState } from 'react';
import { Info, Plus } from 'lucide-react';
import { CAPTAIN_BOOST, CAPITAO_NATO_BASE_MULTIPLIER, capitaoNatoMultiplier, captainBestStatFromStarters, type EffectiveStats } from '@shared/game/gameEngine';
import { hasPrinciple, MASTERY, type MasteryNodeId } from '@shared/game/coachMastery';
import { activePlayerTraits, getPenaltyComposureBonus, hasPlayerTrait, PLAYER_STYLES_ENABLED } from '@shared/game/traits';
import type { Player } from '@shared/game/gameData';
import PlayerPortrait from './PlayerPortrait';

type RoleStat = 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'composure';
type EffectiveRoleStats = Pick<EffectiveStats, RoleStat>;

export type GameRole = 'captain' | 'penalty' | 'freeKick';

export interface RoleMetric {
  primaryLabel: string;
  primaryValue: number | string;
  secondaryLabel?: string;
  secondaryValue?: number;
  traitLabel?: string;
}

export interface RoleablePlayer {
  id: string;
  shortName: string;
  position: string;
  /** Slot role on the pitch (e.g. 'GK'), when known. Falls back to `position`. */
  matchRole?: string;
  overall: number;
  effectiveOverall?: number;
  rarity?: string;
  photoUrl?: string;
  composure?: number;
  pace?: number;
  shooting?: number;
  passing?: number;
  dribbling?: number;
  defending?: number;
  physical?: number;
  traits?: string[];
  capitaoNato?: boolean;
  capitaoNatoWins?: number;
  // In Meu Time/Revisão, role decisions and displayed dead-ball values use the
  // same effective team-context attributes shown on the player card.
  effectiveStats?: EffectiveRoleStats;
}

interface RolesSelectorProps {
  players: RoleablePlayer[]; // the 11 starters
  captainId: string | null | undefined;
  penaltyTakerId: string | null | undefined;
  freeKickTakerId: string | null | undefined;
  onActivateRole: (role: GameRole) => void;
  activeRole?: GameRole | null;
  masteryNodes?: ReadonlySet<MasteryNodeId>;
}

const STAT_SHORT_LABELS: Record<string, string> = {
  pace: 'RIT', shooting: 'FIN', passing: 'PAS', dribbling: 'DRI', defending: 'DEF', physical: 'FÍS',
};
const roleStatValue = (p: RoleablePlayer, stat: RoleStat): number => p.effectiveStats?.[stat] ?? p[stat] ?? 0;
const isPenaltySpecialist = (p: RoleablePlayer): boolean => hasPlayerTrait(p.traits, 'Cobrador de Pênaltis');
const isFreeKickSpecialist = (p: RoleablePlayer): boolean =>
  hasPlayerTrait(p.traits, 'Cobrador de Falta') || hasPlayerTrait(p.traits, 'Cobrança de Falta');
const hasBracadeira = (nodes?: ReadonlySet<MasteryNodeId>): boolean => !!nodes && hasPrinciple(nodes, 'capitaoNato');

function captainBestStatOf(p: RoleablePlayer): { shortLabel: string; value: number } {
  const stat = (captainBestStatFromStarters([p as unknown as Player], p.id) ?? 'pace') as RoleStat;
  return { shortLabel: STAT_SHORT_LABELS[stat] ?? stat.toUpperCase(), value: p[stat] ?? 0 };
}

function captainBoostAmount(p: RoleablePlayer, nodes?: ReadonlySet<MasteryNodeId>): number {
  if (!p.capitaoNato) return CAPTAIN_BOOST;
  return CAPTAIN_BOOST * (capitaoNatoMultiplier(p.capitaoNatoWins) + (hasBracadeira(nodes) ? MASTERY.capitaoNatoBaseExtra : 0));
}

function penaltyScoreFor(p: RoleablePlayer): number {
  return roleStatValue(p, 'composure') + getPenaltyComposureBonus(activePlayerTraits(p.traits));
}

const overallForDisplay = (p: RoleablePlayer): number => p.effectiveOverall ?? p.overall;

export function suggestedRoleId(players: RoleablePlayer[], role: GameRole, masteryNodes?: ReadonlySet<MasteryNodeId>): string | undefined {
  // Match the engine's automatic pick: avoid suggesting the goalkeeper for dead balls unless specialist.
  const eligible = role === 'captain'
    ? players
    : players.filter(p => (p.matchRole ?? p.position) !== 'GK' || (role === 'penalty' ? isPenaltySpecialist(p) : isFreeKickSpecialist(p)));
  const pool = eligible.length > 0 ? eligible : players;
  const ranked = [...pool].sort((a, b) => {
    if (role === 'captain') {
      return captainBoostAmount(b, masteryNodes) - captainBoostAmount(a, masteryNodes)
        || captainBestStatOf(b).value - captainBestStatOf(a).value
        || overallForDisplay(b) - overallForDisplay(a);
    }
    if (role === 'penalty') return penaltyScoreFor(b) - penaltyScoreFor(a) || overallForDisplay(b) - overallForDisplay(a);
    return (roleStatValue(b, 'shooting') + roleStatValue(b, 'composure')) - (roleStatValue(a, 'shooting') + roleStatValue(a, 'composure'))
      || overallForDisplay(b) - overallForDisplay(a);
  });
  return ranked[0]?.id;
}

export function roleMetricFor(player: RoleablePlayer, role: GameRole, masteryNodes?: ReadonlySet<MasteryNodeId>): RoleMetric {
  if (role === 'captain') {
    const best = captainBestStatOf(player);
    return {
      primaryLabel: `+${captainBoostAmount(player, masteryNodes)}`,
      primaryValue: best.shortLabel,
      traitLabel: player.capitaoNato ? 'NATO' : undefined,
    };
  }
  if (role === 'penalty') {
    const clutch = ['Especialista em Decisões', 'Frio na Final'].some(name => hasPlayerTrait(player.traits, name));
    return {
      primaryLabel: 'COMP',
      primaryValue: Math.round(penaltyScoreFor(player)),
      traitLabel: isPenaltySpecialist(player) ? 'COBRADOR' : clutch ? 'FRIO' : undefined,
    };
  }
  return {
    primaryLabel: 'FIN',
    primaryValue: Math.round(roleStatValue(player, 'shooting')),
    secondaryLabel: 'COMP',
    secondaryValue: Math.round(roleStatValue(player, 'composure')),
    traitLabel: isFreeKickSpecialist(player) ? 'ESPECIALISTA' : undefined,
  };
}

/** Badge artwork per match role (public/roles). */
function RoleArt({ role, size }: { role: GameRole; size: number }) {
  return (
    <img
      src={`/roles/${role}.webp`}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      className="pointer-events-none shrink-0 select-none"
      style={{ width: size, height: size }}
    />
  );
}

export default function RolesSelector({
  players,
  captainId,
  penaltyTakerId,
  freeKickTakerId,
  onActivateRole,
  activeRole = null,
  masteryNodes,
}: RolesSelectorProps) {
  const [infoRole, setInfoRole] = useState<GameRole | null>(null);
  const captainBaseMult = CAPITAO_NATO_BASE_MULTIPLIER + (hasBracadeira(masteryNodes) ? MASTERY.capitaoNatoBaseExtra : 0);

  const captain = players.find(p => p.id === captainId);
  const taker = players.find(p => p.id === penaltyTakerId);
  const fkTaker = players.find(p => p.id === freeKickTakerId);
  const roleCards: Array<{ role: GameRole; label: string; color: string; player?: RoleablePlayer }> = [
    { role: 'captain', label: 'CAPITÃO', color: '#F5B731', player: captain },
    { role: 'penalty', label: 'PÊNALTI', color: '#D4DAE3', player: taker },
    { role: 'freeKick', label: 'FALTA', color: '#3B82F6', player: fkTaker },
  ];

  const info: Record<GameRole, { title: string; description: string; metric: string }> = {
    captain: {
      title: 'CAPITÃO',
      description: `Todo o time ganha +${CAPTAIN_BOOST} no melhor atributo base do capitão. Com Capitão Nato, o bônus começa em ×${captainBaseMult} e soma ×1 por vitória dele como capitão.`,
      metric: 'Cada jogador no campo mostra o bônus real que aplica ao time inteiro.',
    },
    penalty: {
      title: 'PÊNALTI',
      description: 'É o cobrador prioritário durante o jogo, abre a disputa de pênaltis e recebe +5 de Compostura quando cobra.',
      metric: PLAYER_STYLES_ENABLED
        ? 'Compare a Compostura efetiva e os estilos de cobrança ou frieza.'
        : 'Compare a Compostura efetiva para encontrar o mais confiável.',
    },
    freeKick: {
      title: 'FALTA',
      description: 'É o cobrador prioritário das faltas perigosas durante o jogo.',
      metric: 'Compare Finalização e Compostura efetivas. A chance de gol usa a média das duas.',
    },
  };

  return (
    <div className="rounded-xl p-4" style={{ background: 'var(--ui-surface-1)', border: '1px solid var(--ui-surface-3)' }}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-base font-black tracking-widest" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FFF' }}>
          FUNÇÕES DE JOGO
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
        {roleCards.map(card => {
          const isActive = activeRole === card.role;
          const infoOpen = infoRole === card.role;
          return (
            <div
              key={card.role}
              className="relative min-w-0 overflow-hidden rounded-xl transition-colors"
              style={{
                background: isActive ? `linear-gradient(180deg, ${card.color}26, ${card.color}0d)` : 'linear-gradient(180deg, #17172d, #111122)',
                border: `1px solid ${isActive ? `${card.color}aa` : infoOpen ? `${card.color}66` : '#26263A'}`,
                boxShadow: isActive ? `0 0 0 1px ${card.color}33, 0 4px 14px ${card.color}22` : undefined,
              }}
            >
              <button
                type="button"
                onClick={() => onActivateRole(card.role)}
                aria-pressed={isActive}
                className="flex w-full min-w-0 flex-col items-center gap-1.5 px-1.5 pb-2.5 pt-3 text-center transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset"
                style={{ color: card.color }}
                title={`Escolher ${card.label.toLowerCase()} no campo`}
              >
                <RoleArt role={card.role} size={38} />
                <span className="text-[12px] font-black uppercase tracking-[0.1em] sm:text-[13px]">{card.label}</span>
                {card.player ? (
                  <span className="flex w-full min-w-0 items-center justify-center gap-1.5 rounded-lg bg-black/25 px-1.5 py-1">
                    <span className="size-6 shrink-0 overflow-hidden rounded-full bg-[#10101d]" style={{ boxShadow: `0 0 0 1.5px ${card.color}88` }}>
                      <PlayerPortrait
                        playerId={card.player.id}
                        photoUrl={card.player.photoUrl}
                        alt=""
                        className="h-full w-full object-cover"
                        style={{ objectPosition: 'center top' }}
                        fallback={<span className="flex h-full w-full items-center justify-center text-[12px]">⚽</span>}
                      />
                    </span>
                    <span className="min-w-0 whitespace-normal break-words text-[12px] font-bold leading-tight text-white">{card.player.shortName}</span>
                  </span>
                ) : (
                  <span
                    className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed px-1.5 py-1 text-[12px] font-bold"
                    style={{ borderColor: `${card.color}55`, color: '#A3A3B8' }}
                  >
                    <Plus size={13} strokeWidth={2.6} aria-hidden="true" />Escolher
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label={`O que significa ${card.label.toLowerCase()}`}
                title={`O que significa ${card.label.toLowerCase()}`}
                aria-expanded={infoOpen}
                onClick={() => setInfoRole(current => current === card.role ? null : card.role)}
                className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2"
                style={{ color: infoOpen ? card.color : '#6E6E86' }}
              >
                <Info size={15} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {infoRole ? (
        <div className="mt-2 rounded-lg px-3.5 py-3 text-[13px] leading-snug" style={{ background: '#0A0A14', border: `1px solid ${roleCards.find(card => card.role === infoRole)?.color ?? '#C9A84C'}55`, color: '#B8B8C8', fontFamily: 'var(--font-game), sans-serif' }}>
          <div className="flex items-start gap-3">
            <RoleArt role={infoRole} size={48} />
            <div className="min-w-0">
              <div className="mb-1 text-caption font-black tracking-wide-caps" style={{ color: roleCards.find(card => card.role === infoRole)?.color ?? 'var(--ui-brand)' }}>
                {info[infoRole].title}
              </div>
              <div>{info[infoRole].description}</div>
              <div className="mt-1.5" style={{ color: '#9999A8' }}>{info[infoRole].metric} Toque no bloco para escolher diretamente no campo.</div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
