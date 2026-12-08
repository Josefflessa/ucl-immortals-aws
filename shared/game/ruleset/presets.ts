// Modelos prontos do Modo Personalizado: pontos de partida para a pessoa mexer ou jogar como estão.
import { createCompetitionFormat } from '../competition';
import { ALL_PROJECT_IDS, cloneRuleSet, createStandardRules, type RuleSet } from './types';
import { reshapeFormat } from './formatEdit';

/** Grupos da lista de modelos prontos. */
export const PRESET_GROUPS = [
  { id: 'formatos', label: 'Formatos', hint: 'Outro jeito de jogar a competição.' },
  { id: 'desafios', label: 'Desafios', hint: 'Regras mais duras ou mais malucas.' },
  { id: 'elenco', label: 'Elenco', hint: 'Outro jeito de montar o time.' },
] as const;
export type PresetGroup = (typeof PRESET_GROUPS)[number]['id'];

export interface RulePreset { id: string; group: PresetGroup; name: string; description: string; rules: RuleSet }

const make = (id: string, group: PresetGroup, name: string, description: string, tweak: (rules: RuleSet) => void): RulePreset => {
  const rules = createStandardRules();
  tweak(rules);
  rules.format = reshapeFormat(rules.format);
  return { id, group, name, description, rules };
};

/** Poucos modelos, cada um com uma identidade clara e já calibrado para jogar na hora. */
export const RULE_PRESETS: RulePreset[] = [
  make('classico', 'formatos', 'Clássico', 'As regras do jogo oficial, para ajustar do seu jeito.', () => undefined),
  make('copa', 'formatos', 'Copa', 'Grupos e depois mata-mata, no estilo Copa do Mundo. Cada rodada de grupos traz uma oferta de cartas.', r => {
    r.format = createCompetitionFormat('groups_knockout');
    r.format.rewards.reinforcement = 'round_and_stage';
  }),
  make('relampago', 'formatos', 'Relâmpago', 'Mata-mata de 8 times em jogo único, com vetos de sobra. Rápido e sem segunda chance.', r => {
    r.format = createCompetitionFormat('knockout');
    r.format.teamCount = 8;
    r.build.vetoes = 6;
  }),
  make('hardcore', 'desafios', 'Hardcore', 'Poucas opções, nenhum veto, lesões e cartões frequentes e bots imortais.', r => {
    r.build.draftOptions = 3;
    r.build.vetoes = 0;
    r.match.injuries = 'high';
    r.match.cards = 'high';
    r.bots.difficulty = 'immortal';
  }),
  make('so-lendas', 'elenco', 'Só Lendas', 'Só cartas lendárias e imortais, com mais características e bots lendários.', r => {
    r.pool.rarities = ['legendary', 'immortal'];
    r.build.variantChancePct = 40;
    r.bots.difficulty = 'legendary';
  }),
  make('pais-sorteado', 'elenco', 'País Sorteado', 'A cada escolha do draft sai um país e só aparecem jogadores dele. Monte um time do mundo todo.', r => {
    r.build.draftStyle = 'nation';
    r.build.vetoes = 6;
  }),
  make('clube-sorteado', 'elenco', 'Clube Sorteado', 'A cada escolha do draft sai um clube e só aparecem jogadores dele. Monte um time de camisas diferentes.', r => {
    r.build.draftStyle = 'club';
    r.build.vetoes = 6;
  }),
  make('azarao', 'desafios', 'Azarão', 'O draft só oferece as cartas de menor nota e os bots são fracos. Vença com um elenco modesto.', r => {
    r.build.draftStyle = 'modest';
    r.bots.difficulty = 'silver';
  }),
  make('maratona', 'formatos', 'Maratona', 'Pontos corridos de 20 times, ida e volta. Quem aguenta a temporada inteira leva o título.', r => {
    r.format = createCompetitionFormat('league');
    r.format.teamCount = 20;
    r.format.leagueLegs = 2;
  }),
  make('penaltis', 'desafios', 'Pênaltis', 'Sem prorrogação: mata-mata empatado vai direto para os pênaltis. Cada confronto pode virar uma decisão na marca da cal.', r => {
    r.match.extraTime = false;
  }),
  make('caos', 'desafios', 'Caos', 'Características por todo lado, lesões e cartões nas alturas e bots que também ganham características.', r => {
    r.build.variantChancePct = 60;
    r.bots.traitChancePct = 50;
    r.match.injuries = 'extreme';
    r.match.cards = 'high';
  }),
  make('do-zero', 'desafios', 'Do Zero', 'Sem palpites, com os projetos do clube travados no nível 1 e só 1 veto. Cada escolha pesa.', r => {
    r.economy.bets = false;
    r.build.vetoes = 1;
    r.club.start = Object.fromEntries(ALL_PROJECT_IDS.map(id => [id, 1]));
    r.club.max = Object.fromEntries(ALL_PROJECT_IDS.map(id => [id, 1]));
  }),
  make('sorte-grande', 'elenco', 'Sorte Grande', 'O elenco inteiro sai sorteado e você segue direto para a revisão, sem draft.', r => {
    r.build.method = 'random';
  }),
  make('leilao', 'elenco', 'Leilão', 'Dispute cada carta em lances ao vivo com orçamento próprio. Para salas online com 2 ou mais jogadores.', r => {
    r.build.method = 'auction';
  }),
  make('sobrevivencia', 'desafios', 'Sobrevivência', 'Corrida infinita: ondas cada vez mais fortes, Chefes a cada 5 vitórias e 1 melhoria à escolha após cada triunfo.', r => {
    r.format = createCompetitionFormat('knockout');
    r.format.teamCount = 8;
    r.bots.difficulty = 'silver';
    r.survival = { enabled: true, lives: 1, stepPct: 5, bossEvery: 5 };
  }),
];

export const presetRules = (id: string): RuleSet => cloneRuleSet((RULE_PRESETS.find(p => p.id === id) ?? RULE_PRESETS[0]).rules);

const canonical = (value: unknown): string => JSON.stringify(value, (_key, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)))
  : v));

/** Nome do modelo pronto que tem exatamente estas regras, ou null quando a pessoa mexeu em algo (o histórico usa para rotular). */
export const presetNameFor = (rules: RuleSet): string | null => {
  const mine = canonical({ ...rules, pool: { ...rules.pool, albumIds: undefined } });
  return RULE_PRESETS.find(p => canonical({ ...p.rules, pool: { ...p.rules.pool, albumIds: undefined } }) === mine)?.name ?? null;
};
