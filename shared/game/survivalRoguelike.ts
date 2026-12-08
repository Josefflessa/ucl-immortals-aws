// UCL Immortals — Modo Sobrevivência: relíquias, afixos dos rivais, nós do mapa e eventos. Tudo vira ajuste de atributos
// antes da partida (o motor não muda). Regras e números: docs/design/features/modo-sobrevivencia.md.
import { random } from './random';
import type { Team } from './engine/teamModel';

export type StatKey = 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical';
export type StatBoost = Partial<Record<StatKey, number>>;
const ALL_STATS: StatBoost = { pace: 1, shooting: 1, passing: 1, dribbling: 1, defending: 1, physical: 1 };
const STAT_KEYS = Object.keys(ALL_STATS) as StatKey[];

/** Soma o ajuste em cada atributo do XI (teto 99). O geral sobe a média do ajuste, como no Fôlego de Campeão. */
export function boostXI(team: Team, boost: StatBoost): Team {
  if (!STAT_KEYS.some(k => boost[k])) return team;
  const gain = Math.round(STAT_KEYS.reduce((sum, k) => sum + (boost[k] ?? 0), 0) / STAT_KEYS.length);
  const players = team.players.map((p, i) => {
    if (i >= 11) return p;
    const next = { ...p, overall: Math.min(99, p.overall + gain) };
    for (const k of STAT_KEYS) if (boost[k]) next[k] = Math.min(99, p[k] + boost[k]!);
    return next;
  });
  return { ...team, players };
}
export const boostAll = (n: number): StatBoost => Object.fromEntries(STAT_KEYS.map(k => [k, n])) as StatBoost;

// ── Relíquias ────────────────────────────────────────────────────────────────
export type RelicRarity = 'common' | 'rare' | 'epic' | 'legendary';
type RelicEffect = 'reroll' | 'credits' | 'life' | 'stipend' | 'shield';
export interface Relic { id: string; name: string; rarity: RelicRarity; text: string; boost?: StatBoost; effect?: RelicEffect }

export const RELIC_RARITY_LABEL: Record<RelicRarity, string> = { common: 'Comum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária' };
const RELIC_PRICE: Record<RelicRarity, number> = { common: 150, rare: 300, epic: 500, legendary: 800 };

export const RELICS: readonly Relic[] = [
  { id: 'chuteiras', name: 'Chuteiras de Ouro', rarity: 'common', text: '+2 em Finalização no XI.', boost: { shooting: 2 } },
  { id: 'luvas', name: 'Luvas de Aço', rarity: 'common', text: '+2 em Defesa no XI.', boost: { defending: 2 } },
  { id: 'folego', name: 'Fôlego Extra', rarity: 'common', text: '+2 em Ritmo e Físico no XI.', boost: { pace: 2, physical: 2 } },
  { id: 'passe', name: 'Passe Preciso', rarity: 'common', text: '+2 em Passe e Drible no XI.', boost: { passing: 2, dribbling: 2 } },
  { id: 'caderno', name: 'Caderno do Técnico', rarity: 'rare', text: 'O primeiro novo sorteio de melhorias de cada onda é grátis.', effect: 'reroll' },
  { id: 'cofre', name: 'Cofre do Clube', rarity: 'rare', text: '+25% de créditos nas vitórias.', effect: 'credits' },
  { id: 'coracao', name: 'Coração Reserva', rarity: 'rare', text: '+1 vida máxima e recupera 1 vida agora.', effect: 'life' },
  { id: 'mochila', name: 'Mochila de Moedas', rarity: 'rare', text: '+60 créditos ao fim de cada partida, vença ou perca.', effect: 'stipend' },
  { id: 'muralha', name: 'Muro de Escudos', rarity: 'epic', text: '+4 em Defesa e +2 em Físico no XI.', boost: { defending: 4, physical: 2 } },
  { id: 'fome', name: 'Fome de Gol', rarity: 'epic', text: '+4 em Finalização e +2 em Ritmo no XI.', boost: { shooting: 4, pace: 2 } },
  { id: 'segunda-chance', name: 'Segunda Chance', rarity: 'epic', text: 'Absorve a próxima derrota e some.', effect: 'shield' },
  { id: 'aura', name: 'Aura Imortal', rarity: 'legendary', text: '+3 em todos os atributos do XI.', boost: boostAll(3) },
];

