// Novidades: peças da tela (ponto de novidade, item, bloco recolhível de versão). Só tokens do design system.

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PATCH_NOTE_KIND_LABEL, type PatchNoteItem, type PatchNoteKind, type PatchNoteTarget, type PatchNoteVersion } from '@shared/patchNotes';
import { Badge, Button } from '../../design-system';
import { cn } from '../../lib/utils';
import { KIND_ORDER, countByKind, countText, headlineItems, weekLabel } from './patchNotesView';

export const KIND_TONE: Record<PatchNoteKind, 'brand' | 'info' | 'success'> = { novo: 'brand', equilibrio: 'info', correcao: 'success' };

const ITEM_CARD = 'rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3 sm:px-3.5';

export type OpenTarget = (target: PatchNoteTarget) => void;

/** Resgate dos itens com `resgate`: o que a conta já resgatou (`<versão>:<item>`) e a ação. Sem `onClaim` (visitante), o botão fica desativado. */
export interface ClaimState {
  claimed: ReadonlySet<string>;
  onClaim?: (versionId: string, item: PatchNoteItem) => void;
  pending?: string | null;
}

function ClaimButton({ versionId, item, claims }: { versionId: string; item: PatchNoteItem; claims: ClaimState }) {
  const key = `${versionId}:${item.id}`;
  const done = claims.claimed.has(key);
  const label = done ? 'RESGATADO' : claims.onClaim ? 'RESGATAR' : 'ENTRE PARA RESGATAR';
  return (
    <Button type="button" intent="secondary" size="small" disabled={done || !claims.onClaim} loading={claims.pending === key} onClick={() => claims.onClaim?.(versionId, item)} className="min-h-11">{label}</Button>
  );
}

/** Bolinha de "tem novidade" (sem número). Fica no canto de um botão ou de um rótulo. */
export function NewDot({ className }: { className?: string }) {
  return <span role="img" aria-label="Há novidades que você ainda não viu" className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--ui-brand)]', className)} />;
}

/** Quadro do item com a imagem dele (arte do próprio jogo). */
function ItemTile({ src, contain = false }: { src: string; contain?: boolean }) {
  return (
    <span className="flex size-14 shrink-0 sm:size-16 items-center justify-center overflow-hidden rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)]">
      <img src={src} alt="" loading="lazy" decoding="async" className={cn('size-full', contain || src.startsWith('/objects/') ? 'object-contain p-1.5' : 'object-cover object-top')} />
    </span>
  );
}

/**
 * Um item. Com `expandable` e `detalhe`, a linha inteira é um botão que abre a explicação e o "ABRIR →" dentro dela.
 * Sem isso (aviso ao entrar) mostra só a frase e o "ABRIR →".
 */
export function PatchNoteLine({ item, onOpen, expandable = false, versionId, claims }: { item: PatchNoteItem; onOpen?: OpenTarget; expandable?: boolean; versionId?: string; claims?: ClaimState }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const detail = expandable && item.detalhe?.length ? item.detalhe : null;
  const openButton = item.abrir && onOpen ? (
    <Button type="button" intent="secondary" size="small" onClick={() => onOpen(item.abrir!)} className="min-h-11">ABRIR →</Button>
  ) : null;
  const claimButton = item.resgate?.length && item.id && versionId && claims ? <ClaimButton versionId={versionId} item={item} claims={claims} /> : null;
  if (!detail) {
    return (
      <li className={ITEM_CARD + ' flex items-center gap-3.5 py-3'}>
        {item.imagem ? <ItemTile src={item.imagem} /> : null}
        <span className="min-w-0 flex-1 text-[15px] font-medium leading-snug text-[var(--ui-text)]">{item.texto}</span>
        {claimButton}
        {openButton}
      </li>
    );
  }
  return (
    <li className={cn(ITEM_CARD, 'transition-colors hover:bg-[var(--ui-surface-2)]', open && 'border-[var(--ui-brand)] bg-[var(--ui-surface-2)]')}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)} className="flex min-h-11 w-full items-center gap-3.5 py-3 text-left">
        {item.imagem ? <ItemTile src={item.imagem} /> : null}
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-[var(--ui-text)]">{item.texto}</span>
          <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)]">
            {open ? 'Fechar detalhes' : 'Ver detalhes'}
            <ChevronDown aria-hidden="true" className={cn('h-4 w-4', open && 'rotate-180')} />
          </span>
        </span>
      </button>
      <div id={panelId} hidden={!open} className={cn('pb-4', item.imagem && 'pl-[70px] sm:pl-[78px]')}>
        <ul className="m-0 list-none space-y-2 p-0 text-[14px] leading-snug text-[var(--ui-text)]">
          {detail.map(line => (
            <li key={line} className="m-0 flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rotate-45 bg-[var(--ui-gold-deep,var(--ui-brand))]" />
              <span className="min-w-0 flex-1">{line}</span>
            </li>
          ))}
        </ul>
        {openButton || claimButton ? <div className="mt-3 flex flex-wrap gap-2">{claimButton}{openButton}</div> : null}
      </div>
    </li>
  );
}

