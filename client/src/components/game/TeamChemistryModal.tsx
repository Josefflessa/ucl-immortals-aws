// UCL Immortals — "Química do time". Abre pelo botão "Ver química" no Meu Time e no relatório.
// Mostra a química geral (de onde ela vem e o bônus global), a química individual de cada titular e
// as conexões. Usa o motor (calculateChemistry) por meio de buildTeamChemistrySummary; não tem regra própria.
import { useState } from 'react';
import { Flag, GraduationCap, Globe, Layers, Shield, User } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import { POS_PT, getRarityColor } from '@shared/game/gameData';
import { CHEMISTRY_MAX_POINTS_PER_PLAYER, getChemistryBonus, type ChemLinkType, type ChemistryBonuses } from '@shared/game/gameEngine';
import { Badge, GameModal, Metric, Panel, PanelBody, PanelHeader, PanelTitle, Progress, TabList, TabPanel, Tab, Tabs } from '../../design-system';
import { CHEM_LINK_COLOR } from './FormationField';
import { AlbumViewSwitch } from '../album/AlbumControls';
import Crest from './Crest';
import TraitIcon from './TraitIcon';
import { getFlagUrl } from './PlayerCard';
import { crestIdForClub } from '@shared/game/crests';
import PlayerPortrait from './PlayerPortrait';
import { buildTeamChemistrySummary, type ChemistryPair, type PlayerChemistryRow, type TeamChemistrySummary } from './teamChemistrySummary';

const FONT = { fontFamily: 'var(--font-game), sans-serif' } as const;
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' } as const;
const LABEL = 'text-caption font-black tracking-wide-caps text-[var(--ui-text-muted)]';

const LINK_META: Record<ChemLinkType, { label: string; points: number; Icon: typeof Shield; rule: string }> = {
  club: { label: 'Mesmo clube', points: 3, Icon: Shield, rule: 'Jogam no mesmo clube.' },
  nation: { label: 'Mesma nação', points: 2, Icon: Flag, rule: 'Têm a mesma nacionalidade.' },
  country: { label: 'Mesmo país do clube', points: 1, Icon: Globe, rule: 'Jogam em clubes do mesmo país.' },
};
const LINK_ORDER: ChemLinkType[] = ['club', 'nation', 'country'];

// Faixas da química geral, de cima para baixo (mesmos valores de getChemistryBonus).
const TIERS = [95, 80, 65, 50] as const;
const TIER_MARKS = [50, 65, 80, 95] as const;

// Efeitos que somam ou tiram da química geral. Os negativos são penalidades (já vêm como valor positivo).
// `trait` é a chave do desenho da carta (TraitIcon); `coachFormation` usa o ícone do técnico.
const TEAM_BONUS_LINES: { key: keyof ChemistryBonuses; label: string; trait?: string; negative?: boolean }[] = [
  { key: 'coachFormation', label: 'Formação preferida do técnico' },
  { key: 'pilar', label: 'Pilar', trait: 'pilar' },
  { key: 'noe', label: 'Noé', trait: 'noe' },
  { key: 'decimoHomem', label: '12º Homem', trait: 'decimoHomem' },
  { key: 'improvisador', label: 'Improvisador', trait: 'improvisador' },
  { key: 'maestria', label: 'Vestiário Unido (maestria)', trait: 'vestiario_unido' },
  { key: 'lobo', label: 'Lobo Solitário', trait: 'lobo', negative: true },
  { key: 'forasteiro', label: 'Forasteiro', trait: 'forasteiro', negative: true },
  { key: 'fominha', label: 'Fominha', trait: 'fominha', negative: true },
];

function currentTier(total: number): number | null {
  return TIERS.find(tier => total >= tier) ?? null;
}