const relicById = (id: string) => RELICS.find(r => r.id === id);
export const relicPrice = (relic: Relic) => RELIC_PRICE[relic.rarity];
export const hasRelic = (owned: readonly string[], id: string) => owned.includes(id);

export function applyRelics(team: Team, owned: readonly string[]): Team {
  const total: StatBoost = {};
  for (const id of owned) for (const [k, v] of Object.entries(relicById(id)?.boost ?? {})) total[k as StatKey] = (total[k as StatKey] ?? 0) + v;
  return boostXI(team, total);
}

/** Sorteia até n relíquias ainda não possuídas, das raridades pedidas. */
export function pickRelics(owned: readonly string[], rarities: readonly RelicRarity[], n: number, rng: () => number = random): Relic[] {
  const pool = RELICS.filter(r => rarities.includes(r.rarity) && !owned.includes(r.id));
  const picked: Relic[] = [];
  while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picked;
}
export const ELITE_RELIC_RARITIES: readonly RelicRarity[] = ['common', 'rare', 'epic'];
export const BOSS_RELIC_RARITIES: readonly RelicRarity[] = ['rare', 'epic', 'legendary'];

/** Vitrine do Mercado: uma relíquia de cada nível de preço, a lendária só a partir da onda 8. */
export function marketStock(owned: readonly string[], wave: number, rng: () => number = random): Relic[] {
  const tiers: RelicRarity[][] = [['common'], ['rare'], wave >= 8 ? ['epic', 'legendary'] : ['epic']];
  return tiers.flatMap(t => pickRelics(owned, t, 1, rng));
}

// ── Afixos dos rivais ────────────────────────────────────────────────────────
export interface Affix { id: string; name: string; text: string; boost?: StatBoost; extraUniques?: number }
export const AFFIXES: readonly Affix[] = [
  { id: 'blindado', name: 'Blindado', text: '+5 em Defesa', boost: { defending: 5 } },
  { id: 'veloz', name: 'Veloz', text: '+5 em Ritmo', boost: { pace: 5 } },
  { id: 'artilheiro', name: 'Artilheiro', text: '+5 em Finalização', boost: { shooting: 5 } },
  { id: 'criativo', name: 'Criativo', text: '+4 em Passe e Drible', boost: { passing: 4, dribbling: 4 } },
  { id: 'brutal', name: 'Brutal', text: '+5 em Físico', boost: { physical: 5 } },
  { id: 'estrelas', name: 'Cheio de Estrelas', text: '+1 carta Única no XI', extraUniques: 1 },
];
export const affixById = (id: string) => AFFIXES.find(a => a.id === id);

export function applyAffixes(team: Team, ids: readonly string[]): Team {
  const total: StatBoost = {};
  for (const id of ids) for (const [k, v] of Object.entries(affixById(id)?.boost ?? {})) total[k as StatKey] = (total[k as StatKey] ?? 0) + v;
  return boostXI(team, total);
}

