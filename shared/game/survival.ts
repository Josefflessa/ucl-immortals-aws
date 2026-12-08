// UCL Immortals — Modo Sobrevivência (Modo Personalizado solo).
import { ALL_UNIQUE_CARDS, PLAYERS, TACTICS, type Player } from './gameData';
import { generateBotTeam, pickBotNames, rebuildTeamChemistry } from './engine/bots';
import { applyShopVariant, DRAFT_VARIANT_POOL, type VariantFlag } from './engine/draft';
import { withCampaignProgress } from './engine/difficultyCurve';
import { samePrimaryPosition } from './positions';
import { getFormation } from './formationVariants';
import { random } from './random';
import { affixById, applyAffixes, BOSS_AFFIXES, hasRelic, nextNodes, rollAffixes, type NodeKind } from './survivalRoguelike';
import type { Team } from './engine/teamModel';

export interface SurvivalConfig { enabled: boolean; lives: number; stepPct: number; bossEvery: number }
export const DEFAULT_SURVIVAL_CONFIG: SurvivalConfig = { enabled: false, lives: 1, stepPct: 5, bossEvery: 5 };

export const BOSSES = [
  { id: 'muralha', title: 'Guardião da Muralha' },
  { id: 'carrasco', title: 'Carrasco Europeu' },
  { id: 'imortal', title: 'Esquadrão Imortal' },
  { id: 'tita', title: 'Titã da Final' },
  { id: 'soberano', title: 'Soberano do Continente' },
] as const;
export const ACT_NAMES = ['Fase de Grupos', 'Mata-mata', 'Quartas de Final', 'Semifinal', 'A Final'] as const;
/** Cada Chefe fecha um ato de `bossEvery` ondas. Depois da Final os atos viram Prorrogações. */
export const survivalAct = (wave: number, bossEvery: number) => {
  const n = Math.ceil(wave / Math.max(3, bossEvery));
  return { n, name: ACT_NAMES[n - 1] ?? `Prorrogação ${n - ACT_NAMES.length}` };
};

export interface SurvivalWaveInfo {
  wave: number; isBoss: boolean; elite: boolean; bossId?: string; bossTitle?: string; affixes: string[];
  strengthPct: number; baseOverall: number; chemPct: number; uniques: number; rewardCredits: number;
  /** Prêmio menor que a derrota deixa, para o caixa não secar numa onda difícil. */
  consolationCredits: number;
}

export interface SurvivalWaveRecord { wave: number; opponent: string; boss: boolean; elite: boolean; won: boolean; gf: number; ga: number }
export interface SurvivalRun {
  wave: number; lives: number; maxLives: number; bossEvery: number; wins: number; bosses: number; elites: number; gf: number; ga: number; over: boolean;
  history: SurvivalWaveRecord[]; perks: string[]; relics: string[];
  /** Opções do passo atual do mapa. */
  nodes: NodeKind[];
  /** Força extra do próximo rival (eventos). */
  curse: number;
}

export const newSurvivalRun = (config: SurvivalConfig): SurvivalRun => {
  const maxLives = Math.max(1, config.lives);
  const bossEvery = Math.max(3, config.bossEvery);
  return { wave: 1, lives: maxLives, maxLives, bossEvery, wins: 0, bosses: 0, elites: 0, gf: 0, ga: 0, over: false, history: [], perks: [], relics: [], nodes: nextNodes(1, bossEvery, false), curse: 0 };
};

/**
 * Vitória avança a onda (Chefe devolve 1 vida). Derrota tira 1 vida e repete a onda com outro adversário; sem vidas a corrida acaba.
 * A Segunda Chance absorve a derrota e some. A força extra de eventos vale só para esta partida.
 */
export function survivalRunAfterMatch(run: SurvivalRun, info: SurvivalWaveInfo, opponent: string, won: boolean, gf: number, ga: number): SurvivalRun {
  const shield = !won && hasRelic(run.relics, 'segunda-chance');
  const lives = won ? (info.isBoss ? Math.min(run.maxLives, run.lives + 1) : run.lives) : run.lives - (shield ? 0 : 1);
  const wave = won ? run.wave + 1 : run.wave;
  return {
    ...run,
    lives,
    wave,
    nodes: won ? nextNodes(wave, run.bossEvery, false) : run.nodes,
    curse: 0,
    relics: shield ? run.relics.filter(id => id !== 'segunda-chance') : run.relics,
    wins: run.wins + (won ? 1 : 0),
    bosses: run.bosses + (won && info.isBoss ? 1 : 0),
    elites: run.elites + (won && info.elite ? 1 : 0),
    gf: run.gf + gf,
    ga: run.ga + ga,
    over: lives <= 0,
    history: [...run.history, { wave: info.wave, opponent, boss: info.isBoss, elite: info.elite, won, gf, ga }],
  };
}

