// Consulta do jogo: busca, seções e detalhe, tudo lido do índice em shared/game/reference (nada é escrito aqui).
// Regra visual: pessoa vira foto, filosofia vira emblema, característica vira o selo, e todo bloco é um cartão.
// A lista é uma grade de cartões e cada um abre num modal do jogo (GameModal).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { COACHES, FORMATIONS } from '@shared/game/gameData';
import { buildReference, findReferenceEntry, searchReference, type ReferenceBlock, type ReferenceEffect, type ReferenceEntry, type ReferenceLink, type ReferenceSection, type ReferenceSectionId } from '@shared/game/reference';
import { Button, GameModal, IconButton, Input, PageContainer, SectionHeader } from '../../design-system';
import { useMediaQuery } from '../../lib/useMediaQuery';
import CoachMasteryTree from '../game/CoachMasteryTree';
import MiniPitch from '../game/draft/MiniPitch';
import { coachColor } from '../game/coachStyle';
import { GuideIcon } from './GuideIcon';
import { getFormation } from '@shared/game/formationVariants';

const GOLD = 'var(--ui-gold-deep,var(--ui-brand))';
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]';
const SCHOOL_COLOR: Record<string, string> = { posse: '#3B82F6', pressao: '#EF4444', ferrolho: '#8B5CF6', galactica: '#C9A84C', gestao: '#10B981', formacao: '#E879F9', dinastia: '#F97316', verticalidade: '#38BDF8', futebol_arte: '#F0C674', cholismo: '#E45A61' };

/** Cor de destaque: a do selo da característica, a do técnico, a da filosofia ou a da marca. */
const accentOf = (section: ReferenceSectionId, entry: ReferenceEntry) => entry.accent ?? (section === 'tecnicos' ? coachColor(entry.id) : section === 'filosofia' ? SCHOOL_COLOR[entry.id] : undefined) ?? 'var(--ui-brand)';
const tint = (accent: string, percent: number) => `color-mix(in srgb, ${accent} ${percent}%, var(--ui-bg))`;
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

const NUMBER = /([+−-]?\d+(?:[.,]\d+)?(?:%|º|ª)?|×\d+)/g;
/** Destaca os números de um texto de regra. */
function Highlight({ text, color }: { text: string; color: string }) {
  return <>{text.split(NUMBER).map((part, index) => (index % 2 ? <strong key={index} className="font-semibold" style={{ color }}>{part}</strong> : part))}</>;
}

function PitchGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <rect x="6" y="4" width="36" height="40" rx="2" /><path d="M6 24h36" /><circle cx="24" cy="24" r="6" /><path d="M16 4v7h16V4M16 44v-7h16v7" />
    </svg>
  );
}

/** Ícone solto: arte do jogo, o desenho do campo ou nada. */
function Icon({ icon, size, color }: { icon: string; size: number; color?: string }) {
  if (icon === 'pitch') return <span style={{ color: color ?? 'var(--ui-text-muted)' }}><PitchGlyph size={size} /></span>;
  return <GuideIcon icon={icon} size={size} />;
}

/** A arte de uma entrada: foto (com moldura da cor dele), ícone do jogo ou a inicial. `tall` deixa a foto em retrato. */
function Art({ icon, image, title, accent, size, framed = true, tall = false, soft = false }: { icon?: string; image?: string; title: string; accent: string; size: number; framed?: boolean; tall?: boolean; soft?: boolean }) {
  const height = tall ? Math.round(size * 1.25) : size;
  const shape = soft ? 'rounded-lg border' : 'border-2';
  if (image) {
    return <span className={`block flex-none overflow-hidden ${shape}`} style={{ height, width: size, borderColor: tint(accent, 70), background: tint(accent, 14) }}><img src={image} alt="" aria-hidden="true" draggable={false} decoding="async" className="h-full w-full object-cover object-top" /></span>;
  }
  const inner = icon ? <Icon icon={icon} size={Math.round(size * (framed ? 0.82 : 1))} color={accent} /> : <span aria-hidden="true" className="font-display text-[20px]" style={{ color: accent }}>{title.slice(0, 1)}</span>;
  if (!framed) return <span className="grid flex-none place-items-center" style={{ height, width: size }}>{inner}</span>;
  return <span className={`grid flex-none place-items-center overflow-hidden ${shape}`} style={{ height, width: size, borderColor: tint(accent, 70), background: tint(accent, 14) }}>{inner}</span>;
}

