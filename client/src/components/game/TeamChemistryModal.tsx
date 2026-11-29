// UCL Immortals — "Química do time". Abre pelo botão "Ver química" no Meu Time (o relatório mostra só a legenda das conexões, sem o botão, desde 2026-11-15).
// Mostra a química geral (de onde ela vem e o bônus global), a química individual de cada titular e
// as conexões. Usa o motor (calculateChemistry) por meio de buildTeamChemistrySummary; não tem regra própria.
import { useState } from 'react';
import { Check, ChevronDown, Flag, GraduationCap, Globe, Layers, Lock, Shield, User } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import { POS_PT, getRarityColor } from '@shared/game/gameData';
import { CHEMISTRY_MAX_POINTS_PER_PLAYER, getChemistryBonus, type ChemLinkType, type ChemistryBonuses } from '@shared/game/gameEngine';
import { VARIANT_CATALOG } from '@shared/game/shop';
import { Badge, GameModal, Panel, PanelBody, PanelHeader, PanelTitle, Progress, TabList, TabPanel, Tab, Tabs } from '../../design-system';
import { CHEM_LINK_COLOR } from './FormationField';
import { AlbumViewSwitch } from '../album/AlbumControls';
import Crest from './Crest';
import TraitIcon from './TraitIcon';
import { getFlagUrl } from './PlayerCard';
import { crestIdForClub } from '@shared/game/crests';
import PlayerPortrait from './PlayerPortrait';
import { buildTeamChemistrySummary, groupChemistryPairs, type ChemistryGroup, type PlayerChemistryRow, type TeamChemistrySummary } from './teamChemistrySummary';

const FONT = { fontFamily: 'var(--font-game), sans-serif' } as const;
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' } as const;
const LABEL = 'text-caption font-black tracking-wide-caps text-[var(--ui-text-muted)]';

const LINK_META: Record<ChemLinkType, { label: string; short: string; points: number; Icon: typeof Shield; rule: string }> = {
  club: { label: 'Mesmo clube', short: 'Clube', points: 3, Icon: Shield, rule: 'Jogam no mesmo clube.' },
  nation: { label: 'Mesma nação', short: 'Nação', points: 2, Icon: Flag, rule: 'Têm a mesma nacionalidade.' },
  country: { label: 'Mesmo país do clube', short: 'País do clube', points: 1, Icon: Globe, rule: 'Jogam em clubes do mesmo país.' },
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
  { key: 'paciente', label: 'Paciente', trait: 'paciente' },
  { key: 'todosPorUm', label: 'Um por Todos', trait: 'todosPorUm' },
  { key: 'maestria', label: 'Vestiário Unido (maestria)', trait: 'vestiario_unido' },
  { key: 'lobo', label: 'Lobo Solitário', trait: 'lobo', negative: true },
  { key: 'forasteiro', label: 'Forasteiro', trait: 'forasteiro', negative: true },
  { key: 'fominha', label: 'Fominha', trait: 'fominha', negative: true },
];
const TEAM_TRAIT_COLORS = Object.fromEntries(VARIANT_CATALOG.map(({ key, color }) => [key, color]));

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
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border py-0.5 pl-0.5 pr-2 text-[12px] font-bold"
      style={{ borderColor: `${color}66`, background: `${color}14`, color, ...FONT }}>
      <ModalPortrait player={link.other} size={26} />
      <span className="min-w-0 break-words leading-tight text-[var(--ui-text)]">{link.other.shortName}</span>
      <LinkEmblem player={link.other} type={link.type} />
      <span className="tabular-nums">+{link.points}</span>
    </span>
  );
}

// Quantos vínculos de cada tipo o titular tem: lê-se de relance, sem abrir a linha.
function LinkCounts({ links }: { links: PlayerChemistryRow['links'] }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {LINK_ORDER.map(type => {
        const count = links.filter(link => link.type === type).length;
        if (count === 0) return null;
        const meta = LINK_META[type];
        return (
          <span key={type} className="inline-flex items-center gap-1 font-bold tabular-nums" style={{ color: CHEM_LINK_COLOR[type] }} title={meta.label}>
            <meta.Icon size={13} strokeWidth={2.4} aria-hidden="true" />{count}
            <span className="sr-only"> {meta.label}</span>
          </span>
        );
      })}
    </span>
  );
}

