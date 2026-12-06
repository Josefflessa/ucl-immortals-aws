// Dev-only (#proposta-novidades): a tela Novidades completa com o rascunho das versões reais (shared/patchNotes.ts),
// fora do app. Mostra o cabeçalho, a linha do tempo, o filtro, o aviso de destaque e o ponto de novidade na entrada do perfil
// e na barra do visitante. Nada aqui está ligado ao jogo ainda. Abra em 390 e 360 de largura.
import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { PATCH_NOTES } from '@shared/patchNotes';
import NovidadesDestaqueModal from '../../components/novidades/NovidadesDestaqueModal';
import NovidadesPanel from '../../components/novidades/NovidadesPanel';
import { NewDot } from '../../components/novidades/NovidadesParts';
import { allPatchNoteKeys, unseenItems, unseenVersions } from '../../components/novidades/patchNotesView';
import { AppShell, Button, PageContainer, Panel, SectionHeader } from '../../design-system';

type Screen = 'perfil' | 'visitante' | 'novidades';

export default function NovidadesProposalPage() {
  const [screen, setScreen] = useState<Screen>('perfil');
  const [seen, setSeen] = useState<ReadonlySet<string> | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const unseen = useMemo(() => unseenVersions(PATCH_NOTES, seen), [seen]);
  const unseenIds = useMemo(() => new Set(unseen.map(version => version.id)), [unseen]);
  const hasNew = unseen.length > 0;
  const highlight = unseen.find(version => version.destaque) ?? null;

  const markSeen = () => setSeen(new Set(allPatchNoteKeys(PATCH_NOTES)));
  const openScreen = (target: string) => setToast(`No jogo, "Abrir" leva para: ${target}`);

  return (
    <AppShell className="pb-12">
      <PageContainer wide className="space-y-5 py-5">
        <div className="ui-cluster text-xs">
          <span className="text-[var(--ui-text-faint)]">protótipo</span>
          {(['perfil', 'visitante', 'novidades'] as const).map(value => (
            <Button key={value} size="small" intent={screen === value ? 'primary' : 'secondary'} onClick={() => setScreen(value)}>{value === 'novidades' ? 'Tela Novidades' : value === 'perfil' ? 'Entrada no perfil' : 'Barra do visitante'}</Button>
          ))}
          <Button size="small" intent="secondary" onClick={() => { setSeen(null); setModalOpen(false); }}>Voltar a ter novidade</Button>
          <Button size="small" intent="secondary" disabled={!highlight} onClick={() => setModalOpen(true)}>Mostrar aviso ao entrar</Button>
        </div>
        {toast ? <p role="status" className="text-xs text-[var(--ui-text-muted)]">{toast}</p> : null}

        {screen === 'perfil' ? (
          <Panel className="space-y-2">
            <p className="ui-section-label m-0">Perfil da conta (trecho)</p>
            <button type="button" onClick={() => setScreen('novidades')} className="ui-plaque flex min-h-14 w-full items-center gap-3 px-4 text-left [--tr:12px] [--bl:12px]">
              <span className="font-display flex-1 text-[22px] leading-none text-[var(--ui-text)]">Novidades</span>
              {hasNew ? <NewDot /> : null}
              <ChevronRight aria-hidden="true" className="h-5 w-5 text-[var(--ui-text-muted)]" />
            </button>
          </Panel>
        ) : null}

        {screen === 'visitante' ? (
          <Panel className="space-y-2">
            <p className="ui-section-label m-0">Barra de cima do visitante (celular)</p>
            <div className="flex min-h-14 items-center gap-2">
              <span className="flex-1 font-display text-xl text-[var(--ui-text)]">UCL IMMORTALS</span>
              <button type="button" onClick={() => setScreen('novidades')} aria-label={hasNew ? 'Novidades, há novidades que você ainda não viu' : 'Novidades'} className="ui-plaque relative flex h-11 min-w-11 items-center justify-center px-3 text-xs font-black [--tr:8px] [--bl:8px]">
                NOVIDADES{hasNew ? <NewDot className="absolute right-1 top-1" /> : null}
              </button>
              <Button size="small" intent="primary">ENTRAR</Button>
            </div>
          </Panel>
        ) : null}

        {screen === 'novidades' ? (
          <>
            <SectionHeader title="Novidades" actions={hasNew ? <Button size="small" intent="secondary" onClick={markSeen}>MARCAR COMO VISTAS</Button> : undefined} />
            <NovidadesPanel versions={PATCH_NOTES} unseenIds={unseenIds} onOpen={openScreen} />
          </>
        ) : null}
      </PageContainer>
      <NovidadesDestaqueModal
        version={modalOpen ? highlight : null}
        items={highlight ? unseenItems(highlight, seen) : []}
        updated={Boolean(highlight && seen && unseenItems(highlight, seen).length < highlight.itens.length)}
        onClose={() => { setModalOpen(false); markSeen(); }}
        onSeeAll={() => { setModalOpen(false); markSeen(); setScreen('novidades'); }}
      />
    </AppShell>
  );
}