/** A arte que representa uma entrada: foto do técnico, emblema da filosofia, selo da característica, ícone do termo. */
const EntryArt = ({ section, entry, size, tall, prime, soft, framedAlways }: { section: ReferenceSectionId; entry: ReferenceEntry; size: number; tall?: boolean; prime?: boolean; soft?: boolean; framedAlways?: boolean }) =>
  <Art icon={entry.icon} image={prime && entry.primeImage ? entry.primeImage : entry.image} title={entry.title} accent={accentOf(section, entry)} size={size} tall={tall && !!entry.image} framed={framedAlways || section !== 'filosofia'} soft={soft} />;

function Chip({ children, icon, tone }: { children: ReactNode; icon?: string; tone?: 'gold' }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border px-2 py-[3px] text-[11px] font-bold uppercase leading-none tracking-wide" style={tone === 'gold' ? { borderColor: GOLD, color: GOLD } : { borderColor: 'var(--ui-line-subtle)', color: 'var(--ui-text-muted)' }}>
      {icon && <span className="-my-1 grid place-items-center"><Icon icon={icon} size={18} /></span>}{children}
    </span>
  );
}

function Heading({ children, color, count }: { children: ReactNode; color?: string; count?: number }) {
  return (
    <h3 className="m-0 flex items-center gap-2 text-[12px] font-bold uppercase leading-snug tracking-wide text-[var(--ui-text)]">
      <span aria-hidden="true" className="size-1.5 shrink-0 rotate-45" style={{ background: color ?? 'var(--ui-brand)' }} />{children}
      {count !== undefined && <span className="font-game text-[11px] text-[var(--ui-text-faint)]">{count}</span>}
    </h3>
  );
}

