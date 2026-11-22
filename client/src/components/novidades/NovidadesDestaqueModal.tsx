// Novidades: aviso curto ao entrar para uma versão com destaque. Imagem, as três linhas principais do que ainda é novo para a pessoa e "Ver tudo".

import type { PatchNoteItem, PatchNoteVersion } from '@shared/patchNotes';
import { Button, GameModal, ModalActions } from '../../design-system';
import { PatchNoteLine } from './NovidadesParts';
import { weekLabel } from './patchNotesView';

interface Props {
  version: PatchNoteVersion | null;
  /** Só o que a pessoa ainda não viu (a lista inteira da versão na primeira vez). */
  items: readonly PatchNoteItem[];
  /** Verdadeiro quando a versão já tinha sido vista e ganhou itens novos desde então. */
  updated: boolean;
  onClose: () => void;
  onSeeAll: () => void;
}

const HEADLINES = 3;

export default function NovidadesDestaqueModal({ version, items, updated, onClose, onSeeAll }: Props) {
  const hero = version ? version.imagem ?? items.find(item => item.imagem)?.imagem : undefined;
  const more = Math.max(0, items.length - HEADLINES);
  return (
    <GameModal
      open={Boolean(version)}
      onOpenChange={open => { if (!open) onClose(); }}
      size="md"
      tone="brand"
      title={version?.titulo ?? 'Novidades'}
      subtitle={version ? (updated ? 'Novidades desde a sua última visita' : `Novidades · ${weekLabel(version.data)}`) : undefined}
      footer={(
        <ModalActions>
          <Button type="button" intent="ghost" onClick={onClose}>Fechar</Button>
          <Button type="button" intent="primary" onClick={onSeeAll}>Ver tudo</Button>
        </ModalActions>
      )}
    >
      {version ? (
        <div className="space-y-3">
          {hero ? (
            <div className="flex h-40 items-center justify-center overflow-hidden rounded-md bg-[var(--ui-surface-inset)]">
              <img src={hero} alt="" decoding="async" className="h-full w-full object-contain p-2" />
            </div>
          ) : null}
          <ul className="m-0 list-none divide-y divide-[var(--ui-line-subtle)] p-0">
            {items.slice(0, HEADLINES).map(item => <PatchNoteLine key={item.texto} item={item} />)}
          </ul>
          {more > 0 ? <p className="m-0 text-center text-sm text-[var(--ui-text-muted)]">{`E mais ${more} ${more === 1 ? 'novidade' : 'novidades'}.`}</p> : null}
        </div>
      ) : null}
    </GameModal>
  );
}
