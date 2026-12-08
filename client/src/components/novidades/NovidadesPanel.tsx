// Novidades: o conteúdo da tela (destaque da versão mais recente, filtro por tipo e linha do tempo por mês).
// Recebe as versões por props para a prévia e o app usarem o mesmo componente.

import { useMemo, useState } from 'react';
import type { PatchNoteVersion } from '@shared/patchNotes';
import { Badge, EmptyState, Tab, TabList, Tabs } from '../../design-system';
import { KIND_TONE, NewDot, PatchNoteGroups, VersionBlock, type ClaimState, type OpenTarget } from './NovidadesParts';
import { FILTER_OPTIONS, KIND_ORDER, countByKind, countText, filterVersions, groupByMonth, weekLabel, type KindFilter } from './patchNotesView';

interface NovidadesPanelProps {
  versions: readonly PatchNoteVersion[];
  /** Ids das versões ainda não vistas (ganham o ponto). */
  unseenIds?: ReadonlySet<string>;
  onOpen?: OpenTarget;
  claims?: ClaimState;
}

function LatestVersion({ version, unseen }: { version: PatchNoteVersion; unseen: boolean }) {
  const counts = countByKind(version.itens);
  // Sem capa própria, a arte dos três primeiros itens faz o papel dela.
  const arts = Array.from(new Set(version.itens.map(item => item.imagem).filter((src): src is string => !!src))).slice(0, 3);
  return (
    <section aria-label="Atualização mais recente" className="ui-plaque ui-plaque--gold [--tr:16px] [--bl:16px]">
      {version.imagem ? (
        <div className="flex h-36 items-center justify-center overflow-hidden bg-[var(--ui-surface-inset)] sm:h-44">
          <img src={version.imagem} alt="" decoding="async" className="h-full w-full object-contain p-3" />
        </div>
      ) : arts.length ? (
        <div className="flex items-center justify-center gap-3 bg-[var(--ui-surface-inset)] px-4 py-5">
          {arts.map(src => <img key={src} src={src} alt="" decoding="async" className="size-20 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] object-contain p-2 sm:size-24" />)}
        </div>
      ) : null}
      <div className="p-4 sm:p-5">
        <p className="ui-kicker m-0 flex items-center gap-2">Mais recente · {weekLabel(version.data)}{unseen ? <NewDot /> : null}</p>
        <h2 className="font-display m-0 mt-1 text-[clamp(28px,6vw,38px)] font-normal leading-[0.98] text-[var(--ui-text)]">{version.titulo}</h2>
        <span className="ui-rule my-3" aria-hidden="true" />
        <p className="m-0 flex flex-wrap gap-1.5">
          {KIND_ORDER.map(kind => counts[kind] ? <Badge key={kind} tone={KIND_TONE[kind]} className="tabular-nums">{countText(kind, counts[kind])}</Badge> : null)}
        </p>
      </div>
    </section>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div>
      <h2 className="font-display m-0 text-[26px] font-normal leading-none tracking-wide text-[var(--ui-text)]">{children}</h2>
      <span className="ui-rule mt-3" aria-hidden="true" />
    </div>
  );
}

export default function NovidadesPanel({ versions, unseenIds, onOpen, claims }: NovidadesPanelProps) {
  const [filter, setFilter] = useState<KindFilter>('todos');
  const latest = versions[0];
  const visible = useMemo(() => filterVersions(versions, filter), [versions, filter]);
  // A versão mais recente fica aberta na própria tela. As anteriores vão para blocos recolhidos, por mês.
  const current = visible[0]?.id === latest?.id ? visible[0] : null;
  const months = useMemo(() => groupByMonth(current ? visible.slice(1) : visible), [visible, current]);
  const totals = useMemo(() => countByKind(versions.flatMap(version => version.itens)), [versions]);

  if (!latest) return <EmptyState title="Nada de novo por aqui" description="Quando houver novidades no jogo, elas aparecem nesta tela." />;
  return (
    <div className="space-y-5 xl:grid xl:grid-cols-[var(--ui-rail-w,380px)_minmax(0,1fr)] xl:items-start xl:gap-x-8 xl:space-y-0">
      {/* PC: o destaque e o filtro ficam numa lateral fixa e as versões rolam ao lado. */}
      <div className="space-y-5 xl:sticky xl:top-[104px] xl:max-h-[calc(100vh-128px)] xl:overflow-y-auto">
        <LatestVersion version={latest} unseen={unseenIds?.has(latest.id) ?? false} />
        <Tabs value={filter} onValueChange={value => setFilter(value as KindFilter)}>
          <TabList aria-label="Filtrar por tipo" className="ui-tabs--equal ui-tabs--side">
            {FILTER_OPTIONS.map(option => (
              <Tab key={option.value} value={option.value}>
                {option.label}<span className="ml-1.5 tabular-nums max-sm:hidden text-[var(--ui-text-faint)]">{option.value === 'todos' ? totals.novo + totals.equilibrio + totals.correcao : totals[option.value]}</span>
              </Tab>
            ))}
          </TabList>
        </Tabs>
      </div>
      <div className="min-w-0 space-y-5">
      {visible.length === 0 ? (
        <EmptyState title="Nada neste tipo" description="Escolha outro filtro para ver as outras novidades." />
      ) : null}
      {current ? <><SectionTitle>Nesta atualização</SectionTitle><PatchNoteGroups version={current} onOpen={onOpen} claims={claims} /></> : null}
      {months.length > 0 ? <div className="pt-4"><SectionTitle>Atualizações anteriores</SectionTitle></div> : null}
      {months.map(group => (
        <section key={group.month} aria-label={group.label} className="space-y-3">
          <h3 className="ui-section-label m-0">{group.label}</h3>
          {/* Linha do tempo: um losango por semana, sobre o fio da esquerda. */}
          <div className="space-y-3 sm:ml-1.5 sm:border-l sm:border-[var(--ui-line-subtle)] sm:pl-4">
            {group.versions.map(version => (
              <div key={`${filter}-${version.id}`} className="relative">
                <span aria-hidden="true" className="absolute -left-[21px] top-6 max-sm:hidden size-2.5 rotate-45 bg-[var(--ui-brand)]" />
                <VersionBlock version={version} unseen={unseenIds?.has(version.id) ?? false} onOpen={onOpen} claims={claims} />
              </div>
            ))}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}