/** Passo sem partida (Descanso, Mercado ou Evento): a onda avança e o mapa seguinte só traz partidas. */
export const survivalRunAfterQuiet = (run: SurvivalRun): SurvivalRun => ({ ...run, wave: run.wave + 1, nodes: nextNodes(run.wave + 1, run.bossEvery, true) });

export function survivalRunAddRelic(run: SurvivalRun, id: string): SurvivalRun {
  if (run.relics.includes(id)) return run;
  const life = id === 'coracao';
  return { ...run, relics: [...run.relics, id], maxLives: run.maxLives + (life ? 1 : 0), lives: Math.min(run.maxLives + (life ? 1 : 0), run.lives + (life ? 1 : 0)) };
}

/** Créditos de uma partida: prêmio da vitória (Cofre +25%) ou consolo, mais a Mochila. */
export const survivalMatchCredits = (info: SurvivalWaveInfo, won: boolean, relics: readonly string[]): number =>
  (won ? Math.round(info.rewardCredits * (hasRelic(relics, 'cofre') ? 1.25 : 1)) : info.consolationCredits) + (hasRelic(relics, 'mochila') ? 60 : 0);

export const survivalScore = (run: SurvivalRun): number => run.wins * 100 + run.bosses * 250 + run.elites * 50 + Math.max(0, run.gf - run.ga) * 10;

/** Mercado entre ondas: gastar caixa em uma vida extra (só abaixo do máximo) ou em novas opções de melhoria. */
export const survivalLifeCost = (wave: number): number => 300 + wave * 50;
export const survivalRerollCost = (rerollsThisWave: number): number => 80 + rerollsThisWave * 40;

export type SurvivalRewardOption =
  | { id: string; kind: 'player'; title: string; subtitle: string; player: Player }
  | { id: string; kind: 'trait'; title: string; subtitle: string; variant: VariantFlag; creditsBonus: number }
  | { id: string; kind: 'recovery'; title: string; subtitle: string; creditsBonus: number; statBoost: number };


/** Elite: rival 6% mais forte e prêmio 1,5x. `extraPct` vem de eventos e vale só para a próxima partida. */
export function survivalWaveInfo(wave: number, config: SurvivalConfig, elite = false, extraPct = 0): SurvivalWaveInfo {
  const w = Math.max(1, Math.floor(wave));
  const bossEvery = Math.max(3, config.bossEvery);
  const isBoss = w % bossEvery === 0;
  const bossTier = Math.floor(w / bossEvery);
  const boss = isBoss ? BOSSES[(bossTier - 1) % BOSSES.length] : undefined;
  const isElite = elite && !isBoss;
  const rewardCredits = Math.round(((isBoss ? 260 : 120) + Math.min(180, (w - 1) * 15)) * (isElite ? 1.5 : 1));
  return {
    wave: w,
    isBoss,
    elite: isElite,
    bossId: boss?.id,
    bossTitle: boss?.title,
    affixes: [],
    strengthPct: 96 + (w - 1) * config.stepPct + (isBoss ? 10 : 0) + (isElite ? 6 : 0) + extraPct,
    baseOverall: Math.min(93, 78 + Math.floor((w - 1) * 1.4) + (isBoss ? 3 : 0)),
    chemPct: Math.min(100, Math.round(((w - 1) / 10) * 100) + (isBoss ? 25 : 0)),
    uniques: isBoss ? Math.min(5, bossTier) : (w >= 8 ? Math.min(3, Math.floor((w - 6) / 3)) : 0),
    rewardCredits,
    consolationCredits: Math.round(rewardCredits * 0.35),
  };
}

