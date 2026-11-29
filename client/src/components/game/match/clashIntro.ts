// Dados e escolha de skin da abertura da partida (Confronto). Tudo aqui é apresentação: os números vêm do que já está decidido
// (times, escalação, fase) e nunca mexem no resultado nem na aleatoriedade da partida.
import { COACHES, FORMATIONS } from '@shared/game/gameData';
import { getTeamEffectiveStats, type Team } from '@shared/game/gameEngine';
import type { ClashData, ClashSide } from '../../motion/MatchClash';
import { isClashSkinKey } from '@shared/game/clashSkins';
import { CLASH_SKINS, DEFAULT_CLASH_SKIN, clashSkinArtUrls, type ClashSkin } from '../../motion/clashSkins';
import { getFormation } from '@shared/game/formationVariants';

const KNOCKOUT_NAMES: Record<string, string> = {
  playoffs: 'PLAYOFF',
  round16: 'OITAVAS DE FINAL',
  quarters: 'QUARTAS DE FINAL',
  semis: 'SEMIFINAL',
  final: 'FINAL',
};

/** O título da abertura: "FASE DE LIGA · RODADA 3", "QUARTAS DE FINAL · VOLTA", "FINAL". */
export function clashStageLabel(input: { knockoutRound?: string | null; leg?: number | null; leagueRound?: number | null }): string {
  if (input.knockoutRound) {
    const name = KNOCKOUT_NAMES[input.knockoutRound] ?? input.knockoutRound.toUpperCase();
    return input.leg === 1 ? `${name} · IDA` : input.leg === 2 ? `${name} · VOLTA` : name;
  }
  if (input.leagueRound && input.leagueRound > 0) return `FASE DE LIGA · RODADA ${input.leagueRound}`;
  return 'PARTIDA';
}

/** O geral do time: média do overall efetivo dos 11 titulares, a mesma conta de `MatchFieldView` e da tela "Meu time". */
export function clashTeamOverall(team: Team): number {
  const starters = team.players.slice(0, 11);
  if (starters.length === 0) return 0;
  const effective = getTeamEffectiveStats(team);
  return Math.round(starters.reduce((sum, player) => sum + (effective[player.id]?.overall ?? player.overall), 0) / starters.length);
}

export function clashSide(team: Team): ClashSide {
  return {
    crestId: team.crestId,
    name: team.name,
    overall: clashTeamOverall(team),
    formation: getFormation(team.formationId)?.name ?? '—',
    coach: COACHES.find(coach => coach.id === team.coachId)?.name ?? '—',
  };
}

/** `left` é o lado de quem assiste (o jogador); `right` é o adversário. */
export function buildClashData(left: Team, right: Team, stage: string): ClashData {
  return { stage, home: clashSide(left), away: clashSide(right) };
}

/**
 * A skin de um lado: a que a conta dona do time equipou (Inventário, aba Cosméticos), ou a padrão quando não tem nenhuma, quando a chave
 * não existe mais ou quando o time é de um bot. Cada lado usa a skin de quem joga nele. O único desvio é um teste manual, só em
 * desenvolvimento: `localStorage['ucl.clashSkin']` (a minha) e `localStorage['ucl.clashSkinOpp']` (a do adversário) vencem a conta.
 */
export function clashSkinFor(side: 'mine' | 'theirs', equippedKey?: string | null): ClashSkin {
  if (import.meta.env.DEV && typeof localStorage !== 'undefined') {
    try {
      const key = localStorage.getItem(side === 'mine' ? 'ucl.clashSkin' : 'ucl.clashSkinOpp');
      if (key && CLASH_SKINS[key]) return CLASH_SKINS[key];
    } catch { /* sem armazenamento: vale a padrão */ }
  }
  return (isClashSkinKey(equippedKey) ? CLASH_SKINS[equippedKey] : undefined) ?? CLASH_SKINS[DEFAULT_CLASH_SKIN];
}

/**
 * A chave da skin que vale para um time na abertura: a congelada no time (online, vem da conta de quem joga) ou, no time do jogador local,
 * a que a conta dele equipou agora. Time de bot, de quem assiste ou sem skin: nenhuma (vale a padrão).
 */
export function clashSkinKeyOfTeam(team: Pick<Team, 'id' | 'clashSkinKey'>, playerTeamId: string | undefined, accountKey: string | null | undefined): string | undefined {
  return team.clashSkinKey ?? (playerTeamId !== undefined && team.id === playerTeamId ? accountKey ?? undefined : undefined);
}

/** Pede ao navegador as imagens de uma skin antes da abertura, para nada aparecer carregando na frente do jogador. */
export const clashArtUrls = clashSkinArtUrls;
