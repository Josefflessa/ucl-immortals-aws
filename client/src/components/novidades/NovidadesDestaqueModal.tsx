// Novidades: aviso curto ao entrar para uma versão com destaque. Imagem, as três linhas principais e "Ver tudo".

import type { PatchNoteVersion } from '@shared/patchNotes';
import { Button, GameModal, ModalActions } from '../../design-system';
import { PatchNoteLine } from './NovidadesParts';
import { weekLabel, headlineItems } from './patchNotesView';

interface Props {
  version: PatchNoteVersion | null;
  onClose: () => void;
  onSeeAll: () => void;
}

export default function NovidadesDestaqueModal({ version, onClose, onSeeAll }: Props) {
  return (
    <GameModal
      open={Boolean(version)}
      onOpenChange={open => { if (!open) onClose(); }}
      size="md"
      tone="brand"
      title={version?.titulo ?? 'Novidades'}
      subtitle={version ? `Novidades · ${weekLabel(version.data)}` : undefined}
      footer={(
        <ModalActions>
          <Button type="button" intent="ghost" onClick={onClose}>Fechar</Button>
          <Button type="button" intent="primary" onClick={onSeeAll}>Ver tudo</Button>
        </ModalActions>
      )}
    >
      {version ? (
        <div className="space-y-3">
          {version.imagem ? (
            <div className="flex h-32 items-center justify-center overflow-hidden rounded-md bg-[var(--ui-surface-inset)]">
              <img src={version.imagem} alt="" decoding="async" className="h-full w-full object-contain p-2" />
            </div>
          ) : null}
          <ul className="m-0 list-none divide-y divide-[var(--ui-line-subtle)] p-0">
            {headlineItems(version).map(item => <PatchNoteLine key={item.texto} item={item} />)}
          </ul>
        </div>
      ) : null}
    </GameModal>
  );
}
