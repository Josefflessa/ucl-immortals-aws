// Consulta do jogo: busca, seções e detalhe, tudo lido do índice em shared/game/reference (nada é escrito aqui).
// Celular: lista e detalhe se alternam. PC (xl): lista à esquerda e detalhe à direita.
import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { buildReference, findReferenceEntry, searchReference, type ReferenceEntry, type ReferenceLink, type ReferenceSection, type ReferenceSectionId } from '@shared/game/reference';
import { Input, PageContainer, SectionHeader } from '../../design-system';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { coachColor } from '../game/coachStyle';
import { GuideIcon } from './GuideFigures';

const GOLD = 'var(--ui-gold-deep,var(--ui-brand))';
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]';

/** Cor de destaque: a do selo da característica, a do técnico, ou a da marca. */
const accentOf = (section: ReferenceSectionId, entry: ReferenceEntry) => entry.accent ?? (section === 'tecnicos' ? coachColor(entry.id) : 'var(--ui-brand)');
const tint = (accent: string, percent: number) => `color-mix(in srgb, ${accent} ${percent}%, var(--ui-bg))`;

function Art({ entry, accent, size }: { entry: ReferenceEntry; accent: string; size: number }) {
  return (
    <span className="grid flex-none place-items-center overflow-hidden border-2" style={{ height: size, width: size, borderColor: tint(accent, 70), background: tint(accent, 14) }}>
      {entry.image
        ? <img src={entry.image} alt="" aria-hidden="true" draggable={false} decoding="async" className="h-full w-full object-cover object-top" />
        : entry.icon
          ? <GuideIcon icon={entry.icon} size={Math.round(size * 0.8)} />
          : <span aria-hidden="true" className="font-display text-[20px]" style={{ color: accent }}>{entry.title.slice(0, 1)}</span>}
    </span>
  );
}

function Tags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return <span className="flex flex-wrap gap-1">{tags.map(tag => <span key={tag} className="border border-[var(--ui-line-subtle)] px-1.5 py-[2px] text-[10px] font-bold uppercase leading-none tracking-wide text-[var(--ui-text-muted)]">{tag}</span>)}</span>;
}