/** Links de um bloco: cartões (foto ou emblema, nome e a nota) ou etiquetas pequenas. */
function Links({ links, chips, sections, onOpen }: { links: ReferenceLink[]; chips?: boolean; sections: readonly ReferenceSection[]; onOpen: (link: ReferenceLink) => void }) {
  const items = links.map(link => ({ link, target: findReferenceEntry(sections, link), from: sections.find(item => item.id === link.section) })).filter(item => item.target);
  if (!items.length) return null;
  if (chips) {
    return (
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {items.map(({ link, target }) => (
          <li key={`${link.section}/${link.id}`} className="m-0">
            <button type="button" onClick={() => onOpen(link)} className={`flex min-h-11 items-center gap-2 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] py-1 pl-1.5 pr-3 text-[13px] font-semibold text-[var(--ui-text)] hover:border-[var(--ui-line-strong)] ${FOCUS}`}>
              <EntryArt section={link.section} entry={target!} size={32} soft />{target!.title}
            </button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
      {items.map(({ link, target, from }) => (
        <li key={`${link.section}/${link.id}`} className="m-0">
          <button type="button" onClick={() => onOpen(link)} className={`w-full rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-left hover:border-[var(--ui-line-strong)] ${FOCUS}`}>
            <span className="flex items-center gap-3 p-2.5">
              <EntryArt section={link.section} entry={target!} size={52} tall soft />
              <span className="flex min-w-0 flex-col gap-0.5"><span className="ui-kicker m-0">{from?.title}</span><strong className="truncate text-[14px] font-semibold text-[var(--ui-text)]">{target!.title}</strong>{link.note && <span className="line-clamp-2 text-[12px] leading-snug text-[var(--ui-text-muted)]">{link.note}</span>}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function EntryRow({ section, entry, kicker, onPick }: { section: ReferenceSectionId; entry: ReferenceEntry; kicker?: string; onPick: () => void }) {
  const accent = accentOf(section, entry);
  const buffs = entry.effects?.find(effect => effect.kind === 'base')?.values ?? [];
  const traits = section === 'filosofia' ? entry.blocks.flatMap(block => block.links ?? []).filter(link => link.section === 'caracteristicas') : [];
  return (
    <li className="m-0">
      <button type="button" onClick={onPick} className={`ui-plaque h-full w-full text-left [--tr:10px] [--bl:10px] ${FOCUS}`}>
        <span className="flex items-stretch gap-3 p-2.5">
          {section === 'tecnicos'
            ? <span className="w-[68px] flex-none overflow-hidden border-2" style={{ borderColor: tint(accent, 70), background: tint(accent, 14) }}><img src={entry.image} alt="" aria-hidden="true" draggable={false} decoding="async" className="h-full min-h-[88px] w-full object-cover object-top" /></span>
            : <span className="self-center"><EntryArt section={section} entry={entry} size={60} /></span>}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            {kicker && <span className="ui-kicker m-0">{kicker}</span>}
            <strong className="font-display text-[18px] font-normal uppercase leading-none text-[var(--ui-text)]">{entry.title}</strong>
            {entry.subtitle && <span className="text-[11px] font-bold uppercase leading-none tracking-wide text-[var(--ui-text-faint)]">{entry.subtitle}</span>}
            {buffs.length > 0 && <span className="flex flex-wrap gap-1">{buffs.map(value => <span key={value.label} className="inline-flex items-baseline gap-1 border px-1.5 py-[3px] text-[11px] font-bold leading-none" style={{ borderColor: tint(accent, 60), background: tint(accent, 14), color: 'var(--ui-text)' }}>{value.label}<span className="font-game text-[13px]" style={{ color: accent }}>{signed(value.normal)}</span></span>)}</span>}
            {traits.length > 0 && <span className="flex flex-wrap items-center gap-1">{traits.map(link => <GuideIcon key={link.id} icon={`trait:${link.id}`} size={22} />)}</span>}
            {entry.portraits && entry.portraits.length > 0 && <span className="flex flex-wrap items-center gap-x-3 gap-y-1">{entry.portraits.map(person => <span key={person.name} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ui-text)]"><img src={person.image} alt="" aria-hidden="true" draggable={false} className="size-6 rounded-full border border-[var(--ui-line)] object-cover object-top" />{person.name}</span>)}</span>}
            {section !== 'filosofia' && <span className="line-clamp-2 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{entry.summary}</span>}
            {entry.tags && entry.tags.length > 0 && <span className="flex flex-wrap gap-1">{entry.tags.map(tag => <Chip key={tag.label} icon={tag.icon}>{tag.label}</Chip>)}</span>}
          </span>
        </span>
      </button>
    </li>
  );
}

function StatTile({ value, label, prime, mode }: { value: number; label: string; prime?: number; mode: boolean }) {
  const boosted = prime !== undefined && prime !== value;
  const shown = mode && prime !== undefined ? prime : value;
  return (
    <div className="flex min-w-[88px] flex-1 flex-col rounded-lg border bg-[var(--ui-surface-1)] px-3 py-2" style={{ borderColor: mode && boosted ? GOLD : 'var(--ui-line-subtle)' }}>
      <span className="ui-kicker m-0">{label}</span>
      <span className="font-game text-[28px] leading-none" style={{ color: mode && boosted ? GOLD : 'var(--ui-text)' }}>{signed(shown)}</span>
      {boosted && <span className="mt-1 text-[11px] leading-none text-[var(--ui-text-muted)]">{mode ? `sem Prime ${signed(value)}` : <>Prime <span style={{ color: GOLD }}>{signed(prime)}</span></>}</span>}
    </div>
  );
}

function EffectCard({ effect, prime, accent }: { effect: ReferenceEffect; prime: boolean; accent: string }) {
  const special = effect.kind === 'special';
  return (
    <section className={CARD}>
      <header className="flex items-start justify-between gap-3">
        <strong className="text-[15px] font-semibold leading-snug text-[var(--ui-text)]">{effect.title}</strong>
        <Chip tone={special ? 'gold' : undefined}>{special ? 'Habilidade' : 'Sempre'}</Chip>
      </header>
      <dl className="m-0 grid grid-cols-2 gap-3">
        {[['Quando', effect.when], ['Quem recebe', effect.who]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="ui-kicker m-0">{label}</dt><dd className="m-0 mt-0.5 text-[13px] leading-snug text-[var(--ui-text)]">{value}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">{effect.values.map(value => <StatTile key={value.label} label={value.label} value={value.normal} prime={value.prime} mode={prime} />)}</div>
      {(prime ? effect.primeText || effect.text : effect.text) && <p className="m-0 text-[14px] leading-relaxed text-[var(--ui-text-soft,var(--ui-text))]"><Highlight text={prime ? effect.primeText || effect.text : effect.text} color={prime ? GOLD : accent} /></p>}
    </section>
  );
}

/** Normal ou Prime: troca a foto, os valores e liga a Assinatura. */
function PrimeSwitch({ prime, onChange }: { prime: boolean; onChange: (prime: boolean) => void }) {
  return (
    <div role="group" aria-label="Versão do técnico" className="flex w-full overflow-hidden rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
      {[false, true].map(value => (
        <button key={String(value)} type="button" aria-pressed={prime === value} onClick={() => onChange(value)}
          className={`flex h-11 flex-1 items-center justify-center gap-1.5 px-3 text-[12px] font-bold uppercase tracking-wide ${FOCUS} ${prime === value ? 'text-[var(--ui-bg)]' : 'text-[var(--ui-text-muted)]'}`}
          style={prime === value ? { background: value ? GOLD : 'var(--ui-text-muted)' } : undefined}>
          {value ? 'Prime' : 'Normal'}
        </button>
      ))}
    </div>
  );
}

function Facts({ entry, accent }: { entry: ReferenceEntry; accent: string }) {
  const formation = entry.formation ? getFormation(entry.formation) : undefined;
  if (!formation) return null;
  return (
    <div>
      {formation && (
        <div className="flex items-center gap-3 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-3">
          <MiniPitch formation={formation} players={[]} width={84} />
          <div className="min-w-0"><p className="ui-kicker m-0">Formação preferida</p><p className="font-display m-0 text-[28px] leading-none text-[var(--ui-text)]">{formation.name}</p>{entry.formationNote && <p className="m-0 mt-1.5 text-[13px] leading-snug" style={{ color: accent }}><Highlight text={entry.formationNote} color={accent} /></p>}</div>
        </div>
      )}
    </div>
  );
}

/** Linhas de regra: uma só vira parágrafo, várias viram lista com losangos, todas no mesmo tamanho (números em destaque). */
function Lines({ lines, color }: { lines: string[]; color: string }) {
  const text = 'text-[14px] leading-relaxed text-[var(--ui-text-soft,var(--ui-text))]';
  if (lines.length === 1) return <p className={`m-0 ${text}`}><Highlight text={lines[0]} color={color} /></p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {lines.map((line, index) => <li key={`${index}-${line}`} className={`m-0 flex gap-2.5 ${text}`}><span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rotate-45" style={{ background: color }} /><span><Highlight text={line} color={color} /></span></li>)}
    </ul>
  );
}

const CARD = 'flex flex-col gap-3 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-3';

/** Seção do modal: título com um filete e, embaixo, só cartões. */
function Section({ title, color, count, badge, dim, children }: { title: string; color?: string; count?: number; badge?: ReactNode; dim?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 transition-opacity" style={{ opacity: dim ? 0.6 : 1 }}>
      <header className="flex items-center gap-3 border-b border-[var(--ui-line-subtle)] pb-2">
        <Heading color={color} count={count}>{title}</Heading>
        {badge && <span className="ml-auto">{badge}</span>}
      </header>
      {children}
    </section>
  );
}

/** Uma seção vinda dos dados: as linhas num cartão (dourado no Prime) e os links com foto ou emblema. */
function BlockSection({ block, accent, dim, badge, sections, onOpen }: { block: ReferenceBlock; accent: string; dim: boolean; badge?: ReactNode; sections: readonly ReferenceSection[]; onOpen: (link: ReferenceLink) => void }) {
  const prime = block.tone === 'prime';
  const color = prime ? GOLD : accent;
  const links = block.links && <Links links={block.links} chips={block.chips} sections={sections} onOpen={onOpen} />;
  return (
    <Section title={block.heading ?? ''} color={color} badge={badge} dim={dim}>
      {block.lines.length > 0 && (
        <div className={CARD} style={prime ? { borderColor: GOLD, background: tint('#C9A84C', 8) } : undefined}>
          <Lines lines={block.lines} color={color} />
          {prime && links}
        </div>
      )}
      {!prime && links}
    </Section>
  );
}

function Detail({ section, entry, sections, onOpen }: { section: ReferenceSectionId; entry: ReferenceEntry; sections: readonly ReferenceSection[]; onOpen: (link: ReferenceLink) => void }) {
  const accent = accentOf(section, entry);
  const [prime, setPrime] = useState(false);
  const school = section === 'filosofia';
  const coach = section === 'tecnicos';
  const schoolCoach = school ? COACHES.find(item => item.school === entry.id) : undefined;
  const top = useRef<HTMLDivElement>(null);
  // Abrir outro item pelos links começa lá no alto do modal.
  useEffect(() => { top.current?.closest('.ui-modal__body')?.scrollTo({ top: 0 }); }, []);
  const blocks = entry.blocks.map((block, index) => {
    const primeBlock = block.tone === 'prime';
    return <BlockSection key={index} block={block} accent={accent} dim={primeBlock && !prime && !!entry.effects} badge={primeBlock && entry.effects && !prime ? <Chip>Liga com o Prime</Chip> : undefined} sections={sections} onOpen={onOpen} />;
  });
  return (
    <div ref={top} className="flex flex-col gap-6">
      {!school && (
        <div className="flex flex-col gap-4 rounded-lg border p-4" style={{ borderColor: tint(accent, 45), background: tint(accent, 8) }}>
          <div className="flex gap-4">
            <EntryArt section={section} entry={entry} size={coach ? 104 : 88} tall={coach} prime={prime} soft framedAlways />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {entry.tags && entry.tags.length > 0 && section !== 'caracteristicas' && (
                <span className="flex flex-wrap items-center gap-1.5">
                                    {entry.tags.map(tag => <Chip key={tag.label} icon={tag.icon}>{tag.label}</Chip>)}
                </span>
              )}
              <p className="m-0 text-[15px] leading-relaxed text-[var(--ui-text)]"><Highlight text={entry.summary} color={accent} /></p>
            </div>
          </div>
          {entry.effects && entry.effects.length > 0 && <PrimeSwitch prime={prime} onChange={setPrime} />}
        </div>
      )}
      {entry.effects && entry.effects.length > 0 && (
        <Section title="Bônus para o time" color={accent} badge={prime ? <Chip tone="gold">Prime ligado</Chip> : undefined}>
          {entry.effects.map((effect, index) => <EffectCard key={`${effect.title}-${index}`} effect={effect} prime={prime} accent={accent} />)}
        </Section>
      )}
      {coach && entry.formation && <Section title="Formação" color={accent}><Facts entry={entry} accent={accent} /></Section>}
      {schoolCoach && (
        <Section title="A árvore" color={accent}>
          <p className="m-0 text-[13px] leading-snug text-[var(--ui-text-muted)]">Toque em um nó para ver o efeito. Cada linha tem 3 nós, os losangos ligam duas linhas e o centro fecha a árvore.</p>
          <CoachMasteryTree inline coach={schoolCoach} open onOpenChange={() => undefined} />
        </Section>
      )}
      {blocks}
      {entry.links.length > 0 && (
        <Section title="Veja também">
          <Links links={entry.links} sections={sections} onOpen={onOpen} />
        </Section>
      )}
    </div>
  );
}

const PAGE_SIZE = 12;

/** O corpo do Guia: a Consulta do jogo (busca, seções e lista). Cada item abre num modal, e os links de dentro dele empilham (o botão de voltar desfaz). `intro` entra no topo (a partida de treino). */
export default function ReferenceView({ intro, initialSection }: { intro?: ReactNode; initialSection?: ReferenceSectionId }) {
  const sections = useMemo(buildReference, []);
  const [sectionId, setSectionId] = useState(initialSection ?? sections[0].id);
  const [trail, setTrail] = useState<ReferenceLink[]>([]);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const wide = useMediaQuery('(min-width: 1280px)');

  const searching = query.trim().length > 0;
  const hits = useMemo(() => searchReference(sections, query), [sections, query]);
  const section = sections.find(item => item.id === sectionId) ?? sections[0];
  const allRows = searching
    ? hits.map(hit => ({ section: hit.section, entry: hit.entry, kicker: sections.find(item => item.id === hit.section)?.title }))
    : section.entries.map(entry => ({ section: section.id, entry, kicker: undefined }));
  // Só no celular e fora da busca: seções longas mostram um pedaço e o botão "Mostrar mais".
  const paged = !wide && !searching && expanded !== section.id && allRows.length > PAGE_SIZE;
  const rows = paged ? allRows.slice(0, PAGE_SIZE) : allRows;
  const current = trail[trail.length - 1];
  const entry = current ? findReferenceEntry(sections, current) : undefined;

  return (
    <PageContainer narrow className="xl:max-w-none">
      <SectionHeader title="Guia" description={intro ? 'Aprenda jogando na partida de treino e consulte informações do jogo quando precisar.' : 'Consulte técnicos, filosofias e características especiais do jogo. Os dados vêm das próprias regras e se atualizam sozinhos.'} />
      {intro && (
        <>
          <div className="mb-6">{intro}</div>
          <h2 className="font-display m-0 text-[22px] font-normal uppercase leading-none text-[var(--ui-text)]">Consulta</h2>
          <p className="m-0 mb-3 mt-1 text-[13px] leading-snug text-[var(--ui-text-muted)]">Técnicos, filosofias e características especiais, sem abrir uma partida. Os dados vêm das próprias regras e se atualizam sozinhos.</p>
        </>
      )}
      <label className="relative mb-3 block">
        <span className="sr-only">Buscar na consulta</span>
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
        <Input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="Buscar técnico, característica, filosofia ou amuleto" autoComplete="off" className="pl-10" />
      </label>
      <nav aria-label="Seções" role="tablist" className={`mb-4 flex overflow-x-auto border-b border-[var(--ui-border)] [scrollbar-width:none] ${searching ? 'hidden' : ''}`}>
        {sections.map(item => {
          const on = item.id === section.id;
          return (
            <button key={item.id} type="button" role="tab" aria-selected={on} onClick={event => { setSectionId(item.id); event.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}
              // O nome quebra entre palavras e cada aba nunca fica mais estreita que a palavra mais longa. A barra rola se ainda não couber.
              className={`-mb-px flex min-h-12 flex-auto flex-col items-center justify-center gap-0.5 border-b-2 px-1.5 py-2.5 sm:px-3 text-center transition-colors ${on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]/10' : 'border-transparent hover:bg-white/5'} ${FOCUS}`}>
              <strong className={`text-[11px] sm:text-[13px] font-bold uppercase leading-tight sm:tracking-wide ${on ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>{item.title}</strong>
              <span className="font-game text-[12px] text-[var(--ui-text-faint)]">{item.entries.length}</span>
            </button>
          );
        })}
      </nav>
      {searching && rows.length === 0 && <p className="m-0 text-[13px] text-[var(--ui-text-muted)]">Nada encontrado. Tente outro nome ou termo.</p>}
      <ul className={`m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3 ${paged ? '' : 'pb-28'}`}>
        {rows.map(row => <EntryRow key={`${row.section}/${row.entry.id}`} section={row.section} entry={row.entry} kicker={row.kicker} onPick={() => setTrail([{ section: row.section, id: row.entry.id }])} />)}
      </ul>
      {paged && <Button block className="mb-28 mt-2" onClick={() => setExpanded(section.id)}>Mostrar mais ({allRows.length - PAGE_SIZE})</Button>}
      <GameModal
        open={!!entry} onOpenChange={next => { if (!next) setTrail([]); }} size="wide" closeLabel="Fechar consulta"
        title={entry?.title}
        headerExtra={trail.length > 1 ? <IconButton label="Voltar" onClick={() => setTrail(items => items.slice(0, -1))}><ArrowLeft size={20} strokeWidth={2} aria-hidden="true" /></IconButton> : undefined}
      >
        {entry && current && <Detail key={`${current.section}/${current.id}`} section={current.section} entry={entry} sections={sections} onOpen={link => setTrail(items => [...items, link])} />}
      </GameModal>
    </PageContainer>
  );
}