/** Afixos de um confronto comum: nenhum nas duas primeiras ondas, 1 até a onda 6, depois 2. Elites sempre levam 2. */
export function rollAffixes(wave: number, elite: boolean, rng: () => number = random): string[] {
  const n = elite ? 2 : wave < 3 ? 0 : wave < 7 ? 1 : 2;
  const pool = AFFIXES.map(a => a.id);
  return Array.from({ length: n }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
}

/** Afixos fixos de cada Chefe (na ordem de BOSSES em survival.ts). */
export const BOSS_AFFIXES: readonly (readonly string[])[] = [
  ['blindado', 'brutal'], ['artilheiro', 'veloz'], ['estrelas', 'criativo'], ['brutal', 'blindado', 'artilheiro'], ['artilheiro', 'criativo', 'veloz', 'blindado'],
];

// ── Mapa ─────────────────────────────────────────────────────────────────────
export type NodeKind = 'fight' | 'elite' | 'boss' | 'rest' | 'market' | 'event';
export const isCombat = (kind: NodeKind) => kind === 'fight' || kind === 'elite' || kind === 'boss';
export const NODE_LABEL: Record<NodeKind, { title: string; hint: string }> = {
  fight: { title: 'Confronto', hint: 'Um rival da onda. Vitória rende 1 melhoria à escolha.' },
  elite: { title: 'Elite', hint: 'Rival mais forte, com 2 afixos. Vitória rende créditos extras e 1 relíquia.' },
  boss: { title: 'Chefe', hint: 'O Chefe do ato. Vitória rende 1 relíquia rara ou melhor e devolve 1 vida.' },
  rest: { title: 'Descanso', hint: 'Sem partida. Recupere 1 vida ou treine o elenco.' },
  market: { title: 'Mercado', hint: 'Sem partida. Compre relíquias com os créditos.' },
  event: { title: 'Evento', hint: 'Sem partida. Uma escolha com risco e recompensa.' },
};

/** Opções do passo seguinte. Chefe é passo único. Depois de um passo sem partida vêm só partidas, e a onda 1 é sempre um Confronto. */
export function nextNodes(wave: number, bossEvery: number, afterQuiet: boolean, rng: () => number = random): NodeKind[] {
  if (wave % bossEvery === 0) return ['boss'];
  if (wave === 1) return ['fight'];
  if (afterQuiet) return rng() < 0.5 ? ['fight', 'elite'] : ['fight', 'fight'];
  const quiet: NodeKind[] = ['rest', 'market', 'event'];
  const other: NodeKind = rng() < 0.4 ? 'elite' : quiet.splice(Math.floor(rng() * quiet.length), 1)[0];
  const third: NodeKind | null = rng() < 0.5 ? quiet[Math.floor(rng() * quiet.length)] : null;
  return third && third !== other ? ['fight', other, third] : ['fight', other];
}

// ── Descanso e eventos ───────────────────────────────────────────────────────
export const REST_TRAIN_BOOST = boostAll(1);

export interface EventOption { label: string; hint: string; credits?: number; lives?: number; boost?: StatBoost; rivalPct?: number; relic?: RelicRarity; gamble?: number }
export interface SurvivalEvent { id: string; title: string; text: string; options: [EventOption, EventOption] }
export const SURVIVAL_EVENTS: readonly SurvivalEvent[] = [
  { id: 'olheiro', title: 'Olheiro à porta', text: 'Um olheiro oferece uma relíquia de bastidor, mas quer receber adiantado.', options: [
    { label: 'Pagar 200', hint: 'Ganha 1 relíquia rara.', credits: -200, relic: 'rare' },
    { label: 'Dispensar', hint: 'Nada acontece.' },
  ] },
  { id: 'torcida', title: 'Torcida em festa', text: 'A arquibancada empurra o time, mas o próximo rival também sente o clima.', options: [
    { label: 'Abraçar a festa', hint: '+1 em todos os atributos do XI e o próximo rival fica 3% mais forte.', boost: boostAll(1), rivalPct: 3 },
    { label: 'Manter a calma', hint: '+80 créditos.', credits: 80 },
  ] },
  { id: 'aposta', title: 'Aposta de vestiário', text: 'O elenco propõe uma aposta valendo 300 créditos. Cara ou coroa, no sentido literal.', options: [
    { label: 'Apostar', hint: '50% de ganhar 300 e 50% de perder 300 (não passa de zero).', gamble: 300 },
    { label: 'Recusar', hint: 'Nada acontece.' },
  ] },
  { id: 'treino', title: 'Treino pesado', text: 'O preparador quer puxar a carga, e o médico pede para poupar o elenco.', options: [
    { label: 'Puxar a carga', hint: '+2 em Ritmo e Físico no XI e o próximo rival fica 3% mais forte.', boost: { pace: 2, physical: 2 }, rivalPct: 3 },
    { label: 'Poupar o elenco', hint: 'Recupera 1 vida.', lives: 1 },
  ] },
];

export interface EventOutcome { credits: number; lives: number; boost?: StatBoost; rivalPct: number; relic?: RelicRarity; won?: boolean }
export function resolveEventOption(option: EventOption, rng: () => number = random): EventOutcome {
  const won = option.gamble ? rng() < 0.5 : undefined;
  return {
    credits: (option.credits ?? 0) + (option.gamble ? (won ? option.gamble : -option.gamble) : 0),
    lives: option.lives ?? 0,
    boost: option.boost,
    rivalPct: option.rivalPct ?? 0,
    relic: option.relic,
    won,
  };
}
