// Editor de regras do Modo Personalizado: oito mesas, uma por vez, e o resumo vivo ao lado (no PC) ou embaixo (no celular).
// Cada controle só oferece valores que o jogo aceita. Quem manda é a validação compartilhada (a mesma do servidor).
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { getFlagUrl } from '../game/PlayerCard';
import { PLAYABLE_CRESTS, canonicalClubName, crestIdForClub } from '@shared/game/crests';
import { COACHES, FORMATIONS, PLAYERS, TACTICS, getRarityColor } from '@shared/game/gameData';
import { CLUB_PROJECT_DEFINITIONS } from '@shared/game/clubProjects';
import { VARIANT_CATALOG, variantDescription } from '@shared/game/shop';
import { createCompetitionFormat, reinforcementWindowLimit, MAX_POINTS_PER_RULE, MIN_REINFORCEMENT_OPTIONS, MAX_REINFORCEMENT_OPTIONS, type CompetitionFormat, type CompetitionFormatId, type ReinforcementMode } from '@shared/game/competition';
import {
  SHOP_ITEM_IDS, ALL_CLUBS, ALL_COACH_IDS, ALL_TACTIC_IDS, MIN_TACTICS, ALL_NATIONS, ALL_PROJECT_IDS, ALL_TRAIT_IDS, BOT_DIFFICULTIES, GROUP_LAYOUTS, MIN_COACHES, MIN_FORMATIONS, NUMERIC_RULES, REGULAR_RARITIES, STANDARD_RULES,
  createStandardRules, crestChoicesFor, poolCrestIds, ALL_CREST_IDS, MIN_CRESTS, botTraitsAllowed, drawSubset, squadSizeFor, describeRuleSet, describeRuleSections, diffFromStandard, poolViability, reinforcementModes, reshapeFormat, switchFormatKind, teamCountOptions, validateRuleSet,
  type BotDifficulty, type BotGrowth, type IntensityLevel, type RegularRarity, type RuleSet,
} from '@shared/game/ruleset';
import { Input, ObjIcon, Tab, TabList, Tabs } from '../../design-system';
import { cn } from '../../lib/utils';
import FormatTiles from '../game/format/FormatTiles';
import DifficultyEmblem from '../game/DifficultyEmblem';
import MiniPitch from '../game/draft/MiniPitch';
import TacticIcon from '../game/TacticIcon';
import ListDrawOverlay, { type ListDrawRequest } from './ListDrawOverlay';
import { prefersReducedMotion } from '../motion/useTimeline';
import type { DrawItem } from '../motion/ListDraw';
import TraitIcon from '../game/TraitIcon';
import Crest from '../game/Crest';
import { OptionArt } from './PresetArt';
import { IssueNotices, RuleSectionList } from './RulesSummary';
import { DrawControl, FilterPicker, selectedFirst, type PanelIssue, LevelPicker, LevelScale, MiniButton, OptionCards, OptionChips, RuleGroupHeading, RulePanel, StepperField, SwitchRow, ToggleCard, foldText } from './RuleControls';

type SectionId = 'format' | 'economy' | 'match' | 'traits' | 'club' | 'pool' | 'build' | 'bots';

const bounds = (key: keyof typeof NUMERIC_RULES) => ({ min: NUMERIC_RULES[key].min, max: NUMERIC_RULES[key].max, step: NUMERIC_RULES[key].step });

const RARITY_LABELS: Record<RegularRarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal' };
const RARITY_COUNTS = Object.fromEntries(REGULAR_RARITIES.map(rarity => [rarity, PLAYERS.filter(player => player.rarity === rarity).length])) as Record<RegularRarity, number>;
const NATION_COUNTS = new Map<string, number>();
for (const player of PLAYERS) NATION_COUNTS.set(player.nation, (NATION_COUNTS.get(player.nation) ?? 0) + 1);
/** Países com mais jogadores primeiro. */
const NATIONS_BY_SIZE = [...ALL_NATIONS].sort((a, b) => (NATION_COUNTS.get(b) ?? 0) - (NATION_COUNTS.get(a) ?? 0) || a.localeCompare(b, 'pt-BR'));
const CLUB_COUNTS = new Map<string, number>();
for (const player of PLAYERS) { const club = canonicalClubName(player.club); CLUB_COUNTS.set(club, (CLUB_COUNTS.get(club) ?? 0) + 1); }
/** Clubes com mais jogadores primeiro. */
const CLUBS_BY_SIZE = [...ALL_CLUBS].sort((a, b) => (CLUB_COUNTS.get(b) ?? 0) - (CLUB_COUNTS.get(a) ?? 0) || a.localeCompare(b, 'pt-BR'));
const GROWTH_OPTIONS: { value: BotGrowth; label: string; detail: string }[] = [
  { value: 'flat', label: 'Constante', detail: 'Sempre na força do início' },
  { value: 'late', label: 'Tardia', detail: 'Só aperta no mata-mata' },
  { value: 'standard', label: 'Padrão', detail: 'A curva do jogo' },
  { value: 'early', label: 'Rápida', detail: 'Forte desde as primeiras rodadas' },
];
const DIFFICULTY_LABELS: Record<BotDifficulty, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendário', immortal: 'Imortal' };

const INTENSITY_STEPS = (kind: 'lesão' | 'cartão'): { value: IntensityLevel; label: string; description: string }[] => {
  const f = kind === 'lesão';
  const what = f ? 'lesão' : 'cartão', plural = f ? 'lesões' : 'cartões', of = f ? 'das' : 'dos';
  return [
  { value: 'off', label: 'Sem', description: `Nenhum${f ? 'a' : ''} ${what} acontece.` },
  { value: 'low', label: 'Raras', description: `Metade ${of} ${plural} do jogo normal.` },
  { value: 'normal', label: 'Normais', description: 'Padrão: a frequência normal do jogo.' },
  { value: 'high', label: 'Altas', description: `O dobro ${of} ${plural} do jogo normal.` },
  { value: 'extreme', label: 'Máximas', description: `Três vezes mais ${plural} do que no jogo normal.` },
  ];
};

function recruitmentMode(mode: ReinforcementMode, format: CompetitionFormat): { title: string; description: string } {
  switch (mode) {
    case 'off': return { title: 'Sem recrutamento', description: 'Nenhuma oferta de cartas novas durante a competição.' };
    case 'round': return { title: format.id === 'groups_knockout' ? 'A cada rodada de grupos' : 'A cada rodada da liga', description: 'Depois de cada rodada você recebe uma oferta de cartas para contratar.' };
    case 'stage': return { title: 'A cada fase do mata-mata', description: format.id === 'knockout' ? 'Depois de cada fase que você vence, você recebe uma oferta de cartas.' : 'Depois de cada fase que você vence no mata-mata (playoff, oitavas, quartas e semifinal), você recebe uma oferta.' };
    case 'round_and_stage': return { title: 'Rodadas e fases', description: 'As duas coisas: uma oferta a cada rodada e outra a cada fase que você vence no mata-mata.' };
  }
}

const allProjects = (level: number) => Object.fromEntries(ALL_PROJECT_IDS.map(id => [id, level]));
const projectName = (title: string) => title.replace(/^(CENTRO|DEPARTAMENTO|NÚCLEO) DE /, '').toLowerCase().replace(/^./, c => c.toUpperCase());

/** Três medalhões de características lado a lado, o do meio na frente. */
function TraitTrio({ size }: { size: number }) {
  const medal = Math.round(size * 0.72);
  return (
    <span aria-hidden="true" className="relative inline-flex items-center justify-center" style={{ width: size + 14, height: size }}>
      <TraitIcon trait="idolo" size={medal} className="absolute left-0 -rotate-6 opacity-90" style={{ top: size * 0.16 }} />
      <TraitIcon trait="noe" size={medal} className="absolute right-0 rotate-6 opacity-90" style={{ top: size * 0.16 }} />
      <TraitIcon trait="coringa" size={Math.round(size * 0.86)} className="absolute z-10" style={{ left: (size + 14 - size * 0.86) / 2, top: size * 0.07 }} />
    </span>
  );
}

function SectionArt({ id, size = 28 }: { id: SectionId; size?: number }): ReactNode {
  switch (id) {
    case 'format': return <ObjIcon name="trofeu" size={size} />;
    case 'economy': return <ObjIcon name="carteira" size={size} />;
    case 'match': return <ObjIcon name="apito" size={size} />;
    case 'traits': return <TraitTrio size={size} />;
    case 'club': return <ObjIcon name="clube" size={size} />;
    case 'pool': return <ObjIcon name="jogadores" size={size} />;
    case 'build': return <ObjIcon name="cartas" size={size} />;
    case 'bots': return <ObjIcon name="bots" size={size} />;
  }
}