/** Itens de uma versão, agrupados por tipo na ordem Novidades, Equilíbrio, Correções. */
export function PatchNoteGroups({ version, onOpen, claims }: { version: PatchNoteVersion; onOpen?: OpenTarget; claims?: ClaimState }) {
  return (
    <div className="space-y-5">
      {KIND_ORDER.map(kind => {
        const items = version.itens.filter(item => item.tipo === kind);
        if (!items.length) return null;
        return (
          <section key={kind} aria-label={PATCH_NOTE_KIND_LABEL[kind]}>
            <h4 className="ui-section-label m-0 mb-2 flex items-center gap-2"><Badge tone={KIND_TONE[kind]}>{PATCH_NOTE_KIND_LABEL[kind]}</Badge><span className="text-[var(--ui-text-muted)]">{items.length}</span></h4>
            <ul className="m-0 grid list-none items-start gap-2 p-0 lg:grid-cols-2 2xl:grid-cols-3">
              {items.map(item => <PatchNoteLine key={item.texto} item={item} onOpen={onOpen} expandable versionId={version.id} claims={claims} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Uma versão como bloco que abre e fecha: título, data e a contagem por tipo na linha de cima. */
export function VersionBlock({ version, defaultOpen = false, unseen = false, onOpen, claims }: { version: PatchNoteVersion; defaultOpen?: boolean; unseen?: boolean; onOpen?: OpenTarget; claims?: ClaimState }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const counts = countByKind(version.itens);
  const art = version.imagem ?? version.itens.find(item => item.imagem)?.imagem;
  return (
    <article className="ui-plaque [--tr:12px] [--bl:12px]">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(value => !value)}
          className="flex min-h-14 w-full items-center gap-3.5 px-4 py-3.5 text-left"
        >
          {art ? <ItemTile src={art} contain /> : null}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="font-display text-[22px] leading-none tracking-wide text-[var(--ui-text)]">{version.titulo}</span>
              {unseen ? <NewDot /> : null}
            </span>
            <span className="mt-1 block text-xs text-[var(--ui-text-muted)]">{weekLabel(version.data)}</span>
            {open ? null : <span className="mt-2 line-clamp-2 block text-[13px] leading-snug text-[var(--ui-text-muted)]">{headlineItems(version, 2).map(item => item.texto).join(' · ')}</span>}
            <span className="mt-2 flex flex-wrap items-center gap-1.5">
              {KIND_ORDER.map(kind => counts[kind] ? <Badge key={kind} tone={KIND_TONE[kind]} className="tabular-nums">{countText(kind, counts[kind])}</Badge> : null)}
            </span>
          </span>
          <ChevronDown aria-hidden="true" className={cn('h-5 w-5 shrink-0 text-[var(--ui-text-muted)]', open && 'rotate-180')} />
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="px-4 pb-4">
        <span className="ui-rule mb-3" aria-hidden="true" />
        <PatchNoteGroups version={version} onOpen={onOpen} claims={claims} />
      </div>
    </article>
  );
}
