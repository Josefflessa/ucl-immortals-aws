// Novidades: o conteúdo da tela (destaque da versão mais recente, filtro por tipo e linha do tempo por mês).
// Recebe as versões por props para a prévia e o app usarem o mesmo componente.

import { useMemo, useState } from 'react';
import type { PatchNoteVersion } from '@shared/patchNotes';
import { EmptyState, Tab, TabList, Tabs } from '../../design-system';
import { NewDot, PatchNoteGroups, VersionBlock, type ClaimState, type OpenTarget } from './NovidadesParts';
import { FILTER_OPTIONS, KIND_ORDER, countByKind, countText, filterVersions, groupByMonth, headlineItems, weekLabel, type KindFilter } from './patchNotesView';

interface NovidadesPanelProps {
  versions: readonly PatchNoteVersion[];
  /** Ids das versões ainda não vistas (ganham o ponto). */
  unseenIds?: ReadonlySet<string>;
  onOpen?: OpenTarget;
  claims?: ClaimState;
}

function LatestVersion({ version, unseen }: { version: PatchNoteVersion; unseen: boolean }) {
  const counts = countByKind(version.itens);
  return (
    <section aria-label="Atualização mais recente" className="ui-plaque ui-plaque--gold [--tr:16px] [--bl:16px]">
      {version.imagem ? (
        <div className="flex h-36 items-center justify-center overflow-hidden bg-[var(--ui-surface-inset)] sm:h-44">
          <img src={version.imagem} alt="" decoding="async" className="h-full w-full object-contain p-3" />
        </div>
      ) : null}
      <div className="p-4 sm:p-5">
        <p className="ui-kicker m-0 flex items-center gap-2">Mais recente · {weekLabel(version.data)}{unseen ? <NewDot /> : null}</p>
        <h2 className="font-display m-0 mt-1 text-[clamp(28px,6vw,38px)] font-normal leading-[0.98] text-[var(--ui-text)]">{version.titulo}</h2>
        <span className="ui-rule my-3" aria-hidden="true" />
        <p className="ui-section-label m-0 mb-2">Em destaque</p>
        <ul className="m-0 mb-3 list-none space-y-2 p-0 text-[15px] leading-snug text-[var(--ui-text)]">
          {headlineItems(version).map(item => (
            <li key={item.texto} className="m-0 flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rotate-45 bg-[var(--ui-gold-deep,var(--ui-brand))]" />
              <span className="min-w-0 flex-1">{item.texto}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[var(--ui-text-muted)]">
          {KIND_ORDER.map(kind => counts[kind] ? <span key={kind}>{countText(kind, counts[kind])}</span> : null)}
        </p>
      </div>
    </section>
  );
}

export default function NovidadesPanel({ versions, unseenIds, onOpen, claims }: NovidadesPanelProps) {
  const [filter, setFilter] = useState<KindFilter>('todos');
  const latest = versions[0];
  const visible = useMemo(() => filterVersions(versions, filter), [versions, filter]);
  // A versão mais recente fica aberta na própria tela. As anteriores vão para blocos recolhidos, por mês.
  const current = visible[0]?.id === latest?.id ? visible[0] : null;
  const months = useMemo(() => groupByMonth(current ? visible.slice(1) : visible), [visible, current]);

  if (!latest) return <EmptyState title="Nada de novo por aqui" description="Quando houver novidades no jogo, elas aparecem nesta tela." />;
  return (
    <div className="space-y-5 xl:grid xl:grid-cols-[var(--ui-rail-w,380px)_minmax(0,1fr)] xl:items-start xl:gap-x-8 xl:space-y-0">
      {/* PC: o destaque e o filtro ficam numa lateral fixa e as versões rolam ao lado. */}
      <div className="space-y-5 xl:sticky xl:top-[104px] xl:max-h-[calc(100vh-128px)] xl:overflow-y-auto">
        <LatestVersion version={latest} unseen={unseenIds?.has(latest.id) ?? false} />
        <Tabs value={filter} onValueChange={value => setFilter(value as KindFilter)}>
          <TabList aria-label="Filtrar por tipo" className="ui-tabs--equal ui-tabs--side">
            {FILTER_OPTIONS.map(option => <Tab key={option.value} value={option.value}>{option.label}</Tab>)}
          </TabList>
        </Tabs>
      </div>
      <div className="min-w-0 space-y-5">
      {visible.length === 0 ? (
        <EmptyState title="Nada neste tipo" description="Escolha outro filtro para ver as outras novidades." />
      ) : null}
      {current ? <PatchNoteGroups version={current} onOpen={onOpen} claims={claims} /> : null}
      {months.length > 0 ? (
        <div className="pt-4">
          <h2 className="font-display m-0 text-[26px] font-normal leading-none tracking-wide text-[var(--ui-text)]">Atualizações anteriores</h2>
          <span className="ui-rule mt-3" aria-hidden="true" />
        </div>
      ) : null}
      {months.map(group => (
        <section key={group.month} aria-label={group.label} className="space-y-3">
          <h3 className="m-0 text-sm font-semibold normal-case tracking-normal text-[var(--ui-text-muted)]">{group.label}</h3>
          {group.versions.map(version => (
            <VersionBlock key={`${filter}-${version.id}`} version={version} unseen={unseenIds?.has(version.id) ?? false} onOpen={onOpen} claims={claims} />
          ))}
        </section>
      ))}
      </div>
    </div>
  );
}