const SECTION_LABELS: Record<SectionId, string> = { format: 'Formato', economy: 'Economia', match: 'Partida', traits: 'Características', club: 'Clube', pool: 'Jogadores', build: 'Montagem', bots: 'Bots' };
const SECTION_GROUPS: { label: string; sections: SectionId[] }[] = [
  { label: 'Competição', sections: ['format', 'match', 'bots'] },
  { label: 'Elenco', sections: ['build', 'pool', 'traits'] },
  { label: 'Clube e economia', sections: ['club', 'economy'] },
];
const SECTION_ORDER: SectionId[] = SECTION_GROUPS.flatMap(group => group.sections);

const RULE_INDEX: ReadonlyArray<{ label: string; section: SectionId; keywords: string }> = [
  { label: 'Formato, times e mata-mata', section: 'format', keywords: 'liga copa grupos playoff turnos final ida volta' },
  { label: 'Pontos da tabela e desempate', section: 'format', keywords: 'vitoria empate derrota saldo gols' },
  { label: 'Lesões, cartões e suspensões', section: 'match', keywords: 'amarelo vermelho falta medico' },
  { label: 'Prorrogação e pênaltis', section: 'match', keywords: 'penalti mata-mata' },
  { label: 'Química do time', section: 'match', keywords: 'entrosamento quimica' },
  { label: 'Evolução dos jogadores', section: 'match', keywords: 'evoluir xp especializacao crescimento' },
  { label: 'Dificuldade e evolução dos bots', section: 'bots', keywords: 'adversarios bronze prata ouro lendario imortal' },
  { label: 'Como montar (Draft, Leilão, Álbum)', section: 'build', keywords: 'leilao hibrido sorteado vetos tempo orcamento lote' },
  { label: 'Banco e reservas', section: 'build', keywords: 'elenco limite reservas' },
  { label: 'Formações, táticas e técnicos', section: 'build', keywords: 'esquema prime filosofia escudo' },
  { label: 'Bônus do Álbum', section: 'build', keywords: 'estrelas nivel pagina justo nivelado' },
  { label: 'Origem, raridades, países e clubes', section: 'pool', keywords: 'jogadores catalogo album nota minima maxima overall' },
  { label: 'Características especiais', section: 'traits', keywords: 'variantes chance' },
  { label: 'Projetos do clube e missões', section: 'club', keywords: 'estadio medico recrutamento mural' },
  { label: 'Créditos iniciais e palpites', section: 'economy', keywords: 'apostas teto vitoria gol' },
  { label: 'Loja da competição e preços', section: 'economy', keywords: 'pacotes unica caca-talentos turbinar venda reservas' },
  { label: 'Mercado e trocas online', section: 'economy', keywords: 'anuncios transferir negociacao humanos' },
  { label: 'Recrutamento entre rodadas', section: 'economy', keywords: 'ofertas reforcos' },
];