function EntryRow({ section, entry, kicker, active, onPick }: { section: ReferenceSectionId; entry: ReferenceEntry; kicker?: string; active: boolean; onPick: () => void }) {
  const accent = accentOf(section, entry);
  return (
    <li className="m-0">
      <button type="button" onClick={onPick} aria-current={active ? 'true' : undefined} className={`ui-plaque w-full [--tr:10px] [--bl:10px] ${active ? 'ui-plaque--gold' : ''} ${FOCUS}`}>
        <span className="flex items-center gap-3 p-2.5">
          <Art entry={entry} accent={accent} size={56} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {kicker && <span className="ui-kicker m-0">{kicker}</span>}
            <strong className="font-display text-[17px] font-normal uppercase leading-none text-[var(--ui-text)]">{entry.title}</strong>
            <Tags tags={entry.tags} />
            <span className="line-clamp-2 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{entry.summary}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

function Heading({ children, color }: { children: string; color?: string }) {
  return (
    <h3 className="m-0 flex items-center gap-2 text-[12px] font-bold uppercase leading-snug tracking-wide text-[var(--ui-text)]">
      <span aria-hidden="true" className="size-1.5 shrink-0 rotate-45" style={{ background: color ?? 'var(--ui-brand)' }} />{children}
    </h3>
  );
}

function Detail({ section, entry, sections, onOpen, onBack }: { section: ReferenceSectionId; entry: ReferenceEntry; sections: readonly ReferenceSection[]; onOpen: (link: ReferenceLink) => void; onBack: () => void }) {
  const accent = accentOf(section, entry);
  const related = entry.links.map(link => ({ link, target: findReferenceEntry(sections, link), from: sections.find(item => item.id === link.section) })).filter(item => item.target);
  return (
    <article className="ui-plaque ui-plaque--gold [--tr:16px] [--bl:16px]">
      <button type="button" onClick={onBack} className={`m-2 -mb-1 flex h-11 items-center gap-1.5 px-2 text-[12px] font-bold uppercase tracking-wide text-[var(--ui-text-muted)] xl:hidden ${FOCUS}`}>
        <ArrowLeft size={16} aria-hidden="true" />Voltar
      </button>
      <header className="flex items-start gap-4 border-t-[3px] p-4" style={{ borderColor: accent, background: tint(accent, 9) }}>
        <Art entry={entry} accent={accent} size={88} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="font-display m-0 text-[clamp(24px,5vw,32px)] font-normal uppercase leading-[0.98] text-[var(--ui-text)]">{entry.title}</h2>
          <Tags tags={entry.tags} />
        </div>
      </header>
      <div className="flex flex-col gap-5 p-4">
        <p className="m-0 text-[15px] leading-relaxed text-[var(--ui-text)]">{entry.summary}</p>
        {entry.facts.length > 0 && (
          <dl className="m-0 grid grid-cols-2 gap-2 lg:grid-cols-3">
            {entry.facts.map(fact => (
              <div key={fact.label} className={`min-w-0 border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset,var(--ui-bg))] px-3 py-2 ${fact.value.length > 34 ? 'col-span-2 lg:col-span-3' : ''}`}>
                <dt className="ui-kicker m-0">{fact.label}</dt>
                <dd className="m-0 mt-0.5 text-[13.5px] font-semibold leading-snug text-[var(--ui-text)]">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {entry.blocks.map((block, index) => {
          const prime = block.tone === 'prime';
          return (
            <section key={index} className="flex flex-col gap-2 border-l-2 py-1 pl-3" style={prime ? { borderColor: GOLD, background: tint('#C9A84C', 8) } : { borderColor: 'var(--ui-line-subtle)' }}>
              {block.heading && <Heading color={prime ? GOLD : undefined}>{block.heading}</Heading>}
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {block.lines.map(line => <li key={line} className="m-0 text-[13.5px] leading-relaxed text-[var(--ui-text-muted)]">{line}</li>)}
              </ul>
            </section>
          );
        })}
        {related.length > 0 && (
          <section className="flex flex-col gap-2 border-t border-[var(--ui-line-subtle)] pt-4">
            <Heading>Veja também</Heading>
            <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
              {related.map(({ link, target, from }) => (
                <li key={`${link.section}/${link.id}`} className="m-0">
                  <button type="button" onClick={() => onOpen(link)} className={`ui-plaque w-full [--tr:8px] [--bl:8px] ${FOCUS}`}>
                    <span className="flex items-center gap-2.5 p-2">
                      <Art entry={target!} accent={accentOf(link.section, target!)} size={40} />
                      <span className="flex min-w-0 flex-col gap-0.5"><span className="ui-kicker m-0">{from?.title}</span><strong className="truncate text-[13.5px] font-semibold text-[var(--ui-text)]">{target!.title}</strong></span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

export default function ReferenceView() {
  const sections = useMemo(buildReference, []);
  const [sectionId, setSectionId] = useState(sections[0].id);
  const [picked, setPicked] = useState<ReferenceLink | null>(null);
  const [query, setQuery] = useState('');
  const wide = useMediaQuery('(min-width: 1280px)');

  const searching = query.trim().length > 0;
  const hits = useMemo(() => searchReference(sections, query), [sections, query]);
  const section = sections.find(item => item.id === sectionId) ?? sections[0];
  const rows = searching
    ? hits.map(hit => ({ section: hit.section, entry: hit.entry, kicker: sections.find(item => item.id === hit.section)?.title }))
    : section.entries.map(entry => ({ section: section.id, entry, kicker: undefined }));
  // No PC o detalhe sempre aparece (o primeiro item, se nada foi escolhido). No celular só depois do toque.
  const detail = picked ? findReferenceEntry(sections, picked) : undefined;
  const first = rows[0];
  const shown = detail && picked ? { section: picked.section, entry: detail } : wide && first ? { section: first.section, entry: first.entry } : undefined;
  const open = (link: ReferenceLink) => { setSectionId(link.section); setPicked(link); setQuery(''); window.scrollTo({ top: 0 }); };

  return (
    <PageContainer narrow className="xl:max-w-none">
      <SectionHeader title="Consulta" description="Tudo o que o jogo tem, sem precisar abrir uma partida. Os números vêm das próprias regras e acompanham qualquer mudança." />
      <label className="relative mb-3 block">
        <span className="sr-only">Buscar na consulta</span>
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
        <Input type="search" value={query} onChange={event => { setQuery(event.currentTarget.value); setPicked(null); }} placeholder="Buscar técnico, característica, filosofia ou termo" autoComplete="off" className="pl-10" />
      </label>
      <nav aria-label="Seções" className={`-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] ${searching ? 'hidden' : ''} ${picked ? 'hidden xl:flex' : ''}`}>
        {sections.map(item => (
          <button key={item.id} type="button" aria-current={item.id === section.id ? 'true' : undefined} onClick={() => { setSectionId(item.id); setPicked(null); }}
            className={`flex h-11 flex-none items-center gap-1.5 border-2 px-3 text-[12px] font-bold uppercase tracking-wide ${FOCUS} ${item.id === section.id ? 'border-[var(--ui-brand)] text-[var(--ui-text)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]'}`}>
            {item.title}<span className="font-game text-[11px] text-[var(--ui-text-faint)]">{item.entries.length}</span>
          </button>
        ))}
      </nav>
      <div className="xl:grid xl:grid-cols-[400px_minmax(0,1fr)] xl:items-start xl:gap-x-8">
        <div className={`flex flex-col gap-3 ${picked ? 'hidden xl:flex' : ''} xl:max-h-[calc(100vh-200px)] xl:overflow-y-auto xl:pr-1`}>
          {!searching && <p className="m-0 text-[13px] leading-snug text-[var(--ui-text-muted)]">{section.lead}</p>}
          {searching && rows.length === 0 && <p className="m-0 text-[13px] text-[var(--ui-text-muted)]">Nada encontrado. Tente outro nome ou termo.</p>}
          <ul className="m-0 flex list-none flex-col gap-2 p-0 pb-28 xl:pb-2">
            {rows.map(row => <EntryRow key={`${row.section}/${row.entry.id}`} section={row.section} entry={row.entry} kicker={row.kicker} active={shown?.entry === row.entry} onPick={() => { setPicked({ section: row.section, id: row.entry.id }); window.scrollTo({ top: 0 }); }} />)}
          </ul>
        </div>
        <div className={`${picked ? '' : 'hidden xl:block'} pb-28 xl:sticky xl:top-[104px] xl:max-h-[calc(100vh-128px)] xl:overflow-y-auto xl:pb-0`}>
          {shown && <Detail section={shown.section} entry={shown.entry} sections={sections} onOpen={open} onBack={() => setPicked(null)} />}
        </div>
      </div>
    </PageContainer>
  );
}
