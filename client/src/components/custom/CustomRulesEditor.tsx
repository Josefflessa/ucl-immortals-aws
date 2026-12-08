// Editor de regras do Modo Personalizado: nove mesas em três grupos, uma por vez, e o resumo vivo ao lado (no PC) ou embaixo (no celular).
// Cada controle só oferece valores que o jogo aceita, e o que não combina com outra regra escolhida some ou fica bloqueado, com o motivo.
// Quem manda é a validação compartilhada (a mesma do servidor) e `compat.ts`.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { getFlagUrl } from '../game/PlayerCard';
import { PLAYABLE_CRESTS, crestIdForClub } from '@shared/game/crests';
import { FORMATIONS } from '@shared/game/gameData';
import { VARIANT_CATALOG } from '@shared/game/shop';
import { createCompetitionFormat, reinforcementWindowLimit, type CompetitionFormat } from '@shared/game/competition';
import {
  ALL_CLUBS, ALL_COACH_IDS, ALL_TACTIC_IDS, ALL_NATIONS, ALL_TRAIT_IDS, REGULAR_RARITIES, STANDARD_RULES,
  createStandardRules, drawSubset, describeRuleSet, describeRuleSections, diffFromStandard, inactiveTopics, lockedCardInfo, poolViability, reshapeFormat, teamCountOptions, squadSizeFor, validateRuleSet,
  type RegularRarity, type RuleSet,
} from '@shared/game/ruleset';
import { Button, Input, Tab, TabList, Tabs } from '../../design-system';
import { cn } from '../../lib/utils';
import ListDrawOverlay, { type ListDrawRequest } from './ListDrawOverlay';
import { prefersReducedMotion } from '../motion/useTimeline';
import type { DrawItem } from '../motion/ListDraw';
import TraitIcon from '../game/TraitIcon';
import Crest from '../game/Crest';
import { IssueNotices, RuleSectionList } from './RulesSummary';
import { foldText, type PanelIssue } from './RuleControls';
import type { EditorCtx } from './editorCtx';
import { RULE_INDEX, SECTION_LABELS, SECTION_ORDER, SectionArt, SECTION_GROUPS, type SectionId } from './sectionMeta';
import ModePanel from './panels/ModePanel';
import MatchPanel from './panels/MatchPanel';
import BotsPanel from './panels/BotsPanel';
import BuildPanel from './panels/BuildPanel';
import PoolPanel from './panels/PoolPanel';
import TraitsPanel from './panels/TraitsPanel';
import StaffPanel from './panels/StaffPanel';
import ClubPanel from './panels/ClubPanel';
import EconomyPanel from './panels/EconomyPanel';

const PANELS: Record<SectionId, (props: { ctx: EditorCtx }) => ReactNode> = {
  mode: ModePanel, match: MatchPanel, bots: BotsPanel, build: BuildPanel, pool: PoolPanel, traits: TraitsPanel, staff: StaffPanel, club: ClubPanel, economy: EconomyPanel,
};

/** A parte de `build` que cada mesa cuida: Comando (técnico e tática), Jogadores (bônus do Álbum), Características (chance) e Montagem (o resto). */
const STAFF_KEYS = ['formations', 'coaches', 'crestMode', 'crests', 'tactics', 'coachPrime', 'philosophy', 'philosophyMatchPoints', 'philosophyWinPoints'] as const;
const buildApartKeys: readonly string[] = [...STAFF_KEYS, 'overallCap', 'variantChancePct', 'albumBonuses'];
const entries = (build: RuleSet['build'], keep: (key: string) => boolean) => Object.fromEntries(Object.entries(build).filter(([key]) => keep(key)));
const ownBuild = (build: RuleSet['build']) => entries(build, key => !buildApartKeys.includes(key));
const staffBuild = (build: RuleSet['build']) => entries(build, key => (STAFF_KEYS as readonly string[]).includes(key));
const STAFF_PATH = /^build\.(formations|coaches|crestMode|crests|tactics|coachPrime|philosophy)/;
/** Em qual mesa se corrige cada problema, pelo caminho da regra. */
const sectionOf = (path: string): SectionId => {
  if (path === 'build.variantChancePct') return 'traits';
  if (path === 'build.albumBonuses') return 'pool';
  if (STAFF_PATH.test(path)) return 'staff';
  const head = path.split('.')[0];
  if (head === 'format' || head === 'survival' || head === 'version' || head === '') return 'mode';
  return (SECTION_ORDER as string[]).includes(head) ? head as SectionId : 'bots';
};