export default function CustomRulesEditor({ rules, onChange }: { rules: RuleSet; onChange: (rules: RuleSet) => void }) {
  const [active, setActive] = useState<SectionId>('format');
  const [traitQuery, setTraitQuery] = useState('');
  const [ruleQuery, setRuleQuery] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [draw, setDraw] = useState<ListDrawRequest | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /** Ao trocar de mesa, a página volta para o começo dela (a barra de abas fica fixa em cima). */
  const openSection = (id: SectionId) => {
    setActive(id);
    requestAnimationFrame(() => {
      const top = panelRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) panelRef.current?.scrollIntoView({ block: 'start' });
    });
  };
  const validation = useMemo(() => validateRuleSet(rules), [rules]);
  const summary = useMemo(() => (validation.errors.length === 0 ? describeRuleSet(rules) : null), [rules, validation]);
  const sections = useMemo(() => (validation.errors.length === 0 ? describeRuleSections(rules) : null), [rules, validation]);
  const viability = useMemo(() => poolViability(rules), [rules]);
  const squad = squadSizeFor(rules);
  const diff = useMemo(() => new Set<string>(diffFromStandard(rules)), [rules]);
  const f = rules.format;
  const withoutRewards = (format: CompetitionFormat) => JSON.stringify({ ...format, rewards: null });
  const rewardsChanged = JSON.stringify(f.rewards) !== JSON.stringify(createCompetitionFormat(f.id).rewards);
  const changed: Record<SectionId, boolean> = {
    format: withoutRewards(f) !== withoutRewards(STANDARD_RULES.format) || JSON.stringify(rules.tablePoints ?? STANDARD_RULES.tablePoints) !== JSON.stringify(STANDARD_RULES.tablePoints) || (rules.tableTieBreak ?? 'goalDifference') !== 'goalDifference',
    economy: diff.has('economy') || rewardsChanged,
    match: diff.has('match'),
    traits: diff.has('traits') || rules.build.variantChancePct !== STANDARD_RULES.build.variantChancePct,
    club: diff.has('club'),
    pool: diff.has('pool'),
    build: JSON.stringify({ ...rules.build, overallCap: 0, variantChancePct: STANDARD_RULES.build.variantChancePct }) !== JSON.stringify(STANDARD_RULES.build),
    bots: diff.has('bots') || rules.bots.difficulty !== STANDARD_RULES.bots.difficulty,
  };
  /** Em qual mesa se corrige cada problema (pelo começo do caminho da regra). */
  const sectionOf = (path: string): SectionId => {
    if (path === 'build.variantChancePct') return 'traits';
    const head = path.split('.')[0];
    return (SECTION_ORDER as string[]).includes(head) ? head as SectionId : 'bots';
  };
  const issuesBySection = new Map<SectionId, PanelIssue[]>();
  for (const [kind, list] of [['error', validation.errors], ['warning', validation.warnings]] as const) {
    for (const issue of list) issuesBySection.set(sectionOf(issue.path), [...(issuesBySection.get(sectionOf(issue.path)) ?? []), { kind, message: issue.message }]);
  }
  const problemSections = new Set<SectionId>(validation.errors.map(issue => sectionOf(issue.path)));
  const warningSections = new Set<SectionId>(validation.warnings.map(issue => sectionOf(issue.path)));
  /** Bolinha da aba: vermelha (ajuste), amarela (aviso) ou dourada (alterada do padrão). */
  const dotOf = (ids: SectionId[], large = false) => {
    const error = ids.some(id => problemSections.has(id));
    const warning = !error && ids.some(id => warningSections.has(id));
    const modified = !error && !warning && ids.some(id => changed[id]);
    return error || warning || modified
      ? <span role="img" aria-label={error ? 'Precisa de ajuste' : warning ? 'Tem aviso' : 'Alterada'} className={cn('inline-block shrink-0 rounded-full align-middle', large ? 'size-2' : 'ml-1.5 size-1.5', error ? 'bg-[var(--ui-danger)]' : warning ? 'bg-[var(--ui-warning)]' : 'bg-[var(--ui-brand)]')} />
      : null;
  };

  const set = (patch: Partial<RuleSet>) => onChange({ ...rules, ...patch });
  const setFormat = (next: CompetitionFormat) => set({ format: reshapeFormat(next) });
  const setRewards = (patch: Partial<CompetitionFormat['rewards']>) => setFormat({ ...f, rewards: { ...f.rewards, ...patch } });
  const std = createStandardRules();
  const reset: Record<SectionId, () => void> = {
    format: () => onChange({ ...rules, tablePoints: std.tablePoints, tableTieBreak: std.tableTieBreak, format: reshapeFormat({ ...std.format, rewards: f.rewards }) }),
    economy: () => onChange({ ...rules, economy: std.economy, format: reshapeFormat({ ...f, rewards: createCompetitionFormat(f.id).rewards }) }),
    match: () => set({ match: std.match }),
    traits: () => set({ traits: std.traits, build: { ...rules.build, variantChancePct: std.build.variantChancePct } }),
    club: () => set({ club: std.club, missionsEnabled: true }),
    pool: () => set({ pool: std.pool }),
    build: () => set({ build: { ...std.build, variantChancePct: rules.build.variantChancePct } }),
    bots: () => set({ bots: std.bots }),
  };

  const toggleId = (key: 'formations' | 'coaches' | 'tactics', id: string, min: number) => {
    const list = rules.build[key];
    const has = list.includes(id);
    if (has && list.length <= min) return;
    const all = key === 'formations' ? FORMATIONS.map(item => item.id) : key === 'tactics' ? ALL_TACTIC_IDS : ALL_COACH_IDS;
    set({ build: { ...rules.build, [key]: all.filter(item => (item === id ? !has : list.includes(item))) } });
  };
  // Sorteio de N: o tambor revela os sorteados um a um e, ao fim (ou ao pular), a lista passa a ter só eles. Movimento reduzido aplica direto.
  const startDraw = (noun: string, items: DrawItem[], ids: string[], apply: (ids: string[]) => void) => {
    if (prefersReducedMotion()) { apply(ids); return; }
    const order = ids.map(id => items.findIndex(item => item.id === id)).filter(index => index >= 0);
    for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    setDraw({ noun, items, picks: order, apply: () => apply(ids) });
  };
  // Países ou clubes: tenta de novo (até 30 vezes) se o sorteio deixar o pool pequeno demais para jogar.
  const drawFilter = (key: 'nations' | 'clubs', all: readonly string[], items: DrawItem[], count: number) => {
    let pick = drawSubset(all, count);
    for (let attempt = 0; attempt < 30 && !poolViability({ ...rules, pool: { ...rules.pool, [key]: pick } }).ok; attempt += 1) pick = drawSubset(all, count);
    startDraw(key === 'nations' ? 'países' : 'clubes', items, pick, ids => set({ pool: { ...rules.pool, [key]: ids } }));
  };
  const traitDrawItems = (): DrawItem[] => VARIANT_CATALOG.filter(item => ALL_TRAIT_IDS.includes(item.key)).map(item => ({ id: item.key, title: item.label, art: <TraitIcon trait={item.key} fallback={item.icon} size={38} /> }));
  const nationDrawItems = (): DrawItem[] => ALL_NATIONS.map(nation => ({ id: nation, title: nation, art: <img src={getFlagUrl(nation) ?? ''} alt="" draggable={false} className="h-[30px] w-11 rounded-[3px] object-cover" /> }));
  const crestItems = (): DrawItem[] => PLAYABLE_CRESTS.map(crest => ({ id: crest.id, title: crest.name, art: <Crest crestId={crest.id} name={crest.name} size={40} /> }));
  const clubDrawItems = (): DrawItem[] => ALL_CLUBS.map(club => ({ id: club, title: club, art: <Crest crestId={crestIdForClub(club)} name={club} size={40} /> }));
  const toggleRarity = (rarity: RegularRarity) => {
    const has = rules.pool.rarities.includes(rarity);
    if (has && rules.pool.rarities.length === 1) return;
    set({ pool: { ...rules.pool, rarities: REGULAR_RARITIES.filter(r => (r === rarity ? !has : rules.pool.rarities.includes(r))) } });
  };

  const teamOptions = teamCountOptions(f);
  const hasKnockout = f.id !== 'league';
  const mode = f.rewards.reinforcement;
  const rewardWindow = f.rewards.reinforcementUntilRound ?? reinforcementWindowLimit(f);
  const showWindow = mode !== 'off';
  const windowByStage = mode === 'stage';
  const playoffTies = f.id === 'league_knockout' ? Math.max(0, f.qualifiedTeams - 16) : 0;
  const playoffMax = f.id === 'league_knockout' ? Math.min(8, f.teamCount - 16) : 0;
  const hasPlayoff = playoffTies > 0;
  const STAGE_NAMES: { value: number; label: string }[] = [{ value: 1, label: 'Playoff' }, { value: 2, label: 'Oitavas' }, { value: 3, label: 'Quartas' }, { value: 4, label: 'Semifinal' }];

  const panels: Record<SectionId, ReactNode> = {
    format: (
      <RulePanel title="Formato" description="Como a competição é jogada e quantos times participam." art={<SectionArt id="format" size={32} />} changed={changed.format} onReset={reset.format} issues={issuesBySection.get('format') ?? []}>
        <div className="-mx-4 pb-1 pt-4"><FormatTiles selectedId={f.id} onSelect={id => setFormat(switchFormatKind(f, id))} /></div>
        {f.id === 'groups_knockout' ? (
          <OptionChips label="Grupos" hint="O mata-mata sempre começa com 16 classificados."
            options={GROUP_LAYOUTS.map(l => ({ value: `${l.groupCount}x${l.teamsPerGroup}`, label: `${l.groupCount} grupos de ${l.teamsPerGroup}`, detail: `${l.qualifiedPerGroup} passam por grupo` }))}
            value={`${f.groupCount}x${f.teamsPerGroup}`} columns={2} onChange={key => { const [groupCount, teamsPerGroup] = key.split('x').map(Number); setFormat({ ...f, groupCount, teamsPerGroup }); }} />
        ) : f.id === 'knockout' ? (
          <OptionChips label="Times" options={teamOptions.map(n => ({ value: n, label: String(n) }))} value={f.teamCount} onChange={teamCount => setFormat({ ...f, teamCount })} />
        ) : (
          <StepperField label="Times" hint="Sempre um número par. Você é um deles e os outros são bots." value={f.teamCount} min={teamOptions[0]} max={teamOptions[teamOptions.length - 1]} step={2} onChange={teamCount => setFormat({ ...f, teamCount })} />
        )}
        {f.id !== 'knockout' ? <>
          <RuleGroupHeading>Tabela e pontuação</RuleGroupHeading>
          <StepperField label="Pontos na tabela por vitória" value={rules.tablePoints?.win ?? 3} min={0} max={10} onChange={win => set({ tablePoints: { win, draw: rules.tablePoints?.draw ?? 1, loss: rules.tablePoints?.loss ?? 0 } })} />
          <StepperField label="Pontos na tabela por empate" value={rules.tablePoints?.draw ?? 1} min={0} max={10} onChange={draw => set({ tablePoints: { win: rules.tablePoints?.win ?? 3, draw, loss: rules.tablePoints?.loss ?? 0 } })} />
          <StepperField label="Pontos na tabela por derrota" value={rules.tablePoints?.loss ?? 0} min={0} max={10} onChange={loss => set({ tablePoints: { win: rules.tablePoints?.win ?? 3, draw: rules.tablePoints?.draw ?? 1, loss } })} />
          <OptionChips label="Primeiro critério de desempate" options={[{ value: 'goalDifference', label: 'Saldo de gols' }, { value: 'goalsFor', label: 'Gols marcados' }, { value: 'wins', label: 'Vitórias' }]} value={rules.tableTieBreak ?? 'goalDifference'} onChange={tableTieBreak => set({ tableTieBreak })} />
        </> : null}
        {f.id === 'league' ? (
          <OptionChips label="Turnos" options={[{ value: 1, label: 'Turno único', detail: 'Enfrenta cada time uma vez' }, { value: 2, label: 'Ida e volta', detail: 'Enfrenta cada time duas vezes' }]} value={f.leagueLegs} onChange={legs => setFormat({ ...f, leagueLegs: legs as 1 | 2 })} />
        ) : null}
        {f.id === 'league_knockout' ? (
          <>
            <RuleGroupHeading>Calendário e mata-mata</RuleGroupHeading>
            <StepperField label="Rodadas da liga" hint="Quantos jogos você faz antes do mata-mata." value={f.leagueRounds} min={1} max={f.teamCount - 1} onChange={leagueRounds => setFormat({ ...f, leagueRounds })} />
            {playoffMax > 0 ? (
              <StepperField label="Confrontos de playoff"
                hint={playoffTies === 0 ? 'Zero, sem playoff: os 16 primeiros da liga vão direto às oitavas.' : `${32 - f.qualifiedTeams} times vão direto às oitavas e ${playoffTies * 2} disputam ${playoffTies} ${playoffTies === 1 ? 'confronto' : 'confrontos'} de playoff por ${playoffTies} ${playoffTies === 1 ? 'vaga' : 'vagas'}.`}
                value={playoffTies} min={0} max={playoffMax} onChange={ties => setFormat({ ...f, qualifiedTeams: 16 + ties })} />
            ) : <p className="py-3.5 text-[12.5px] text-[var(--ui-text-muted)]">Com 16 times não há playoff: todos vão direto às oitavas.</p>}
          </>
        ) : null}
        {f.id === 'groups_knockout' ? <StepperField label="Rodadas da fase de grupos" hint="Até dois turnos, com mando invertido no returno." value={f.groupRounds} min={1} max={(f.teamsPerGroup - 1) * 2} onChange={groupRounds => setFormat({ ...f, groupRounds })} /> : null}
        {hasKnockout ? (
          <>
            <OptionChips label="Confrontos do mata-mata" options={[{ value: 1, label: 'Jogo único' }, { value: 2, label: 'Ida e volta' }]} value={f.knockoutLegs} onChange={legs => setFormat({ ...f, knockoutLegs: legs as 1 | 2 })} />
            <OptionChips label="Final" options={[{ value: 1, label: 'Jogo único' }, { value: 0, label: 'Ida e volta' }]} value={f.finalSingleLeg ? 1 : 0} onChange={value => setFormat({ ...f, finalSingleLeg: value === 1 })} />
          </>
        ) : null}
      </RulePanel>
    ),

    economy: (
      <RulePanel title="Economia" description="Créditos da competição. Nunca são moedas da sua conta." art={<SectionArt id="economy" size={32} />} changed={changed.economy} onReset={reset.economy} issues={issuesBySection.get('economy') ?? []}>
        <StepperField label={NUMERIC_RULES.startingPoints.label} hint="Com quanto o seu time começa." value={rules.economy.startingPoints} {...bounds('startingPoints')} credits onChange={startingPoints => set({ economy: { ...rules.economy, startingPoints } })} />
        <SwitchRow label="Créditos por partida" hint="Vitórias, empates e gols rendem créditos para a loja da competição." art={<ObjIcon name="credito" size={24} />} checked={f.rewards.pointsEnabled} onChange={pointsEnabled => setRewards({ pointsEnabled })} />
        {f.rewards.pointsEnabled ? (
          <>
            <StepperField label="Vitória" value={f.rewards.points.win} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={win => setRewards({ points: { ...f.rewards.points, win } })} />
            <StepperField label="Empate" value={f.rewards.points.draw} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={draw => setRewards({ points: { ...f.rewards.points, draw } })} />
            <StepperField label="Derrota" value={f.rewards.points.loss} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={loss => setRewards({ points: { ...f.rewards.points, loss } })} />
            <StepperField label="Por gol marcado" value={f.rewards.points.goal} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={goal => setRewards({ points: { ...f.rewards.points, goal } })} />
            <StepperField label="Por gol de saldo positivo" value={f.rewards.points.goalDifference} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={goalDifference => setRewards({ points: { ...f.rewards.points, goalDifference } })} />
            <StepperField label="Sem sofrer gol" value={f.rewards.points.cleanSheet} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={cleanSheet => setRewards({ points: { ...f.rewards.points, cleanSheet } })} />
            {hasKnockout ? <SwitchRow label="Créditos no mata-mata" hint="Cada partida do mata-mata rende créditos, exceto a final." checked={f.rewards.knockoutPointsEnabled} onChange={knockoutPointsEnabled => setRewards({ knockoutPointsEnabled })} /> : null}
          </>
        ) : null}
        <SwitchRow label="Palpites" hint="Apostar créditos da competição nos resultados das partidas." art={<img src="/projects/betting.webp" alt="" aria-hidden="true" draggable={false} className="size-8 object-contain" />} checked={rules.economy.bets} onChange={bets => set({ economy: { ...rules.economy, bets } })} />
        {rules.economy.bets ? <StepperField label={NUMERIC_RULES.betCap.label} hint="O projeto de palpites soma um bônus por cima." value={rules.economy.betCap} {...bounds('betCap')} credits onChange={betCap => set({ economy: { ...rules.economy, betCap } })} /> : null}
        <RuleGroupHeading>Loja da competição</RuleGroupHeading>
        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[15px] font-bold text-[var(--ui-text)]">Itens liberados</div>
              <div className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{(rules.economy.shopItems ?? SHOP_ITEM_IDS).length} de {SHOP_ITEM_IDS.length}. Toque para liberar ou bloquear.</div>
            </div>
            <div className="flex gap-1.5">
              <MiniButton onClick={() => set({ economy: { ...rules.economy, shopItems: [...SHOP_ITEM_IDS] } })}>Todos</MiniButton>
              <MiniButton onClick={() => set({ economy: { ...rules.economy, shopItems: [] } })}>Nenhum</MiniButton>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Itens liberados na loja">
            {([
              ['playerPacks', 'Pacotes de jogador'], ['uniqueChoice', 'Escolher Única'], ['scout', 'Caça-Talentos'],
              ['coach', 'Trocar treinador'], ['turbinar', 'Turbinar carta'], ['removeVariant', 'Remover característica'],
            ] as const).map(([item, label]) => {
              const on = (rules.economy.shopItems ?? SHOP_ITEM_IDS).includes(item);
              return (
                <ToggleCard key={item} on={on} title={label} compact
                  art={<img src={`/shop/${item}.webp`} alt="" aria-hidden="true" draggable={false} className="size-10 object-contain" />}
                  onToggle={() => set({ economy: { ...rules.economy, shopItems: SHOP_ITEM_IDS.filter(id => id === item ? !on : (rules.economy.shopItems ?? SHOP_ITEM_IDS).includes(id)) } })} />
              );
            })}
          </div>
        </div>
        <StepperField label={NUMERIC_RULES.shopPricePct.label} hint="Técnico, pacotes, Única, Caça-Talentos, Turbinar e Remover característica. 100% é o preço do jogo." value={rules.economy.shopPricePct} {...bounds('shopPricePct')} suffix="%" onChange={shopPricePct => set({ economy: { ...rules.economy, shopPricePct } })} />
        <StepperField label={NUMERIC_RULES.sellPricePct.label} hint="Quanto o banco paga ao vender uma reserva. 100% é o valor do jogo." value={rules.economy.sellPricePct} {...bounds('sellPricePct')} suffix="%" onChange={sellPricePct => set({ economy: { ...rules.economy, sellPricePct } })} />
        <RuleGroupHeading>Online (entre jogadores)</RuleGroupHeading>
        <SwitchRow label="Mercado entre jogadores" hint="Anunciar e comprar reservas de outros participantes na sala online." art={<ObjIcon name="loja" size={24} />} checked={rules.economy.onlineMarket !== false} onChange={onlineMarket => set({ economy: { ...rules.economy, onlineMarket } })} />
        <SwitchRow label="Trocas entre jogadores" hint="Negociação direta de reservas e créditos entre participantes na sala online." art={<ObjIcon name="cartas" size={24} />} checked={rules.economy.onlineTrades !== false} onChange={onlineTrades => set({ economy: { ...rules.economy, onlineTrades } })} />
        <RuleGroupHeading>Recrutamento</RuleGroupHeading>
        <OptionCards label="Recrutamento" hint="Ofertas de cartas novas para contratar durante a competição."
          options={reinforcementModes(f).map(value => ({ value, ...recruitmentMode(value, f), art: <OptionArt id={{ off: 'sem-oferta', round: 'rodada', stage: 'fase', round_and_stage: 'ambos' }[value]} /> }))}
          value={mode} onChange={reinforcement => setRewards({ reinforcement })} />
        {mode !== 'off' ? <StepperField label="Cartas por oferta" hint="O Centro de Recrutamento soma opções por cima." value={f.rewards.reinforcementOptions} min={MIN_REINFORCEMENT_OPTIONS} max={MAX_REINFORCEMENT_OPTIONS} onChange={reinforcementOptions => setRewards({ reinforcementOptions })} /> : null}
        {showWindow && windowByStage ? (
          <OptionChips label="Última fase com oferta" hint="Você recebe ofertas depois de cada fase que vence, até a fase escolhida. Depois dela, não há mais."
            options={f.id === 'knockout' ? Array.from({ length: reinforcementWindowLimit(f) }, (_, i) => ({ value: i + 1, label: `Fase ${i + 1}` })) : STAGE_NAMES.filter(stage => stage.value > 1 || hasPlayoff)} value={rewardWindow} onChange={reinforcementUntilRound => setRewards({ reinforcementUntilRound })} />
        ) : null}
        {showWindow && !windowByStage ? (
          <StepperField
            label="Última rodada com oferta"
            hint={mode === 'round_and_stage' ? 'Vale para as ofertas de rodada. As ofertas de fase seguem até o fim.' : 'Depois da rodada escolhida, não há mais ofertas.'}
            value={rewardWindow} min={1} max={reinforcementWindowLimit(f)} onChange={reinforcementUntilRound => setRewards({ reinforcementUntilRound })} />
        ) : null}
      </RulePanel>
    ),

    match: (
      <RulePanel title="Partida" description="Com que frequência lesões e cartões acontecem. O que o Departamento Médico faz não muda." art={<SectionArt id="match" size={32} />} changed={changed.match} onReset={reset.match} issues={issuesBySection.get('match') ?? []}>
        <LevelScale label="Lesões" hint="Só a frequência muda. A duração das lesões e o que o Departamento Médico faz ficam no padrão." steps={INTENSITY_STEPS('lesão')} value={rules.match.injuries} onChange={injuries => set({ match: { ...rules.match, injuries } })} />
        <LevelScale label="Cartões" hint="Amarelos e vermelhos nas faltas." steps={INTENSITY_STEPS('cartão')} value={rules.match.cards} onChange={cards => set({ match: { ...rules.match, cards } })} />
        {hasKnockout ? <SwitchRow label="Prorrogação no mata-mata" hint="Desligado, o confronto empatado depois dos 90 minutos (ou do agregado) vai direto aos pênaltis." checked={rules.match.extraTime} onChange={extraTime => set({ match: { ...rules.match, extraTime } })} /> : null}
        {rules.match.cards !== 'off' ? <SwitchRow label="Suspensões" hint="Desligado, vermelho e três amarelos não tiram ninguém da partida seguinte." checked={rules.match.suspensions} onChange={suspensions => set({ match: { ...rules.match, suspensions } })} /> : null}
        <RuleGroupHeading>Entrosamento e evolução</RuleGroupHeading>
        <SwitchRow label="Química do time" hint="Desligada, ligações por país e clube não dão bônus de entrosamento." checked={rules.match.chemistry !== false} onChange={chemistry => set({ match: { ...rules.match, chemistry } })} />
        <SwitchRow label="Evolução dos jogadores" hint="Desligada, as cartas não ganham pontos de atributo nem especializações durante a competição." checked={rules.match.playerGrowth !== false} onChange={playerGrowth => set({ match: { ...rules.match, playerGrowth } })} />
      </RulePanel>
    ),

    traits: (() => {
      const q = foldText(traitQuery.trim());
      const items = selectedFirst(VARIANT_CATALOG.filter(item => ALL_TRAIT_IDS.includes(item.key) && (!q || foldText(`${item.label} ${variantDescription(item.key)}`).includes(q))), item => rules.traits.allowed.includes(item.key));
      return (
        <RulePanel title="Características" description="Quais características especiais podem aparecer no draft, no recrutamento e nos bots, e ser compradas na loja." art={<SectionArt id="traits" size={30} />} changed={changed.traits} onReset={reset.traits} issues={issuesBySection.get('traits') ?? []}>
          {rules.build.method !== 'album' && rules.traits.allowed.length > 0 ? <StepperField label={rules.build.method === 'random' ? 'Característica nas cartas sorteadas' : rules.build.method === 'auction' ? 'Característica nas cartas do leilão' : NUMERIC_RULES.variantChancePct.label} hint={rules.build.method === 'random' ? 'Chance de cada carta sorteada vir com uma característica.' : rules.build.method === 'auction' ? 'Chance de cada carta leiloada vir com uma característica.' : 'Chance de uma carta do draft vir com uma característica.'} value={rules.build.variantChancePct} {...bounds('variantChancePct')} suffix="%" onChange={variantChancePct => set({ build: { ...rules.build, variantChancePct } })} /> : null}
          <div className="py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[15px] font-bold text-[var(--ui-text)]">Liberadas</div>
                <div className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{rules.traits.allowed.length} de {ALL_TRAIT_IDS.length}. Toque para liberar ou bloquear.</div>
              </div>
              <div className="flex gap-1.5">
                <MiniButton onClick={() => set({ traits: { allowed: [...ALL_TRAIT_IDS] } })}>Todas</MiniButton>
                <MiniButton onClick={() => set({ traits: { allowed: [] } })}>Nenhuma</MiniButton>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
              <DrawControl label="características" max={ALL_TRAIT_IDS.length} initial={5} onDraw={count => startDraw('características', traitDrawItems(), drawSubset(ALL_TRAIT_IDS, count), allowed => set({ traits: { allowed } }))} />
            </div>
            <label className="relative mt-3 block">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
              <Input value={traitQuery} onChange={event => setTraitQuery(event.target.value)} placeholder="Buscar característica" aria-label="Buscar característica" className="w-full pl-9" />
            </label>
            <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Características liberadas">
              {items.map(item => {
                const on = rules.traits.allowed.includes(item.key);
                return (
                  <ToggleCard key={item.key} on={on} title={item.label} detail={variantDescription(item.key)} art={<TraitIcon trait={item.key} fallback={item.icon} size={40} />}
                    onToggle={() => set({ traits: { allowed: ALL_TRAIT_IDS.filter(id => (id === item.key ? !on : rules.traits.allowed.includes(id))) } })} />
                );
              })}
            </div>
            {items.length === 0 ? <p className="mt-3 text-[13px] text-[var(--ui-text-muted)]">Nenhuma característica com esse nome.</p> : null}
            {rules.traits.allowed.length === 0 ? <p className="mt-3 text-[12.5px] text-[var(--ui-text-muted)]">Sem nenhuma liberada, as cartas chegam sem característica e o Turbinar fica sem opções.</p> : null}
          </div>
        </RulePanel>
      );
    })(),

    club: (
      <RulePanel title="Clube" description="Os oito projetos do clube: onde cada um começa e até onde pode evoluir. O que cada nível dá não muda." art={<SectionArt id="club" size={32} />} changed={changed.club} onReset={reset.club} issues={issuesBySection.get('club') ?? []}>
        <SwitchRow label="Missões da competição" hint="Desligado, o mural de missões e suas recompensas não aparecem na competição." art={<ObjIcon name="missoes" size={24} />} checked={rules.missionsEnabled !== false} onChange={missionsEnabled => set({ missionsEnabled })} />
        <SwitchRow label="Projetos do clube" hint="Desligado, o clube fica no nível 1 de todos os projetos." art={<ObjIcon name="clube" size={24} />} checked={rules.club.projects} onChange={projects => set({ club: { ...rules.club, projects } })} />
        {rules.club.projects ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-[12.5px] text-[var(--ui-text-muted)]">Atalhos para todos os projetos</span>
              <div className="flex gap-1.5">
                <MiniButton onClick={() => set({ club: { ...rules.club, start: { ...std.club.start }, max: { ...std.club.max } } })}>Padrão</MiniButton>
                <MiniButton onClick={() => set({ club: { ...rules.club, start: allProjects(5), max: allProjects(5) } })}>Tudo no 5</MiniButton>
                <MiniButton onClick={() => set({ club: { ...rules.club, start: allProjects(1), max: allProjects(1) } })}>Travar todos</MiniButton>
              </div>
            </div>
            {CLUB_PROJECT_DEFINITIONS.map(project => {
              const start = rules.club.start[project.id];
              const max = rules.club.max[project.id];
              const setLevels = (nextStart: number, nextMax: number) => set({ club: { ...rules.club, start: { ...rules.club.start, [project.id]: Math.min(nextStart, nextMax) }, max: { ...rules.club.max, [project.id]: nextMax } } });
              return (
                <div key={project.id} className="flex flex-col gap-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]"><img src={`/projects/${project.id}.webp`} alt="" aria-hidden="true" draggable={false} className="size-10 object-contain" /></span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold leading-tight text-[var(--ui-text)]">{projectName(project.title)}</div>
                      <div className="mt-0.5 text-[12px] leading-snug text-[var(--ui-text-muted)]">{max <= start ? (max === 1 ? 'Travado no nível 1' : `Fixo no nível ${max}`) : `Do nível ${start} ao ${max}`}</div>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <LevelPicker label="Começa no" value={start} min={1} max={max} onChange={value => setLevels(value, max)} />
                    <LevelPicker label="Vai até" value={max} min={1} max={5} onChange={value => setLevels(start, value)} />
                  </div>
                </div>
              );
            })}
          </>
        ) : null}
      </RulePanel>
    ),

    pool: (
      <RulePanel title="Jogadores" description="Quais cartas podem aparecer no draft, no recrutamento, na loja e nos bots." art={<SectionArt id="pool" size={32} />} changed={changed.pool} onReset={reset.pool} issues={issuesBySection.get('pool') ?? []}>
        <OptionCards label="De onde vêm as cartas"
          options={[
            { value: 'catalog', title: 'Catálogo do jogo', description: 'Todas as cartas do jogo, filtradas pelas regras abaixo.', art: <OptionArt id="catalogo" /> },
            { value: 'album', title: 'Meu Álbum', description: 'Só as cartas que cada jogador tem no Álbum. Os bots seguem usando o catálogo.', art: <ObjIcon name="album" size={26} /> },
          ]}
          value={rules.pool.source} onChange={source => set({ pool: { ...rules.pool, source }, ...(source === 'catalog' && rules.build.method === 'album' ? { build: { ...rules.build, method: 'draft' as const } } : {}) })} />
        <div className="py-3.5">
          <div className="text-[15px] font-bold text-[var(--ui-text)]">Raridades</div>
          <div className="mt-2.5 grid grid-cols-5 gap-2" role="group" aria-label="Raridades">
            {REGULAR_RARITIES.map(rarity => {
              const on = rules.pool.rarities.includes(rarity);
              const color = getRarityColor(rarity);
              return (
                <button key={rarity} type="button" aria-pressed={on} onClick={() => toggleRarity(rarity)}
                  className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition-[opacity,border-color]', on ? 'bg-[var(--ui-surface-2)]' : 'border-[var(--ui-line-subtle)] opacity-45')}
                  style={on ? { borderColor: color } : undefined}>
                  <img src={`/packs/${rarity}.webp`} alt="" aria-hidden="true" draggable={false} className="h-12 w-auto object-contain" />
                  <span className="text-[11.5px] font-bold leading-tight" style={{ color: on ? color : undefined }}>{RARITY_LABELS[rarity]}</span>
                  <span className="text-[10.5px] tabular-nums text-[var(--ui-text-faint)]">{RARITY_COUNTS[rarity]}</span>
                </button>
              );
            })}
          </div>
        </div>
        <FilterPicker label="Países" emptyHint="Todos os países. Marque para limitar o pool." countHint={n => `${n} ${n === 1 ? 'país' : 'países'} no pool.`} clearLabel="Todos os países"
          items={NATIONS_BY_SIZE.map(nation => ({ id: nation, title: nation, art: <img src={getFlagUrl(nation) ?? ''} alt="" aria-hidden="true" draggable={false} className="h-7 w-10 rounded-[3px] object-cover" /> }))}
          selected={rules.pool.nations} onClear={() => set({ pool: { ...rules.pool, nations: [] } })} onDraw={count => drawFilter('nations', ALL_NATIONS, nationDrawItems(), count)}
          onToggle={nation => set({ pool: { ...rules.pool, nations: ALL_NATIONS.filter(n => (n === nation ? !rules.pool.nations.includes(n) : rules.pool.nations.includes(n))) } })} />
        <FilterPicker label="Clubes" emptyHint="Todos os clubes. Marque para só ter jogadores deles." countHint={n => `${n} ${n === 1 ? 'clube' : 'clubes'} no pool. Vale junto com os países.`} clearLabel="Todos os clubes"
          items={CLUBS_BY_SIZE.map(club => ({ id: club, title: club, art: <Crest crestId={crestIdForClub(club)} name={club} size={40} /> }))}
          selected={rules.pool.clubs} onClear={() => set({ pool: { ...rules.pool, clubs: [] } })} onDraw={count => drawFilter('clubs', ALL_CLUBS, clubDrawItems(), count)}
          onToggle={club => set({ pool: { ...rules.pool, clubs: ALL_CLUBS.filter(c => (c === club ? !rules.pool.clubs.includes(c) : rules.pool.clubs.includes(c))) } })} />
        <StepperField label={NUMERIC_RULES.minOverall.label} hint="Cartas abaixo dessa nota não aparecem." value={rules.pool.minOverall} min={bounds('minOverall').min} max={Math.min(bounds('minOverall').max, rules.pool.maxOverall)} onChange={minOverall => set({ pool: { ...rules.pool, minOverall } })} />
        <StepperField label={NUMERIC_RULES.maxOverall.label} hint="Cartas acima dessa nota não aparecem." value={rules.pool.maxOverall} min={Math.max(bounds('maxOverall').min, rules.pool.minOverall)} max={bounds('maxOverall').max} onChange={maxOverall => set({ pool: { ...rules.pool, maxOverall } })} />
        <div className={cn('my-3.5 flex items-center gap-3 rounded-xl px-3.5 py-3', viability.ok ? 'bg-[var(--ui-panel-inset)]' : 'border border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)]')}>
          <ObjIcon name="jogadores" size={26} />
          <div className="min-w-0 text-[13px] leading-snug text-[var(--ui-text-soft)]">
            <b className="font-display text-[22px] tabular-nums text-[var(--ui-text)]">{viability.size}</b> cartas no pool
            {viability.ok
              ? <span className="text-[var(--ui-text-muted)]">, o bastante para {viability.capacity >= 8 ? 'salas cheias' : `${viability.capacity} ${viability.capacity === 1 ? 'jogador' : 'jogadores'} na mesma sala`}.</span>
              : <span>. {viability.problems[0]}</span>}
          </div>
        </div>
      </RulePanel>
    ),

    build: (
      <RulePanel title="Montagem do time" description={`Como o seu elenco de ${squad} cartas é formado.`} art={<SectionArt id="build" size={32} />} changed={changed.build} onReset={reset.build} issues={issuesBySection.get('build') ?? []}>
        <OptionCards label="Como montar"
          options={[
            { value: 'draft', title: 'Draft', description: 'Você escolhe cada carta entre as opções de cada rodada.', art: <OptionArt id="draft" /> },
            { value: 'hybrid', title: 'Híbrido', description: 'As primeiras cartas saem sorteadas e você escolhe o resto.', art: <OptionArt id="hibrido" /> },
            { value: 'random', title: 'Sorteado', description: 'O elenco inteiro sai pronto e você segue direto para a revisão.', art: <OptionArt id="sorteado" /> },
            { value: 'album', title: 'Escolher do Álbum', description: 'Em vez do draft, cada jogador escolhe as cartas do próprio Álbum, posição por posição.', art: <ObjIcon name="album" size={26} /> },
            { value: 'auction', title: 'Leilão', description: 'Lances ao vivo com orçamento próprio por cada carta. Sala online (2+ jogadores).', art: <ObjIcon name="leilao" size={26} /> },
          ]}
          value={rules.build.method} onChange={method => (method === 'album' ? set({ build: { ...rules.build, method }, pool: { ...rules.pool, source: 'album' } }) : set({ build: { ...rules.build, method } }))} />
        {rules.build.method === 'album' ? <StepperField label={NUMERIC_RULES.albumPickMinutes.label} hint="Na sala, depois deste prazo o servidor completa os elencos que faltam. No solo não há prazo." value={rules.build.albumPickMinutes ?? 5} {...bounds('albumPickMinutes')} suffix="min" onChange={albumPickMinutes => set({ build: { ...rules.build, albumPickMinutes } })} /> : null}
        {rules.build.method === 'auction' ? (
          <>
            <StepperField label={NUMERIC_RULES.auctionBudget.label} hint="Orçamento separado para disputar cartas no leilão. Não entra na loja da competição." value={rules.build.auctionBudget ?? 1000} {...bounds('auctionBudget')} credits onChange={auctionBudget => set({ build: { ...rules.build, auctionBudget } })} />
            <StepperField label={NUMERIC_RULES.auctionSeconds.label} hint="Tempo inicial de cada lote. Novos lances renovam a contagem." value={rules.build.auctionSeconds ?? 12} {...bounds('auctionSeconds')} suffix="s" onChange={auctionSeconds => set({ build: { ...rules.build, auctionSeconds } })} />
          </>
        ) : null}
        {rules.build.method === 'hybrid' ? <StepperField label={NUMERIC_RULES.autoPicks.label} hint="As primeiras cartas saem sozinhas. Pelo menos uma fica para o draft." value={rules.build.autoPicks} {...bounds('autoPicks')} max={Math.min(NUMERIC_RULES.autoPicks.max, squad - 1)} onChange={autoPicks => set({ build: { ...rules.build, autoPicks } })} /> : null}
        {rules.build.method !== 'album' && rules.build.method !== 'auction' ? (
          <>
            {rules.build.method !== 'random' ? (
              <>
                <StepperField label={NUMERIC_RULES.draftOptions.label} hint="Quantas cartas aparecem a cada escolha." value={rules.build.draftOptions} {...bounds('draftOptions')} onChange={draftOptions => set({ build: { ...rules.build, draftOptions } })} />
            <StepperField label={NUMERIC_RULES.draftSeconds.label} hint="Tempo para escolher cada carta. Se acabar, o jogo escolhe a primeira opção." value={rules.build.draftSeconds ?? 30} {...bounds('draftSeconds')} suffix="s" onChange={draftSeconds => set({ build: { ...rules.build, draftSeconds } })} />
            <StepperField label={NUMERIC_RULES.vetoes.label} hint="Trocar as opções de uma escolha por outras." value={rules.build.vetoes} {...bounds('vetoes')} onChange={vetoes => set({ build: { ...rules.build, vetoes } })} />
              </>
            ) : null}
            <OptionCards label={rules.build.method === 'random' ? 'Estilo do sorteio' : 'Estilo das opções'} hint={rules.build.method === 'random' ? 'Define quais cartas do pool podem ser sorteadas para o elenco.' : 'Quais cartas do pool entram no sorteio de cada escolha.'}
              options={[
                { value: 'free', title: 'Padrão', description: 'Qualquer carta do pool pode aparecer, sem filtro de nota.', art: <OptionArt id="livre" /> },
                { value: 'strong', title: 'Só craques', description: 'Só os 40% de maior nota do pool. Elencos fortes, disputa parelha.', art: <OptionArt id="craques" /> },
                { value: 'nation', title: 'País sorteado', description: rules.build.method === 'random' ? 'Para cada carta, sorteia um país entre os liberados no pool.' : 'A cada escolha sai um país e só aparecem jogadores dele. Só entram os países liberados no pool.', art: <OptionArt id="pais" /> },
                { value: 'club', title: 'Clube sorteado', description: rules.build.method === 'random' ? 'Para cada carta, sorteia um clube entre os liberados no pool.' : 'A cada escolha sai um clube e só aparecem jogadores dele. Só entram os clubes liberados no pool.', art: <ObjIcon name="clube" size={26} /> },
                { value: 'modest', title: 'Azarão', description: 'Só a metade de menor nota do pool. Montar um time bom vira desafio.', art: <OptionArt id="azarao" /> },
              ]}
              value={rules.build.draftStyle} onChange={draftStyle => set({ build: { ...rules.build, draftStyle } })} />
          </>
        ) : null}
        <RuleGroupHeading>Banco e reservas</RuleGroupHeading>
        <StepperField label={NUMERIC_RULES.reserves.label} hint={`O elenco começa com 11 titulares e ${rules.build.reserves === 0 ? 'nenhuma reserva' : rules.build.reserves === 1 ? '1 reserva' : `${rules.build.reserves} reservas`}. Cada reserva é uma carta a mais na montagem.`} value={rules.build.reserves} {...bounds('reserves')}
          onChange={reserves => set({ build: { ...rules.build, reserves, autoPicks: Math.min(rules.build.autoPicks, 10 + reserves), benchLimit: Math.max(rules.build.benchLimit, reserves) } })} />
        <StepperField label={NUMERIC_RULES.benchLimit.label} hint="Máximo de reservas no banco durante a competição, contando as contratadas. Acima disso a rodada só começa depois de vender." value={rules.build.benchLimit} min={rules.build.reserves} max={NUMERIC_RULES.benchLimit.max} step={1} onChange={benchLimit => set({ build: { ...rules.build, benchLimit } })} />
        <RuleGroupHeading>Formações e táticas</RuleGroupHeading>
        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[15px] font-bold text-[var(--ui-text)]">Formações liberadas</div>
              <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.formations.length} de {FORMATIONS.length}, mínimo {MIN_FORMATIONS}</span>
            </div>
            {rules.build.formations.length < FORMATIONS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, formations: FORMATIONS.map(item => item.id) } })}>Todas</MiniButton> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
            <DrawControl label="formações" min={MIN_FORMATIONS} max={FORMATIONS.length} initial={4} onDraw={count => startDraw('formações', FORMATIONS.map(item => ({ id: item.id, title: item.id, art: <MiniPitch formation={item} players={[]} width={46} />, artScale: 1 })), drawSubset(FORMATIONS.map(item => item.id), count), formations => set({ build: { ...rules.build, formations } }))} />
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="Formações liberadas">
            {selectedFirst(FORMATIONS, item => rules.build.formations.includes(item.id)).map(item => {
              const on = rules.build.formations.includes(item.id);
              return (
                <button key={item.id} type="button" aria-pressed={on} onClick={() => toggleId('formations', item.id, MIN_FORMATIONS)}
                  className={cn('flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 transition-[opacity,border-color,background]', on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] opacity-55')}>
                  <MiniPitch formation={item} players={[]} width={58} />
                  <span className="text-[13px] font-bold text-[var(--ui-text)]">{item.id}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[15px] font-bold text-[var(--ui-text)]">Táticas liberadas</div>
              <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.tactics.length} de {TACTICS.length}, mínimo {MIN_TACTICS}</span>
            </div>
            {rules.build.tactics.length < TACTICS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, tactics: [...ALL_TACTIC_IDS] } })}>Todas</MiniButton> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
            <DrawControl label="táticas" min={MIN_TACTICS} max={TACTICS.length} initial={4} onDraw={count => startDraw('táticas', TACTICS.map(item => ({ id: item.id, title: item.name, art: <TacticIcon tactic={item.id} fallback={item.icon} size={38} /> })), drawSubset(ALL_TACTIC_IDS, count), tactics => set({ build: { ...rules.build, tactics } }))} />
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--ui-text-muted)]">Valem para a tática do time e para as trocas do plano da partida.</p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2" role="group" aria-label="Táticas liberadas">
            {selectedFirst(TACTICS, item => rules.build.tactics.includes(item.id)).map(item => (
              <ToggleCard key={item.id} on={rules.build.tactics.includes(item.id)} title={item.name} detail={item.short} compact
                art={<TacticIcon tactic={item.id} fallback={item.icon} size={40} />}
                onToggle={() => toggleId('tactics', item.id, MIN_TACTICS)} />
            ))}
          </div>
        </div>
        <RuleGroupHeading>Técnico e escudo</RuleGroupHeading>
        <div className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[15px] font-bold text-[var(--ui-text)]">Técnicos liberados</div>
              <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.coaches.length} de {ALL_COACH_IDS.length}, mínimo {MIN_COACHES}</span>
            </div>
            {rules.build.coaches.length < ALL_COACH_IDS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, coaches: [...ALL_COACH_IDS] } })}>Todos</MiniButton> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantos liberar</span>
            <DrawControl label="técnicos" min={MIN_COACHES} max={ALL_COACH_IDS.length} initial={8} onDraw={count => startDraw('técnicos', COACHES.filter(item => !item.eventOnly).map(item => ({ id: item.id, title: item.name, art: item.photoUrl ? <img src={item.photoUrl} alt="" draggable={false} className="size-10 rounded-full object-cover object-top" /> : <span className="grid size-10 place-items-center rounded-full bg-[var(--ui-surface-3)] font-display text-[18px]">{item.name.charAt(0)}</span> })), drawSubset(ALL_COACH_IDS, count), coaches => set({ build: { ...rules.build, coaches } }))} />
          </div>
          <p className="mt-1 text-[12.5px] text-[var(--ui-text-muted)]">Técnicos de evento seguem liberados para quem os ganhou.</p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2" role="group" aria-label="Técnicos liberados">
            {selectedFirst(COACHES.filter(item => !item.eventOnly), item => rules.build.coaches.includes(item.id)).map(item => (
              <ToggleCard key={item.id} on={rules.build.coaches.includes(item.id)} title={item.name} detail={item.specialAbilityName} compact
                art={item.photoUrl ? <img src={item.photoUrl} alt="" aria-hidden="true" draggable={false} className="size-10 rounded-full object-cover object-top" /> : <span className="grid size-10 place-items-center rounded-full bg-[var(--ui-surface-3)] font-display text-[18px]">{item.name.charAt(0)}</span>}
                onToggle={() => toggleId('coaches', item.id, MIN_COACHES)} />
            ))}
          </div>
        </div>
        <OptionChips label="Escudos do time" hint="O escudo é só visual. Limita quais o time pode escolher na hora de montar o clube (as seleções ficam de fora quando há limite)."
          options={[
            { value: 'all', label: 'Todos', detail: 'Todos os clubes' },
            { value: 'pool', label: 'Seguir o pool', detail: 'Clubes e países dos Jogadores' },
            { value: 'chosen', label: 'Escolher', detail: 'Uma lista sua' },
          ]}
          value={rules.build.crestMode} onChange={crestMode => set({ build: { ...rules.build, crestMode } })} />
        {rules.build.crestMode === 'pool' ? (
          <p className="pb-3 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">
            {crestChoicesFor(rules) ? `${poolCrestIds(rules).length} ${poolCrestIds(rules).length === 1 ? 'escudo combina' : 'escudos combinam'} com os clubes e os países escolhidos na mesa Jogadores.` : 'Sem filtro de clubes ou países na mesa Jogadores (ou sem nenhum escudo que combine), todos os escudos ficam liberados.'}
          </p>
        ) : null}
        {rules.build.crestMode === 'chosen' ? (
          <FilterPicker label="Escudos" emptyHint={`Escolha ao menos ${MIN_CRESTS} escudos.`} countHint={n => `${n} de ${ALL_CREST_IDS.length} escudos liberados.`} clearLabel="Limpar"
            items={crestItems()} selected={rules.build.crests} onClear={() => set({ build: { ...rules.build, crests: [] } })}
            onToggle={id => set({ build: { ...rules.build, crests: ALL_CREST_IDS.filter(item => (item === id ? !rules.build.crests.includes(item) : rules.build.crests.includes(item))) } })}
            drawMin={MIN_CRESTS} onDraw={count => startDraw('escudos', crestItems(), drawSubset(ALL_CREST_IDS, count), crests => set({ build: { ...rules.build, crests } }))} />
        ) : null}
        <SwitchRow label="Bônus do Álbum" hint="Estrelas (★2–★5) e páginas completas do Álbum nas cartas. Desligado, todos jogam em igualdade." art={<ObjIcon name="album" size={24} />} checked={rules.build.albumBonuses !== false} onChange={albumBonuses => set({ build: { ...rules.build, albumBonuses } })} />
        <SwitchRow label="Técnico Prime" hint="Depois de 5 vitórias e com créditos, o técnico evolui para a versão Prime, com valores maiores e a Assinatura dele. Desligado, ninguém evolui o técnico." art={<ObjIcon name="medalha" size={24} />} checked={rules.build.coachPrime} onChange={coachPrime => set({ build: { ...rules.build, coachPrime } })} />
        <SwitchRow label="Filosofia de jogo dos técnicos" hint="A árvore de melhorias de cada técnico, comprada com pontos de filosofia ganhos jogando. Desligada, a aba some e os técnicos ficam só com a habilidade deles." art={<ObjIcon name="trofeu" size={24} />} checked={rules.build.philosophy} onChange={philosophy => set({ build: { ...rules.build, philosophy } })} />
        {rules.build.philosophy ? (
          <>
            <StepperField label={NUMERIC_RULES.philosophyMatchPoints.label} hint="Cada partida jogada, mesmo empate ou derrota. O jogo ajusta o total ao tamanho da competição: formatos curtos rendem mais por partida e os longos menos, como no padrão." value={rules.build.philosophyMatchPoints} {...bounds('philosophyMatchPoints')} onChange={philosophyMatchPoints => set({ build: { ...rules.build, philosophyMatchPoints } })} />
            <StepperField label={NUMERIC_RULES.philosophyWinPoints.label} hint="Quando o time vence, a partida rende este valor no lugar do de cima (não soma)." value={rules.build.philosophyWinPoints} {...bounds('philosophyWinPoints')} onChange={philosophyWinPoints => set({ build: { ...rules.build, philosophyWinPoints } })} />
          </>
        ) : null}
      </RulePanel>
    ),

    bots: (
      <RulePanel title="Bots" description="Os adversários da competição." art={<SectionArt id="bots" size={32} />} changed={changed.bots} onReset={reset.bots} issues={issuesBySection.get('bots') ?? []}>
        <div className="py-3.5">
          <div className="text-[15px] font-bold text-[var(--ui-text)]">Dificuldade</div>
          <div className="mt-2.5 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Dificuldade dos bots">
            {BOT_DIFFICULTIES.map(id => {
              const on = rules.bots.difficulty === id;
              return (
                <button key={id} type="button" role="radio" aria-checked={on} onClick={() => set({ bots: { ...rules.bots, difficulty: id } })}
                  className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 transition-colors', on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]')}>
                  <DifficultyEmblem difficulty={id} size={44} />
                  <span className={cn('text-[11.5px] font-bold leading-tight', on ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-soft)]')}>{DIFFICULTY_LABELS[id]}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--ui-text-muted)]">Os bots ficam mais fortes conforme a competição avança, em qualquer dificuldade.</p>
        </div>
        <OptionChips label="Evolução ao longo da competição" hint="Como a força dos bots cresce até a final. Em qualquer opção, a final é o ponto mais forte." options={GROWTH_OPTIONS} value={rules.bots.growth} columns={2} onChange={growth => set({ bots: { ...rules.bots, growth } })} />
        {botTraitsAllowed(rules.traits.allowed).length > 0 ? <StepperField label={NUMERIC_RULES.botTraitChancePct.label} hint="Chance de cada titular dos bots ter uma característica especial. Só saem as que um bot aproveita, de acordo com a posição. Deixa os bots bem mais fortes, então some com a dificuldade." value={rules.bots.traitChancePct} {...bounds('botTraitChancePct')} suffix="%" onChange={traitChancePct => set({ bots: { ...rules.bots, traitChancePct } })} /> : null}
        <SwitchRow label="Bots usam o mesmo pool" hint="Desligado, os bots recrutam do catálogo inteiro, mesmo de cartas que você não pode ter." checked={rules.bots.fromPool} onChange={fromPool => set({ bots: { ...rules.bots, fromPool } })} />
      </RulePanel>
    ),
  };

  const ruleHits = useMemo(() => {
    const q = foldText(ruleQuery.trim());
    return q ? RULE_INDEX.filter(item => foldText(`${item.label} ${item.keywords}`).includes(q)) : [];
  }, [ruleQuery]);

  return (
    <div className="grid gap-4 xl:grid-cols-[272px_minmax(0,1fr)_320px] xl:items-start">
      {/* Mesas, com as abas do jogo. No celular: grupos em cima e as mesas do grupo escolhido embaixo. No PC: menu lateral com todas. */}
      {draw ? <ListDrawOverlay draw={draw} onDone={() => setDraw(null)} /> : null}
      <nav aria-label="Mesas de regras" className="flex flex-col gap-2 xl:sticky xl:top-4">
        <div className="relative">
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
          <Input value={ruleQuery} onChange={event => setRuleQuery(event.target.value)} placeholder="Buscar regra..." aria-label="Buscar regra" className="w-full pl-9" />
          {ruleQuery.trim() ? (
            <div className="mt-1.5 flex flex-col divide-y divide-[var(--ui-line-subtle)] overflow-hidden rounded-lg border border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)]">
              {ruleHits.length > 0 ? ruleHits.slice(0, 6).map(hit => (
                <button key={hit.label} type="button" onClick={() => { openSection(hit.section); setRuleQuery(''); }}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] transition-colors hover:bg-[var(--ui-surface-3)]">
                  <span className="truncate font-semibold text-[var(--ui-text)]">{hit.label}</span>
                  <span className="shrink-0 text-[11px] font-bold text-[var(--ui-brand)]">{SECTION_LABELS[hit.section]}</span>
                </button>
              )) : <p className="px-3 py-2 text-[12px] text-[var(--ui-text-muted)]">Nenhuma regra encontrada.</p>}
            </div>
          ) : null}
        </div>
        <Tabs value={SECTION_GROUPS.find(group => group.sections.includes(active))!.label} onValueChange={label => { const group = SECTION_GROUPS.find(item => item.label === label); if (group && !group.sections.includes(active)) openSection(group.sections[0]); }} className="xl:hidden">
          <TabList aria-label="Grupos de regras" className="ui-tabs--equal">
            {SECTION_GROUPS.map(group => (
              <Tab key={group.label} value={group.label}>
                {group.label}
                {dotOf(group.sections)}
              </Tab>
            ))}
          </TabList>
        </Tabs>
        <Tabs value={active} onValueChange={value => openSection(value as SectionId)}>
          <TabList aria-label="Mesas do grupo" className="ui-tabs--equal mt-1 xl:hidden">
            {SECTION_GROUPS.find(group => group.sections.includes(active))!.sections.map(id => (
              <Tab key={id} id={`rule-tab-${id}`} value={id} aria-controls={`rule-panel-${id}`}>
                {SECTION_LABELS[id]}
                {dotOf([id])}
              </Tab>
            ))}
          </TabList>
          <TabList aria-label="Todas as mesas" className="ui-tabs--side max-xl:hidden">
            {SECTION_ORDER.map(id => (
              <Tab key={id} id={`rule-tab-side-${id}`} value={id} aria-controls={`rule-panel-${id}`} className="!flex items-center">
                <SectionArt id={id} size={22} />
                <span className="min-w-0 flex-1 truncate">{SECTION_LABELS[id]}</span>
                {dotOf([id], true)}
              </Tab>
            ))}
          </TabList>
        </Tabs>
      </nav>

      <div ref={panelRef} id={`rule-panel-${active}`} role="tabpanel" aria-label={SECTION_LABELS[active]} className="min-w-0 scroll-mt-20">{panels[active]}</div>

      <aside aria-label="Resumo das regras" className="flex flex-col gap-3 max-xl:hidden xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto">
        <div className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[22px] uppercase leading-none tracking-caps text-[var(--ui-text)]">Resumo</h2>
            {diff.size > 0 ? (
              <button type="button" onClick={() => setOnlyChanged(v => !v)}
                className={cn('rounded-md border px-2 py-1 text-[11px] font-bold transition-colors', onlyChanged ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}>
                {onlyChanged ? 'Ver tudo' : `Só alteradas (${diff.size})`}
              </button>
            ) : null}
          </div>
          {summary && sections ? (
            <>
              <p className="mt-2 text-caption leading-snug text-[var(--ui-text-muted)]">{diff.size === 0 ? 'Estas são as regras padrão do jogo.' : 'Em dourado, o que mudou do padrão.'}</p>
              <RuleSectionList sections={sections} onlyChanged={diff.size > 0 && onlyChanged} className="pt-2.5" />
              <p className="mt-3 border-t border-[var(--ui-line-subtle)] pt-3 text-caption text-[var(--ui-text-muted)]"><b className="tabular-nums text-[var(--ui-text)]">{viability.size}</b> cartas disponíveis. Até {summary.maxGames} jogos do seu time, se você for até o fim.</p>
            </>
          ) : <p className="mt-2 text-body-sm text-[var(--ui-text-muted)]">Ajuste as abas marcadas em vermelho para ver o resumo.</p>}
        </div>
        <IssueNotices errors={validation.errors} warnings={validation.warnings} />
      </aside>
    </div>
  );
}