export function generateSurvivalOpponent(
  wave: number, config: SurvivalConfig, playerIdentity: { name: string; crestId?: string }, pool: readonly Player[] = PLAYERS,
  opts: { elite?: boolean; extraPct?: number } = {},
): { team: Team; info: SurvivalWaveInfo } {
  const base = survivalWaveInfo(wave, config, opts.elite, opts.extraPct);
  const affixes = base.isBoss ? [...BOSS_AFFIXES[BOSSES.findIndex(b => b.id === base.bossId)]] : rollAffixes(wave, base.elite);
  const info = { ...base, affixes, uniques: Math.min(11, base.uniques + affixes.reduce((n, id) => n + (affixById(id)?.extraUniques ?? 0), 0)) };
  const name = pickBotNames(1, [playerIdentity], true)[0] ?? `Desafiante #${wave}`;
  let team = generateBotTeam(name, Math.min(0.97, 0.45 + (info.baseOverall - 78) * 0.045), pool, undefined, { baseOverall: info.baseOverall, chemPct: info.chemPct });

  if (info.uniques > 0) {
    const roles = getFormation(team.formationId)?.positions.map(p => p.role) ?? [];
    const next = [...team.players];
    const usedIds = new Set(next.map(p => p.id));
    const usedNames = new Set(next.map(p => p.shortName));
    const slots = Array.from({ length: Math.min(11, next.length) }, (_, i) => i).sort(() => random() - 0.5);
    let placed = 0;
    for (const slot of slots) {
      if (placed >= info.uniques) break;
      const role = roles[slot] ?? next[slot].position;
      const cands = ALL_UNIQUE_CARDS.filter(u => !usedIds.has(u.id) && !usedNames.has(u.shortName) && samePrimaryPosition(u.position, role));
      if (!cands.length) continue;
      const picked = cands[Math.floor(random() * cands.length)];
      usedNames.delete(next[slot].shortName);
      next[slot] = { ...picked, chemistryScore: 0, isOOP: false };
      usedIds.add(picked.id);
      usedNames.add(picked.shortName);
      placed++;
    }
    team = rebuildTeamChemistry({ ...team, players: next });
  }
  team = applyAffixes(team, affixes);
  // Cada onda chega com uma postura: o plano de jogo precisa mudar, não só a força.
  const styles = TACTICS.filter(t => t.id !== 'balanced');
  const playStyle = wave <= 1 ? 'balanced' : styles[Math.floor(random() * styles.length)].id;
  return { team: withCampaignProgress({ ...team, playStyle, botStartPct: info.strengthPct, botEndPct: info.strengthPct, botGrowth: 'flat' }, 0), info };
}

export function generateSurvivalRewards(
  wave: number, isBoss: boolean, ownedIds: ReadonlySet<string>, pool: readonly Player[] = PLAYERS,
): [SurvivalRewardOption, SurvivalRewardOption, SurvivalRewardOption] {
  const rarities = isBoss ? ['immortal', 'legendary'] : wave >= 7 ? ['legendary', 'immortal'] : wave >= 4 ? ['gold', 'legendary'] : ['silver', 'gold'];
  const src = isBoss && wave >= 10 ? ALL_UNIQUE_CARDS.filter(c => !ownedIds.has(c.id)) : pool.filter(c => !ownedIds.has(c.id) && rarities.includes(c.rarity));
  const list = src.length ? src : pool.filter(c => !ownedIds.has(c.id));
  const card = list[Math.floor(random() * list.length)] ?? pool[0];
  const variant = DRAFT_VARIANT_POOL[Math.floor(random() * DRAFT_VARIANT_POOL.length)];
  const traitCredits = isBoss ? 140 : 70;
  const recoveryCredits = isBoss ? 320 : 180;
  const statBoost = isBoss ? 2 : 1;

  return [
    { id: `player-${wave}-${card.id}`, kind: 'player', title: `Contratar ${card.shortName}`, subtitle: `${card.position} · OVR ${card.overall} entra direto no seu elenco.`, player: { ...card } },
    { id: `trait-${wave}-${variant}`, kind: 'trait', title: 'Turbinar um titular', subtitle: `Aplica característica especial em um titular livre + ${traitCredits} créditos.`, variant, creditsBonus: traitCredits },
    { id: `recovery-${wave}`, kind: 'recovery', title: isBoss ? 'Fôlego de Campeão' : 'Fôlego e Caixa', subtitle: `+${statBoost} em todos os atributos do XI para a corrida + ${recoveryCredits} créditos.`, creditsBonus: recoveryCredits, statBoost },
  ];
}

export function applySurvivalReward(team: Team, reward: SurvivalRewardOption): { team: Team; creditsDelta: number } {
  if (reward.kind === 'player') {
    return { team: { ...team, players: [...team.players, { ...reward.player, chemistryScore: 0, isOOP: false }] }, creditsDelta: 0 };
  }
  if (reward.kind === 'trait') {
    const next = [...team.players];
    const idx = Math.max(0, next.slice(0, 11).findIndex(p => !DRAFT_VARIANT_POOL.some(v => (p as unknown as Record<string, unknown>)[v])));
    if (next[idx]) next[idx] = { ...next[idx], ...applyShopVariant(next[idx], reward.variant) };
    return { team: rebuildTeamChemistry({ ...team, players: next }), creditsDelta: reward.creditsBonus };
  }
  const b = reward.statBoost;
  const cap = (v: number) => Math.min(99, v + b);
  const next = team.players.map((p, i) => (i < 11 ? { ...p, pace: cap(p.pace), shooting: cap(p.shooting), passing: cap(p.passing), dribbling: cap(p.dribbling), defending: cap(p.defending), physical: cap(p.physical), overall: cap(p.overall) } : p));
  return { team: rebuildTeamChemistry({ ...team, players: next }), creditsDelta: reward.creditsBonus };
}