// Uma linha por titular: o essencial fechado (nível, bônus, vínculos por tipo) e, ao tocar, de onde vêm os pontos.
function PlayerRowView({ row, open, onToggle }: { row: PlayerChemistryRow; open: boolean; onToggle: () => void }) {
  const { player, level, multiplier, points, nextLevelAt, outOfPosition, secondary, links } = row;
  // Fora de posição zera a química individual, exceto para Coringa (que ignora a penalidade).
  const zeroed = outOfPosition && !player.coringa;
  const shownLevel = zeroed ? 0 : level;
  const pct = Math.round((multiplier - 1) * 100);
  const hasBonus = pct > 0 && !zeroed;
  const status = zeroed ? { text: 'Fora de posição', tone: 'danger' as const }
    : outOfPosition ? { text: 'Coringa', tone: 'brand' as const }
      : secondary ? { text: '2ª posição · −10%', tone: 'warning' as const } : null;
  const target = nextLevelAt ?? points;
  const panelId = `chem-player-${player.id}`;
  return (
    <li className="overflow-hidden rounded-xl border" style={{ borderColor: open || shownLevel === 3 ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)', background: 'var(--ui-surface-1)' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panelId}
        className="grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ui-focus)]" style={FONT}>
        <ModalPortrait player={player} size={44} />
        <span className="min-w-0">
          <span className="block break-words text-sm font-black leading-tight text-[var(--ui-text)]">{player.shortName}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[var(--ui-text-muted)]">
            <LevelPips level={shownLevel} />
            <span>{POS_PT[player.position] ?? player.position}</span>
            <LinkCounts links={links} />
          </span>
          {status ? <Badge tone={status.tone} className="mt-1.5">{status.text}</Badge> : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-right">
            <span className="block text-lg leading-none tabular-nums" style={{ color: hasBonus ? 'var(--ui-success)' : 'var(--ui-text-faint)', ...DISPLAY }}>{hasBonus ? `+${pct}%` : '0%'}</span>
            <span className="mt-0.5 block text-[11px] tabular-nums text-[var(--ui-text-muted)]">{points} pts</span>
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`text-[var(--ui-text-faint)] transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 border-t px-3 py-3" style={{ borderColor: 'var(--ui-line-subtle)', background: 'var(--ui-surface-inset)', ...FONT }}>
          {nextLevelAt != null && !zeroed ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px] text-[var(--ui-text-muted)]">
                <span>Nível {level + 1}</span>
                <span>faltam <b className="text-[var(--ui-text-soft)]">{Math.max(0, target - points)}</b> pts</span>
              </div>
              <Progress value={points} max={target} tone="brand" aria-label={`${points} de ${target} pontos para o nível ${level + 1}`} />
            </div>
          ) : null}
          {links.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={`Vínculos de ${player.shortName}`}>
              {links.map(link => <li key={`${link.other.id}-${link.type}`} className="max-w-full"><LinkChip link={link} /></li>)}
            </ul>
          ) : (
            <p className="text-[12px] text-[var(--ui-text-faint)]">Nenhum vínculo com os outros titulares.</p>
          )}
        </div>
      ) : null}
    </li>
  );
}

// O que o grupo tem em comum: o clube, a nação ou, no vínculo de país, os clubes do mesmo país.
function GroupHeading({ group }: { group: ChemistryGroup }) {
  const first = group.members[0];
  if (group.type === 'nation') return <><NationFlag nation={first.nation} size={16} /><span className="min-w-0 break-words">{first.nation}</span></>;
  if (group.type === 'club') return <><ClubCrest club={first.club} size={22} /><span className="min-w-0 break-words">{first.club}</span></>;
  const clubs = Array.from(new Set(group.members.map(member => member.club)));
  return <span className="flex flex-wrap items-center gap-1.5">{clubs.map(club => <ClubCrest key={club} club={club} size={22} />)}</span>;
}

function GroupCard({ group }: { group: ChemistryGroup }) {
  const color = CHEM_LINK_COLOR[group.type];
  return (
    <li className="rounded-xl border p-3" style={{ borderColor: 'var(--ui-line-subtle)', background: 'var(--ui-surface-1)', ...FONT }}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-black leading-tight text-[var(--ui-text)]"><GroupHeading group={group} /></span>
        <span className="shrink-0 text-right text-[12px] leading-tight text-[var(--ui-text-muted)]">
          <b className="block text-sm tabular-nums" style={{ color }}>+{group.points} por dupla</b>
          {group.pairs} {group.pairs === 1 ? 'dupla' : 'duplas'}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-x-2 gap-y-3">
        {group.members.map(member => (
          <li key={member.id} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <ModalPortrait player={member} size={40} />
            <span className="max-w-full break-words text-[12px] font-bold leading-tight text-[var(--ui-text-soft)]">{member.shortName}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

// As conexões juntas pelo que as cartas têm em comum: seis brasileiros são um grupo, não quinze duplas.
function ConnectionsPanel({ summary }: { summary: TeamChemistrySummary }) {
  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-3 gap-2">
        {LINK_ORDER.map(type => {
          const meta = LINK_META[type];
          const color = CHEM_LINK_COLOR[type];
          return (
            <li key={type} className="rounded-xl border px-2.5 py-2.5 text-center" style={{ borderColor: `${color}55`, background: `${color}12`, ...FONT }}>
              <meta.Icon size={18} strokeWidth={2.2} aria-hidden="true" className="mx-auto" style={{ color }} />
              <div className="mt-1 text-2xl leading-none tabular-nums text-[var(--ui-text)]" style={DISPLAY}>{summary.linkCounts[type]}</div>
              <div className="mt-1 text-[11px] font-black uppercase leading-tight tracking-wide-caps text-[var(--ui-text-muted)]">{meta.short}</div>
              <div className="text-[12px] font-bold tabular-nums" style={{ color }}>+{meta.points}</div>
            </li>
          );
        })}
      </ul>
      {LINK_ORDER.map(type => {
        const groups = groupChemistryPairs(summary.pairs, type);
        if (groups.length === 0) return null;
        return (
          <section key={type} aria-label={LINK_META[type].label}>
            <h3 className={`${LABEL} mb-2`} style={FONT}>{LINK_META[type].label}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {groups.map(group => <GroupCard key={group.members[0].id} group={group} />)}
            </ul>
          </section>
        );
      })}
      {summary.pairs.length === 0 ? <p className="text-[13px] text-[var(--ui-text-muted)]" style={FONT}>Nenhum titular tem vínculo com outro.</p> : null}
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
    case 'paciente': return starters.filter(p => p.paciente);
    case 'forasteiro': return starters.filter(p => p.forasteiro);
    case 'fominha': return starters.filter(p => p.fominha);
    default: return [];
  }
}

const PANEL_TITLE = 'text-[var(--ui-text)]';
const BASE_COLOR = 'var(--ui-brand-strong)';
const COACH_COLOR = 'var(--ui-info)';
const TRAIT_COLOR = 'var(--ui-success)';
const PENALTY_COLOR = 'var(--ui-caution)';

// Uma linha da conta: a cor que ela tem na barra, o ícone, o que é, quem dá (rostos) e o valor.
function CompositionRowView({ color, icon, label, detail, holders, value }: {
  color: string; icon: React.ReactNode; label: string; detail?: React.ReactNode; holders?: Player[]; value: number;
}) {
  const positive = value >= 0;
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg border" style={{ borderColor: 'var(--ui-line-subtle)', background: 'var(--ui-surface-inset)' }}>
        {icon}
        <span aria-hidden="true" className="absolute -left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full" style={{ background: color }} />
      </span>
      <div className="min-w-0" style={FONT}>
        <div className="text-[13px] font-bold leading-tight text-[var(--ui-text)]">{label}</div>
        {detail ? <div className="mt-0.5 text-[12px] leading-snug text-[var(--ui-text-muted)]">{detail}</div> : null}
        {holders && holders.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {holders.slice(0, 6).map(p => <ModalPortrait key={p.id} player={p} size={26} />)}
          </div>
        ) : null}
      </div>
      <span className="shrink-0 text-xl leading-none tabular-nums" style={{ color: positive ? 'var(--ui-text)' : PENALTY_COLOR, ...DISPLAY }}>
        {positive ? `+${value}` : `−${Math.abs(value)}`}
      </span>
    </li>
  );
}

// De onde vem a química geral: os pontos dos titulares são a base e cada efeito de equipe soma ou tira.
// A barra é inteira feita do que soma (não é uma escala de 0 a 100): cada parte ocupa a fatia do seu valor.
// O motor não deixa a química ficar abaixo de zero.
function CompositionPanel({ starters, reserves, coachName, basePoints, bonuses, total }: {
  starters: Player[]; reserves: Player[]; coachName?: string; basePoints: number; bonuses: ChemistryBonuses; total: number;
}) {
  const maxPoints = starters.length * CHEMISTRY_MAX_POINTS_PER_PLAYER;
  const effects = TEAM_BONUS_LINES
    .map(line => ({ line, value: line.negative ? -bonuses[line.key] : bonuses[line.key] }))
    .filter(item => item.value !== 0)
    .map(item => ({ ...item, color: item.line.trait
      ? TEAM_TRAIT_COLORS[item.line.trait] ?? (item.line.key === 'maestria' ? BASE_COLOR : TRAIT_COLOR)
      : item.line.key === 'coachFormation' ? COACH_COLOR : TRAIT_COLOR }));
  const sum = basePoints + effects.reduce((acc, item) => acc + item.value, 0);
  const clamp = total - sum;
  const gains = [{ key: 'base', value: basePoints, color: BASE_COLOR }, ...effects.filter(item => item.value > 0).map(item => ({ key: item.line.key as string, value: item.value, color: item.color }))];
  const lost = effects.filter(item => item.value < 0).reduce((acc, item) => acc - item.value, 0);
  const scale = Math.max(1, gains.reduce((acc, part) => acc + part.value, 0));

  return (
    <Panel density="compact">
      <PanelHeader className="mb-3 flex items-center justify-between gap-3">
        <PanelTitle className={PANEL_TITLE} style={FONT}>De onde vem</PanelTitle>
        <span className="text-2xl leading-none tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>{total}</span>
      </PanelHeader>
      <PanelBody>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]" role="img"
          aria-label={`Química geral ${total}: ${basePoints} dos titulares${effects.map(({ line, value }) => `, ${value > 0 ? 'mais' : 'menos'} ${Math.abs(value)} de ${line.label}`).join('')}`}>
          {gains.map(part => (
            <span key={part.key} className="h-full" style={{ width: `${(part.value / scale) * 100}%`, background: part.color }} />
          ))}
        </div>
        {lost > 0 ? (
          <p className="mt-1.5 text-[12px] text-[var(--ui-text-muted)]" style={FONT}>
            A barra mostra o que soma. As penalidades tiram <b style={{ color: PENALTY_COLOR }}>{lost}</b> depois.
          </p>
        ) : null}

        <ul className="mt-1 divide-y divide-[var(--ui-line-subtle)]">
          <CompositionRowView
            color={BASE_COLOR}
            icon={<Layers size={18} strokeWidth={2.2} aria-hidden="true" style={{ color: BASE_COLOR }} />}
            label="Pontos dos titulares"
            detail={<><b className="text-[var(--ui-text-soft)]">{basePoints}</b> de {maxPoints} possíveis, até {CHEMISTRY_MAX_POINTS_PER_PLAYER} por titular</>}
            value={basePoints}
          />
          {effects.map(({ line, value, color }) => {
            const holders = holdersOf(line.key, starters, reserves);
            const detail = line.key === 'coachFormation' ? coachName : holders.length ? holders.map(p => p.shortName).join(', ') : line.key === 'maestria' ? 'Efeito da maestria tática' : undefined;
            return (
              <CompositionRowView
                key={line.key}
                color={color}
                icon={line.key === 'coachFormation'
                  ? <GraduationCap size={18} strokeWidth={2.2} aria-hidden="true" style={{ color }} />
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
              color="var(--ui-text-muted)"
              icon={<Layers size={18} strokeWidth={2.2} aria-hidden="true" style={{ color: 'var(--ui-text-muted)' }} />}
              label="Ajuste para não ficar abaixo de zero"
              value={clamp}
            />
          ) : null}
        </ul>
      </PanelBody>
    </Panel>
  );
}

// O que cada faixa dá a todos os titulares: a ativa em destaque, as já passadas marcadas, as próximas apagadas.
function TierLadder({ total }: { total: number }) {
  const active = currentTier(total);
  return (
    <Panel density="compact">
      <PanelHeader className="mb-3"><PanelTitle className={PANEL_TITLE} style={FONT}>Bônus por faixa</PanelTitle></PanelHeader>
      <PanelBody>
        <ol className="space-y-1.5">
          {TIER_MARKS.map(tier => {
            const bonus = getChemistryBonus(tier);
            const isActive = active === tier;
            const reached = total >= tier;
            return (
              <li key={tier} aria-current={isActive ? 'true' : undefined}
                className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border px-3 py-2.5"
                style={{ borderColor: isActive ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)', background: isActive ? 'var(--ui-brand-soft)' : 'var(--ui-surface-inset)', opacity: reached ? 1 : 0.62, ...FONT }}>
                <span className="text-2xl leading-none tabular-nums" style={{ color: reached ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)', ...DISPLAY }}>{tier}+</span>
                <span className="grid grid-cols-3 gap-x-2 text-[13px] text-[var(--ui-text-muted)]">
                  {[['Passe', bonus.passing], ['Ritmo', bonus.pace], ['Todos', bonus.special]].map(([label, value]) => (
                    <span key={label} className="whitespace-nowrap">{label} <b className="tabular-nums text-[var(--ui-text)]">+{value}</b></span>
                  ))}
                </span>
                {isActive ? <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-brand-strong)] text-[var(--ui-brand-ink)]" role="img" aria-label="Faixa ativa"><Check size={13} strokeWidth={3.2} aria-hidden="true" /></span>
                  : reached ? <Check size={16} strokeWidth={2.6} aria-label="Faixa superada" className="text-[var(--ui-success)]" />
                    : <Lock size={15} strokeWidth={2.2} aria-label="Faixa não alcançada" className="text-[var(--ui-text-faint)]" />}
              </li>
            );
          })}
        </ol>
      </PanelBody>
    </Panel>
  );
}

function RulesPanel({ total }: { total: number }) {
  const steps = [
    { n: 1, title: 'Vínculo mais forte por dupla', body: 'Duas cartas se conectam pelo vínculo mais forte entre elas. Cada dupla conta uma vez.' },
    { n: 2, title: 'Soma de pontos por titular', body: 'Cada titular soma os pontos de todos os colegas. A cada 3 pontos, sobe um nível (máximo 3).' },
    { n: 3, title: 'Efeito nos atributos', body: 'Cada nível dá +5% em todos os atributos. Fora de posição zera a química individual. Na 2ª posição ela continua, com −10%. O Coringa ignora a penalidade.' },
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


      <TierLadder total={total} />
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
  const maxLevelCount = summary.rows.filter(row => (row.outOfPosition && !row.player.coringa ? 0 : row.level) === 3).length;
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);

  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      closeLabel="Fechar química do time"
      title="Química do time"
    >
      <div>
        {/* O número, a faixa e o bônus global. As abas abaixo mostram os detalhes. */}
        <Panel tone="accent">
          <PanelBody>
            <div className="flex items-center gap-4">
              <span className="text-7xl leading-[0.8] tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>{total}</span>
              <div className="min-w-0 flex-1">
                <div className={`${LABEL} uppercase`} style={FONT}>Química geral</div>
                <Badge tone={tier ? 'brand' : 'default'} className="mt-1.5">{tier ? `Faixa ${tier}+` : 'Sem bônus'}</Badge>
              </div>
            </div>

            <div className="relative mt-5">
              <Progress value={total} max={100} tone="brand" aria-label={`Química geral ${total} de 100`} />
              {TIER_MARKS.map(mark => (
                <span key={mark} aria-hidden="true" className="absolute -top-1.5 h-4 w-0.5 rounded-full" style={{ left: `${mark}%`, transform: 'translateX(-50%)', background: total >= mark ? 'var(--ui-brand-ink)' : 'var(--ui-text-muted)' }} />
              ))}
            </div>
            <div className="relative mt-2 h-4" aria-hidden="true">
              {TIER_MARKS.map(mark => (
                <span key={mark} className="absolute top-0 -translate-x-1/2 text-[12px] font-black tabular-nums" style={{ left: `${mark}%`, color: total >= mark ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)', ...FONT }}>{mark}</span>
              ))}
            </div>

            {bonus.special > 0 ? (
              <dl className="mt-4 grid grid-cols-3 gap-2" aria-label="Bônus global de todos os titulares">
                {[
                  { label: 'Passe', value: bonus.passing },
                  { label: 'Ritmo', value: bonus.pace },
                  { label: 'Todos', value: bonus.special },
                ].map(item => (
                  <div key={item.label} className="flex items-baseline justify-between gap-2 rounded-lg border px-3 py-2" style={{ borderColor: 'var(--ui-brand-line)', background: 'var(--ui-brand-soft)' }}>
                    <dt className="text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-muted)]" style={FONT}>{item.label}</dt>
                    <dd className="text-xl leading-none tabular-nums text-[var(--ui-brand-strong)]" style={DISPLAY}>+{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 text-[13px] text-[var(--ui-text-muted)]" style={FONT}>O bônus global começa em <b className="text-[var(--ui-text)]">50</b>.</p>
            )}
          </PanelBody>
        </Panel>

        <Tabs defaultValue="general">
          {/* As abas ficam presas no topo enquanto o conteúdo rola. */}
          <div className="sticky top-[calc(-1*var(--ui-space-4-5))] z-(--ui-z-sticky) -mx-[var(--ui-space-4-5)] bg-[var(--ui-bg-raised)] px-[var(--ui-space-4-5)] pt-2">
            <TabList aria-label="Seções da química do time" className="ui-tabs--equal">
              <Tab value="general">Geral</Tab>
              <Tab value="individual">Titulares</Tab>
              <Tab value="connections">Conexões</Tab>
              <Tab value="rules">Regras</Tab>
            </TabList>
          </div>

          <TabPanel value="general" className="pt-4">
            <CompositionPanel starters={starters} reserves={reserves} coachName={coachName} basePoints={basePoints} bonuses={chemistry.bonuses} total={total} />
          </TabPanel>

          <TabPanel value="individual" className="space-y-3 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span className="text-[13px] text-[var(--ui-text-muted)]" style={FONT}>
                <b className="text-[var(--ui-text)]">{maxLevelCount} de {summary.rows.length}</b> no nível máximo
              </span>
              <AlbumViewSwitch
                label="Ordem dos titulares"
                value={sortBy}
                options={[{ value: 'slot', label: 'Escalação' }, { value: 'level', label: 'Nível' }]}
                onChange={setSortBy}
                className="w-full sm:w-auto sm:min-w-[240px]"
              />
            </div>
            <ul className="grid items-start gap-2 sm:grid-cols-2">
              {playerRows.map(row => (
                <PlayerRowView key={row.player.id} row={row} open={openPlayer === row.player.id}
                  onToggle={() => setOpenPlayer(current => (current === row.player.id ? null : row.player.id))} />
              ))}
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