const STAGE_NAMES: { value: number; label: string }[] = [{ value: 1, label: 'Playoff' }, { value: 2, label: 'Oitavas' }, { value: 3, label: 'Quartas' }, { value: 4, label: 'Semifinal' }];

export default function CustomRulesEditor({ rules, onChange }: { rules: RuleSet; onChange: (rules: RuleSet) => void }) {
  const [active, setActive] = useState<SectionId>('mode');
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
  const off = useMemo(() => inactiveTopics(rules), [rules]);
  const f = rules.format;
  const std = createStandardRules();
  const withoutRewards = (format: CompetitionFormat) => JSON.stringify({ ...format, rewards: null });
  const rewardsChanged = JSON.stringify(f.rewards) !== JSON.stringify(createCompetitionFormat(f.id).rewards);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const changed: Record<SectionId, boolean> = {
    mode: withoutRewards(f) !== withoutRewards(STANDARD_RULES.format) || !same(rules.tablePoints ?? STANDARD_RULES.tablePoints, STANDARD_RULES.tablePoints) || (rules.tableTieBreak ?? 'goalDifference') !== 'goalDifference' || !!rules.survival?.enabled,
    economy: diff.has('economy') || rewardsChanged,
    match: diff.has('match'),
    traits: diff.has('traits') || rules.build.variantChancePct !== STANDARD_RULES.build.variantChancePct,
    club: diff.has('club'),
    pool: diff.has('pool') || rules.build.albumBonuses === false,
    build: !same(ownBuild(rules.build), ownBuild(STANDARD_RULES.build)),
    staff: !same(staffBuild(rules.build), staffBuild(STANDARD_RULES.build)),
    bots: diff.has('bots') || rules.bots.difficulty !== STANDARD_RULES.bots.difficulty,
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


  // Esconder uma informação que as novas regras já anunciam (país no sorteio por país) não faz sentido: a chave sai sozinha.
  const set = (patch: Partial<RuleSet>) => {
    const next = { ...rules, ...patch };
    const locked = lockedCardInfo(next);
    const hidden = next.build.hiddenCardInfo ?? [];
    onChange(hidden.some(key => locked[key]) ? { ...next, build: { ...next.build, hiddenCardInfo: hidden.filter(key => !locked[key]) } } : next);
  };
  const setFormat = (next: CompetitionFormat) => set({ format: reshapeFormat(next) });
  const setRewards = (patch: Partial<CompetitionFormat['rewards']>) => setFormat({ ...f, rewards: { ...f.rewards, ...patch } });
  const reset: Record<SectionId, () => void> = {
    mode: () => onChange({ ...rules, survival: undefined, tablePoints: std.tablePoints, tableTieBreak: std.tableTieBreak, format: reshapeFormat({ ...std.format, rewards: f.rewards }) }),
    economy: () => onChange({ ...rules, economy: std.economy, format: reshapeFormat({ ...f, rewards: createCompetitionFormat(f.id).rewards }) }),
    match: () => set({ match: std.match }),
    traits: () => set({ traits: std.traits, build: { ...rules.build, variantChancePct: std.build.variantChancePct } }),
    club: () => set({ club: std.club, missionsEnabled: true }),
    pool: () => set({ pool: std.pool, build: { ...rules.build, albumBonuses: std.build.albumBonuses } }),
    build: () => set({ build: { ...rules.build, ...ownBuild(std.build) } }),
    staff: () => set({ build: { ...rules.build, ...staffBuild(std.build) } }),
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
  const mode = f.rewards.reinforcement;
  const playoffTies = f.id === 'league_knockout' ? Math.max(0, f.qualifiedTeams - 16) : 0;
  const ctx: EditorCtx = {
    rules, set, std, f, setFormat, setRewards, changed, reset, issuesBySection, off, toggleId, startDraw, drawFilter,
    traitDrawItems, nationDrawItems, crestItems, clubDrawItems, toggleRarity, squad, viability,
    teamOptions, hasKnockout: f.id !== 'league', mode, rewardWindow: f.rewards.reinforcementUntilRound ?? reinforcementWindowLimit(f),
    showWindow: mode !== 'off', windowByStage: mode === 'stage', playoffTies, playoffMax: f.id === 'league_knockout' ? Math.min(8, f.teamCount - 16) : 0,
    hasPlayoff: playoffTies > 0, STAGE_NAMES,
  };
  const Panel = PANELS[active];
  const next = SECTION_ORDER[SECTION_ORDER.indexOf(active) + 1];

  const ruleHits = useMemo(() => {
    const q = foldText(ruleQuery.trim());
    return q ? RULE_INDEX.filter(item => foldText(`${item.label} ${item.keywords}`).includes(q)) : [];
  }, [ruleQuery]);

  return (
    <div className="grid gap-4 xl:grid-cols-[272px_minmax(0,1fr)_320px] xl:items-start">
      {/* Mesas, com as abas do jogo. No celular: grupos em cima e as mesas do grupo escolhido embaixo. No PC: menu lateral com todas. */}
      {draw ? <ListDrawOverlay draw={draw} onDone={() => setDraw(null)} /> : null}
      <nav aria-label="Mesas de regras" className="flex flex-col gap-2 xl:sticky xl:top-4">
        <div>
          <div className="relative">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
            <Input value={ruleQuery} onChange={event => setRuleQuery(event.target.value)} placeholder="Buscar regra..." aria-label="Buscar regra" className="w-full pl-9" />
          </div>
          {ruleQuery.trim() ? (
            <div className="mt-2 flex flex-col overflow-hidden rounded-xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)] p-1.5 shadow-lg">
              {ruleHits.length > 0 ? ruleHits.slice(0, 6).map(hit => (
                <button key={hit.label} type="button" onClick={() => { openSection(hit.section); setRuleQuery(''); }}
                  className="flex min-h-12 items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--ui-surface-3)] focus-visible:bg-[var(--ui-surface-3)]">
                  <span className="flex w-8 shrink-0 justify-center"><SectionArt id={hit.section} size={22} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold leading-tight text-[var(--ui-text)]">{hit.label}</span>
                    <span className="mt-0.5 block text-[11.5px] font-bold text-[var(--ui-brand)]">{SECTION_LABELS[hit.section]}</span>
                  </span>
                  <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-[var(--ui-text-faint)]" />
                </button>
              )) : <p className="px-3 py-3 text-[13px] text-[var(--ui-text-muted)]">Nenhuma regra encontrada.</p>}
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
          <div className="flex flex-col gap-3 max-xl:hidden">
            {SECTION_GROUPS.map(group => (
              <div key={group.label}>
                <div className="px-1 pb-1 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{group.label}</div>
                <TabList aria-label={group.label} className="ui-tabs--side">
                  {group.sections.map(id => (
                    <Tab key={id} id={`rule-tab-side-${id}`} value={id} aria-controls={`rule-panel-${id}`} className="!flex items-center">
                      <SectionArt id={id} size={22} />
                      <span className="min-w-0 flex-1 truncate">{SECTION_LABELS[id]}</span>
                      {dotOf([id], true)}
                    </Tab>
                  ))}
                </TabList>
              </div>
            ))}
          </div>
        </Tabs>
      </nav>

      <div ref={panelRef} id={`rule-panel-${active}`} role="tabpanel" aria-label={SECTION_LABELS[active]} className="flex min-w-0 scroll-mt-20 flex-col gap-3">
        <Panel ctx={ctx} />
        {next ? (
          <Button intent="secondary" size="large" onClick={() => openSection(next)} className="self-end">
            Próxima: {SECTION_LABELS[next]}
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        ) : null}
      </div>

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