// Retrato em tamanho cheio, carregado já na abertura do modal. A borda da raridade é a própria
// borda da caixa, com a foto recortada dentro dela, então a foto nunca passa por cima do contorno.
function ModalPortrait({ player, size }: { player: Player; size: number }) {
  const color = getRarityColor(player.rarity as Parameters<typeof getRarityColor>[0]);
  return (
    <div className="grid shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--ui-surface-inset)]"
      style={{ width: size, height: size, border: `1.5px solid ${color}` }}>
      <PlayerPortrait
        playerId={player.id}
        photoUrl={player.photoUrl}
        alt=""
        lowRes={false}
        loading="eager"
        className="h-full w-full object-cover"
        style={{ objectPosition: 'center top' }}
        fallback={<User size={Math.round(size * 0.45)} strokeWidth={2} aria-hidden="true" style={{ color }} />}
      />
    </div>
  );
}

// Mesmo desenho da ficha do jogador (PlayerSheet): bolinhas verdes com brilho quando preenchidas.
function LevelPips({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Nível ${level} de 3`}>
      {[1, 2, 3].map(n => (
        <span key={n} className="block" style={{ width: 10, height: 10, borderRadius: '50%', background: n <= level ? 'var(--ui-success)' : '#1a1a2e', boxShadow: n <= level ? '0 0 5px var(--ui-success)' : 'none', border: '1px solid rgba(255,255,255,.1)' }} />
      ))}
    </span>
  );
}

// Escudo do clube (quando há) e bandeira da nação. Só aparecem onde ajudam a ler o vínculo.
function ClubCrest({ club, size = 18 }: { club: string; size?: number }) {
  return <span className="inline-flex shrink-0" title={club}><Crest crestId={crestIdForClub(club)} name={club} size={size} /></span>;
}

function NationFlag({ nation, size = 14 }: { nation: string; size?: number }) {
  const url = getFlagUrl(nation);
  if (!url) return null;
  return <img src={url} alt="" title={nation} loading="lazy" referrerPolicy="no-referrer" draggable={false}
    className="shrink-0 rounded-[2px] object-cover" style={{ width: Math.round(size * 1.4), height: size, boxShadow: '0 0 0 1px rgba(255,255,255,.18)' }} />;
}

// Vínculo de clube e de país usam o escudo; vínculo de nacionalidade usa a bandeira.
function LinkEmblem({ player, type }: { player: Player; type: ChemLinkType }) {
  return type === 'nation' ? <NationFlag nation={player.nation} /> : <ClubCrest club={player.club} />;
}

function LinkChip({ link }: { link: { other: Player; type: ChemLinkType; points: number } }) {
  const color = CHEM_LINK_COLOR[link.type];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border py-0.5 pl-0.5 pr-2 text-[12px] font-bold"
      style={{ borderColor: `${color}66`, background: `${color}14`, color, ...FONT }}>
      <ModalPortrait player={link.other} size={26} />
      <span className="max-w-[7rem] truncate text-[var(--ui-text)]">{link.other.shortName}</span>
      <LinkEmblem player={link.other} type={link.type} />
      <span className="tabular-nums">+{link.points}</span>
    </span>
  );
}

function PlayerCardView({ row }: { row: PlayerChemistryRow }) {
  const { player, level, multiplier, points, nextLevelAt, outOfPosition, secondary, links } = row;
  // Fora de posição zera a química individual, exceto para Coringa (que ignora a penalidade).
  const zeroed = outOfPosition && !player.coringa;
  const shownLevel = zeroed ? 0 : level;
  const pct = Math.round((multiplier - 1) * 100);
  const status = zeroed ? { text: 'Fora de posição', tone: 'danger' as const }
    : outOfPosition ? { text: 'Coringa', tone: 'brand' as const }
      : secondary ? { text: '2ª posição · −5%', tone: 'warning' as const } : null;
  const target = nextLevelAt ?? points;
  return (
    <li>
      <Panel density="compact" tone={shownLevel === 3 ? 'accent' : 'default'} className="h-full">
        <PanelBody>
          <div className="flex items-start gap-3">
            <ModalPortrait player={player} size={48} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-black text-[var(--ui-text)]" style={FONT}>{player.shortName}</span>
                <Badge tone={pct > 0 && !zeroed ? 'success' : 'default'} className="shrink-0">{pct > 0 && !zeroed ? `+${pct}%` : 'sem bônus'}</Badge>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--ui-text-muted)]" style={FONT}>
                <ClubCrest club={player.club} size={16} />
                <NationFlag nation={player.nation} size={12} />
                <span>{POS_PT[player.position] ?? player.position}</span>
                {status && <Badge tone={status.tone}>{status.text}</Badge>}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-[12px]" style={FONT}>
            <span className="flex items-center gap-2 font-bold text-[var(--ui-text-soft)]">
              <LevelPips level={shownLevel} />
              {shownLevel === 3 ? 'Nível máximo' : `Nível ${shownLevel} de 3`}
            </span>
            <span className="tabular-nums text-[var(--ui-text-muted)]">{points} pts</span>
          </div>
          {nextLevelAt != null ? (
            <div className="mt-2">
              <Progress value={points} max={target} tone="brand" aria-label={`${points} de ${target} pontos para o nível ${level + 1}`} />
              <div className="mt-1 text-[12px] text-[var(--ui-text-muted)]" style={FONT}>
                Faltam <b className="text-[var(--ui-text-soft)]">{Math.max(0, target - points)}</b> pontos para o nível {level + 1}
              </div>
            </div>
          ) : null}

          <div className="mt-3">
            {links.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5" aria-label={`Vínculos de ${player.shortName}`}>
                {links.map(link => <li key={`${link.other.id}-${link.type}`}><LinkChip link={link} /></li>)}
              </ul>
            ) : (
              <p className="text-[12px] text-[var(--ui-text-faint)]" style={FONT}>Nenhum vínculo com os outros titulares.</p>
            )}
          </div>
        </PanelBody>
      </Panel>
    </li>
  );
}

// Cada jogador ocupa uma coluna: o nome quebra em até 2 linhas em vez de cortar com reticências.
function PairPlayer({ player, type }: { player: Player; type: ChemLinkType }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center" style={FONT}>
      <ModalPortrait player={player} size={34} />
      <span className="line-clamp-2 break-words text-[13px] font-bold leading-tight text-[var(--ui-text)]">{player.shortName}</span>
      <LinkEmblem player={player} type={type} />
    </div>
  );
}

function PairRow({ pair }: { pair: ChemistryPair }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-3 py-2" style={{ borderColor: 'var(--ui-line-subtle)', background: 'var(--ui-surface-inset)' }}>
      <PairPlayer player={pair.a} type={pair.type} />
      <span className="text-[var(--ui-text-faint)]" aria-hidden="true">↔</span>
      <PairPlayer player={pair.b} type={pair.type} />
      <span className="shrink-0 text-[13px] font-black tabular-nums" style={{ color: CHEM_LINK_COLOR[pair.type], ...FONT }}>+{pair.points}</span>
    </li>
  );
}

function ConnectionsPanel({ summary }: { summary: TeamChemistrySummary }) {
  return (
    <div className="space-y-3">
      {LINK_ORDER.map(type => {
        const meta = LINK_META[type];
        const pairs = summary.pairs.filter(pair => pair.type === type);
        const color = CHEM_LINK_COLOR[type];
        return (
          <Panel key={type} density="compact">
            <PanelHeader className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <meta.Icon size={18} strokeWidth={2.2} aria-hidden="true" style={{ color }} />
                <PanelTitle className="text-[var(--ui-text)]" style={FONT}>{meta.label} · +{meta.points}</PanelTitle>
              </span>
              <Badge tone="brand">{pairs.length} {pairs.length === 1 ? 'dupla' : 'duplas'}</Badge>
            </PanelHeader>
            <PanelBody>
              {pairs.length > 0 ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {pairs.map(pair => <PairRow key={`${pair.a.id}-${pair.b.id}`} pair={pair} />)}
                </ul>
              ) : (
                <p className="text-[13px] text-[var(--ui-text-muted)]" style={FONT}>Nenhuma dupla com este vínculo no time. {meta.rule}</p>
              )}
            </PanelBody>
          </Panel>
        );
      })}
      <p className="text-[12px] leading-relaxed text-[var(--ui-text-faint)]" style={FONT}>
        Cada dupla aparece uma vez, com o vínculo mais forte entre as duas cartas.
      </p>
    </div>
  );
}

// Quem dá cada efeito de equipe, para mostrar os rostos na composição.
function holdersOf(key: keyof ChemistryBonuses, starters: Player[], reserves: Player[]): Player[] {
  switch (key) {
    case 'pilar': return starters.filter(p => p.pilar);
    case 'lobo': return starters.filter(p => p.lobo);
    case 'noe': return starters.filter(p => p.noe);
    case 'decimoHomem': return reserves.filter(p => p.decimoHomem);
    case 'improvisador': return starters.filter(p => p.improvisador);
    case 'forasteiro': return starters.filter(p => p.forasteiro);
    case 'fominha': return starters.filter(p => p.fominha);
    default: return [];
  }
}

// Uma linha da composição: ícone, o que é, quem dá (rostos) e o valor que entra na conta.
function CompositionRowView({ icon, label, detail, holders, value, progress }: {
  icon: React.ReactNode; label: string; detail?: string; holders?: Player[]; value: number; progress?: { value: number; max: number };
}) {
  const positive = value >= 0;
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border" style={{ borderColor: 'var(--ui-line-subtle)', background: 'var(--ui-surface-inset)' }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-bold text-[var(--ui-text-soft)]" style={FONT}>{label}</div>
        {detail ? <div className="text-[12px] text-[var(--ui-text-muted)]" style={FONT}>{detail}</div> : null}
        {holders && holders.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {holders.slice(0, 6).map(p => <ModalPortrait key={p.id} player={p} size={26} />)}
          </div>
        ) : null}
        {progress ? (
          <div className="mt-2">
            <Progress value={progress.value} max={progress.max} tone="brand" aria-label={`${progress.value} de ${progress.max}`} />
          </div>
        ) : null}
      </div>
      <span className="shrink-0 rounded-md px-2.5 py-1 text-[15px] font-black tabular-nums"
        style={{ color: positive ? 'var(--ui-success)' : 'var(--ui-caution)', background: positive ? 'rgba(34,197,94,.12)' : 'rgba(249,115,22,.12)', ...DISPLAY }}>
        {positive ? `+${value}` : `−${Math.abs(value)}`}
      </span>
    </li>
  );
}

// De onde vem a química geral: os níveis dos titulares viram uma base (escala de 80) e cada efeito de
// equipe soma ou tira. A soma bate com o total, e o motor não deixa a química ficar abaixo de zero.
function CompositionPanel({ starters, reserves, coachName, basePoints, bonuses, total }: {
  starters: Player[]; reserves: Player[]; coachName?: string; basePoints: number; bonuses: ChemistryBonuses; total: number;
}) {
  const maxPoints = starters.length * CHEMISTRY_MAX_POINTS_PER_PLAYER;
  const base = basePoints;
  const effects = TEAM_BONUS_LINES
    .map(line => ({ line, value: line.negative ? -bonuses[line.key] : bonuses[line.key] }))
    .filter(item => item.value !== 0);
  const sum = base + effects.reduce((acc, item) => acc + item.value, 0);
  const clamp = total - sum;

  return (
    <Panel density="compact">
      <PanelHeader className="mb-1"><PanelTitle className="text-[var(--ui-text)]" style={FONT}>De onde vem a química geral</PanelTitle></PanelHeader>
      <PanelBody>
        <ul className="divide-y" style={{ borderColor: 'var(--ui-line-subtle)' }}>
          <CompositionRowView
            icon={<Layers size={18} strokeWidth={2.2} aria-hidden="true" style={{ color: 'var(--ui-brand-strong)' }} />}
            label="Pontos dos titulares"
            detail={`${basePoints} de ${maxPoints} possíveis (teto de ${CHEMISTRY_MAX_POINTS_PER_PLAYER} por titular)`}
            value={base}
            progress={{ value: basePoints, max: maxPoints }}
          />
          {effects.map(({ line, value }) => {
            const holders = holdersOf(line.key, starters, reserves);
            const detail = line.key === 'coachFormation' ? coachName : holders.length ? holders.map(p => p.shortName).join(', ') : line.key === 'maestria' ? 'Efeito da maestria tática' : undefined;
            return (
              <CompositionRowView
                key={line.key}
                icon={line.key === 'coachFormation'
                  ? <GraduationCap size={18} strokeWidth={2.2} aria-hidden="true" style={{ color: 'var(--ui-brand-strong)' }} />
                  : <TraitIcon trait={line.trait} size={24} />}
                label={line.label}
                detail={detail}
                holders={line.key === 'coachFormation' ? undefined : holders}
                value={value}
              />
            );
          })}
          {clamp !== 0 ? (
            <CompositionRowView
              icon={<Layers size={18} strokeWidth={2.2} aria-hidden="true" style={{ color: 'var(--ui-text-muted)' }} />}
              label="Ajuste para não ficar abaixo de zero"
              value={clamp}
            />
          ) : null}
        </ul>
        <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
          style={{ borderColor: 'var(--ui-brand-line)', background: 'var(--ui-brand-soft)', ...FONT }}>
          <span className="text-[13px] font-black uppercase tracking-wide-caps text-[var(--ui-text-soft)]">Química geral</span>
          <span className="text-2xl font-black tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>{total}</span>
        </div>
      </PanelBody>
    </Panel>
  );
}

function RulesPanel({ total }: { total: number }) {
  const active = currentTier(total);
  const steps = [
    { n: 1, title: 'Vínculo mais forte por dupla', body: 'Duas cartas se conectam pelo vínculo mais forte entre elas. Cada dupla conta uma vez.' },
    { n: 2, title: 'Soma de pontos por titular', body: 'Cada titular soma os pontos de todos os colegas. A cada 3 pontos, sobe um nível (máximo 3).' },
    { n: 3, title: 'Efeito nos atributos', body: 'Cada nível dá +5% em todos os atributos. Fora de posição zera a química individual. Na 2ª posição ela continua, com −5%. O Coringa ignora a penalidade.' },
  ];
  return (
    <div className="space-y-4">
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map(step => (
          <li key={step.n}>
            <Panel density="compact" className="h-full">
              <PanelBody>
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black" style={{ background: 'var(--ui-brand-soft)', color: 'var(--ui-brand-strong)', ...DISPLAY }}>{step.n}</span>
                  <span className="text-sm font-black text-[var(--ui-text)]" style={FONT}>{step.title}</span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--ui-text-muted)]" style={FONT}>{step.body}</p>
              </PanelBody>
            </Panel>
          </li>
        ))}
      </ol>

      <Panel density="compact">
        <PanelHeader className="mb-2"><PanelTitle className="text-[var(--ui-text)]" style={FONT}>Pontos de cada vínculo</PanelTitle></PanelHeader>
        <PanelBody>
          <table className="w-full text-[13px]" style={FONT}>
            <tbody>
              {LINK_ORDER.map(type => {
                const meta = LINK_META[type];
                return (
                  <tr key={type} className="border-t" style={{ borderColor: 'var(--ui-line-subtle)' }}>
                    <th scope="row" className="py-2 text-left font-bold text-[var(--ui-text-soft)]">
                      <span className="flex items-center gap-2"><meta.Icon size={16} aria-hidden="true" style={{ color: CHEM_LINK_COLOR[type] }} />{meta.label}</span>
                    </th>
                    <td className="py-2 text-[var(--ui-text-muted)]">{meta.rule}</td>
                    <td className="py-2 text-right font-black tabular-nums text-[var(--ui-brand-strong)]">+{meta.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </PanelBody>
      </Panel>

      <Panel density="compact">
        <PanelHeader className="mb-2"><PanelTitle className="text-[var(--ui-text)]" style={FONT}>Faixas da química geral</PanelTitle></PanelHeader>
        <PanelBody>
          <ul className="space-y-1.5">
            {TIERS.map(tier => {
              const bonus = getChemistryBonus(tier);
              const isActive = active === tier;
              return (
                <li key={tier} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-3 py-2 text-[13px]"
                  style={{ borderColor: isActive ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)', background: isActive ? 'var(--ui-brand-soft)' : 'transparent', ...FONT }}>
                  <span className="w-12 font-black tabular-nums text-[var(--ui-text)]">{tier}+</span>
                  <span className="min-w-0 flex-1 text-[var(--ui-text-soft)]">
                    +{bonus.passing * 2} passe · +{bonus.pace * 2} ritmo · +{bonus.special} em todos os atributos
                  </span>
                  {isActive && <Badge tone="brand">Ativa</Badge>}
                </li>
              );
            })}
          </ul>
        </PanelBody>
      </Panel>
    </div>
  );
}

export interface TeamChemistryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  starters: Player[];
  reserves?: Player[];
  coachName?: string;
  chemistry: { total: number; individual: Record<string, number>; outOfPosition: Record<string, boolean>; secondaryPos: Record<string, boolean>; bonuses: ChemistryBonuses };
}

export default function TeamChemistryModal({ open, onOpenChange, starters, reserves = [], coachName, chemistry }: TeamChemistryModalProps) {
  const summary = buildTeamChemistrySummary(starters, chemistry);
  const [sortBy, setSortBy] = useState<'slot' | 'level'>('slot');
  // Por nível: quem está no nível mais alto primeiro; empate pela soma de pontos, depois pela escalação.
  const playerRows = sortBy === 'level'
    ? [...summary.rows].sort((x, y) => (y.level - x.level) || (y.points - x.points) || (summary.rows.indexOf(x) - summary.rows.indexOf(y)))
    : summary.rows;
  const total = chemistry.total;
  // Mesma conta do motor: a soma dos pontos de cada titular, com teto de 9 por jogador.
  const basePoints = summary.rows.reduce((sum, row) => sum + Math.min(CHEMISTRY_MAX_POINTS_PER_PLAYER, row.points), 0);
  const bonus = getChemistryBonus(total);
  const tier = currentTier(total);
  const nextMark = TIER_MARKS.find(mark => total < mark);
  const totalLinks = LINK_ORDER.reduce((sum, type) => sum + summary.linkCounts[type], 0);
  const maxLevelCount = summary.rows.filter(row => (row.outOfPosition && !row.player.coringa ? 0 : row.level) === 3).length;

  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      closeLabel="Fechar química do time"
      title={<span className="text-xl font-black tracking-wider text-brand-strong" style={DISPLAY}>QUÍMICA DO TIME</span>}
      subtitle="Como os titulares se conectam e o que isso dá ao time."
    >
      <div className="space-y-4">
        {/* Topo fixo: o número, a faixa e o bônus global. As abas abaixo mostram os detalhes. */}
        <Panel tone="accent">
          <PanelBody>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-end gap-3">
                <span className="text-5xl font-black leading-none tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>{total}</span>
                <div className="pb-1">
                  <div className={LABEL} style={FONT}>QUÍMICA GERAL</div>
                  <Badge tone={tier ? 'brand' : 'default'} className="mt-1">{tier ? `Faixa ${tier}+` : 'Sem bônus global'}</Badge>
                </div>
              </div>
              <p className="pb-1 text-right text-[13px] text-[var(--ui-text-muted)]" style={FONT}>
                {nextMark ? <>Faltam <b className="text-[var(--ui-text-soft)]">{nextMark - total}</b> para <b className="text-[var(--ui-text-soft)]">{nextMark}+</b></> : 'Faixa máxima atingida'}
              </p>
            </div>

            <div className="relative mt-4">
              <Progress value={total} max={100} tone="brand" aria-label={`Química geral ${total} de 100`} />
              {TIER_MARKS.map(mark => (
                <span key={mark} aria-hidden="true" className="absolute -top-1.5 h-4 w-0.5 rounded-full bg-[var(--ui-text-muted)]" style={{ left: `${mark}%`, transform: 'translateX(-50%)' }} />
              ))}
            </div>
            <div className="relative mt-2.5 h-4" aria-hidden="true">
              {TIER_MARKS.map(mark => (
                <span key={mark} className="absolute top-0 -translate-x-1/2 text-[12px] font-black tabular-nums text-[var(--ui-text-soft)]" style={{ left: `${mark}%`, ...FONT }}>{mark}</span>
              ))}
            </div>

            <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--ui-line-subtle)' }}>
              <div className={`${LABEL} mb-2`} style={FONT}>BÔNUS GLOBAL · TODOS OS TITULARES</div>
              {bonus.special > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Passe', value: bonus.passing * 2 },
                    { label: 'Ritmo', value: bonus.pace * 2 },
                    { label: 'Em todos', value: bonus.special },
                  ].map(item => (
                    <div key={item.label} className="rounded-lg border px-3 py-2 text-center" style={{ borderColor: 'var(--ui-brand-line)', background: 'var(--ui-brand-soft)' }}>
                      <div className="text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-muted)]" style={FONT}>{item.label}</div>
                      <div className="text-xl font-black tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>+{item.value}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[var(--ui-text-muted)]" style={FONT}>Chegue a 50 para liberar o bônus global do time.</p>
              )}
            </div>
          </PanelBody>
        </Panel>

        <Tabs defaultValue="general">
          <TabList aria-label="Seções da química do time" className="ui-tabs--equal">
            <Tab value="general">Geral</Tab>
            <Tab value="individual">Individual</Tab>
            <Tab value="connections">Conexões</Tab>
            <Tab value="rules">Regras</Tab>
          </TabList>

          <TabPanel value="general" className="pt-4">
            <CompositionPanel starters={starters} reserves={reserves} coachName={coachName} basePoints={basePoints} bonuses={chemistry.bonuses} total={total} />
          </TabPanel>

          <TabPanel value="individual" className="space-y-4 pt-4">
            <div className="grid grid-cols-3 gap-3">
              <Metric label="Conexões" value={totalLinks} detail={`${summary.pairs.length} duplas`} className="h-full" />
              <Metric label="Nível 3" value={`${maxLevelCount}/11`} detail="titulares com +15%" tone={maxLevelCount > 0 ? 'brand' : 'default'} className="h-full" />
              <Metric label="Extras" value={TEAM_BONUS_LINES.filter(line => chemistry.bonuses[line.key] !== 0).length} detail="efeitos na química" className="h-full" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={LABEL} style={FONT}>ORDENAR POR</span>
              <AlbumViewSwitch
                label="Ordem dos titulares"
                value={sortBy}
                options={[{ value: 'slot', label: 'Escalação' }, { value: 'level', label: 'Nível' }]}
                onChange={setSortBy}
                className="w-full sm:w-auto sm:min-w-[260px]"
              />
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {playerRows.map(row => <PlayerCardView key={row.player.id} row={row} />)}
            </ul>
          </TabPanel>

          <TabPanel value="connections" className="pt-4">
            <ConnectionsPanel summary={summary} />
          </TabPanel>

          <TabPanel value="rules" className="pt-4">
            <RulesPanel total={total} />
          </TabPanel>
        </Tabs>
      </div>
    </GameModal>
  );
}
