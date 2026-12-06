// Amuletos aplicados na conta: chips redondos no canto do herói da Home (o escudo da campanha ou o leque de cartas).
// O botão leva a <img> DENTRO (o CSS de .hm-hero mexe nas img filhas diretas). A posição vem de .amulet-chips (amuletChips.css).
import { useState } from 'react';
import { amuletById, type AmuletDef } from '@shared/game/amulets';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { Button, GameModal, StatusBanner } from '../../design-system';
import './amuletChips.css';

export default function AmuletChips({ className }: { className?: string }) {
  const { account, applyAmulets } = useAccount();
  const { dispatch } = useGame();
  const [open, setOpen] = useState<{ amulet: AmuletDef; index: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const armed = account?.armedAmulets ?? [];
  // One chip per applied amulet (two equal ones show two chips). No multiplier tag: "x2" read as two of them in use.
  const list = armed.flatMap((id, index) => {
    const amulet = amuletById(id);
    return amulet ? [{ amulet, index }] : [];
  });
  if (!account || list.length === 0) return null;

  const close = () => { setOpen(null); setError(''); };
  const cancel = async () => {
    if (!open || busy) return;
    setBusy(true);
    setError('');
    try {
      await applyAmulets(armed.filter((_, index) => index !== open.index));
      setOpen(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível cancelar o amuleto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={className ? `amulet-chips ${className}` : 'amulet-chips'} role="group" aria-label="Amuletos aplicados">
        {list.map(({ amulet, index }) => (
          <button key={`${amulet.id}-${index}`} type="button" className="amulet-chips__chip" onClick={() => setOpen({ amulet, index })} aria-label={`${amulet.name}, aplicado`}>
            <span className="amulet-chips__art"><img src={amulet.icon} alt="" aria-hidden="true" draggable={false} /></span>
          </button>
        ))}
      </div>
      <GameModal open={open !== null} onOpenChange={next => { if (!next) close(); }} size="sm" title={open?.amulet.name} subtitle="Aplicado" closeLabel="Fechar amuleto">
        {open ? (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <img src={open.amulet.icon} alt="" aria-hidden="true" className="size-24 object-contain" />
            <p className="text-body-sm leading-ui-normal text-[var(--ui-text)]">{open.amulet.effectText}</p>
            <p className="text-body-sm text-[var(--ui-text-muted)]">Vale para a próxima competição que você terminar.</p>
            {error ? <StatusBanner tone="danger" role="alert" className="w-full">{error}</StatusBanner> : null}
            <div className="flex w-full flex-col gap-2">
              <Button intent="secondary" onClick={() => { close(); dispatch({ type: 'OPEN_INVENTORY', section: 'amulets' }); }}>Abrir Inventário</Button>
              <Button intent="ghost" loading={busy} onClick={() => void cancel()} className="border border-[var(--ui-line-subtle)]">Cancelar amuleto</Button>
            </div>
          </div>
        ) : null}
      </GameModal>
    </>
  );
}
