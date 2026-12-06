// UCL Immortals — shop: pitch skins ("Gramados").
// Each tile shows the stadium itself (a still preview of the field), so the player sees exactly
// what the live match will look like. Only skins sold for coins are listed; event and season prizes
// (and the classic pitch) are equipped from the Inventory.

import { useState } from 'react';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { DEFAULT_PITCH_KEY, PITCH_SKINS } from '@shared/game/pitchSkins';
import { useAlbum } from '../../contexts/AlbumContext';
import { Button, GameModal } from '../../design-system';
import { CoinAmount } from '../album/AlbumPieces';
import { PitchPreview } from '../game/pitch/LivePitch';
import { pitchThemeFor } from '../game/pitch/pitchThemes';

export default function PitchShop() {
  const { album, buyPitch, equipPitch } = useAlbum();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const owned = new Set(album?.pitches ?? []);
  const equippedKey = album?.pitchKey ?? DEFAULT_PITCH_KEY;
  // Only what is sold here. The classic pitch and prizes from events or the season live in the Inventory (Cosmetics tab).
  const keys = PITCH_SKINS.filter(skin => skin.shopPrice !== undefined).map(skin => skin.key);
  const confirmingSkin = PITCH_SKINS.find(skin => skin.key === confirming) ?? null;

  const purchase = async () => {
    if (!confirmingSkin) return;
    setBusy(confirmingSkin.key);
    try {
      await buyPitch(confirmingSkin.key);
      setConfirming(null);
      toast.success(`O gramado ${confirmingSkin.name} agora é seu.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir a compra.');
    } finally {
      setBusy(null);
    }
  };

  const equip = async (key: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await equipPitch(key);
      toast.success(key === DEFAULT_PITCH_KEY ? 'Gramado clássico nos seus jogos em casa.' : 'Gramado aplicado aos seus jogos em casa.');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível aplicar o gramado.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <p className="mb-3 text-body-sm text-[var(--ui-text-muted)]">O gramado escolhido aparece nos seus jogos em casa, para você e para o adversário. Fora de casa, vale o gramado do mandante.</p>
      <div className="grid grid-cols-2 items-stretch gap-3 xl:grid-cols-3 2xl:grid-cols-4">
        {keys.map(key => {
          const theme = pitchThemeFor(key);
          const skin = PITCH_SKINS.find(entry => entry.key === key);
          const isOwned = key === DEFAULT_PITCH_KEY || owned.has(key);
          const equipped = equippedKey === key;
          const price = skin?.shopPrice;
          const canAfford = price !== undefined && (album?.coins ?? 0) >= price;
          return (
            <article key={key} className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-[var(--ui-surface-1)] ${equipped ? 'border-[var(--ui-brand-line)]' : 'border-[var(--ui-line-subtle)]'}`}>
              <div className="relative">
                <PitchPreview theme={theme} />
                {equipped ? <span className="absolute right-2 top-2 rounded-full border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] px-2 py-0.5 text-micro font-semibold text-[var(--ui-brand-strong)]">Em uso</span> : null}
              </div>
              <div className="flex flex-1 flex-col gap-1 border-t border-[var(--ui-line-subtle)] p-3">
                <h3 className="font-display text-title uppercase leading-none tracking-caps text-[var(--ui-text)]">{theme.name}</h3>
                <div className="mt-auto pt-2">
                  {isOwned ? (
                    <Button type="button" intent={equipped ? 'ghost' : 'secondary'} disabled={equipped || busy !== null} loading={busy === key} onClick={() => void equip(key)} className="w-full px-2 text-xs">
                      {equipped ? <><Check size={14} aria-hidden="true" /> Em uso</> : 'Usar em casa'}
                    </Button>
                  ) : price !== undefined ? (
                    <>
                      <Button type="button" intent="primary" disabled={!canAfford || busy !== null} onClick={() => setConfirming(key)} className="w-full px-2 text-xs">
                        <span className="flex w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 sm:justify-between"><span>Comprar</span><CoinAmount value={price} size={12} className="text-inherit" /></span>
                      </Button>
                      {!canAfford ? <p className="mt-1 text-center text-micro leading-tight text-[var(--ui-text-muted)]">Faltam {(price - (album?.coins ?? 0)).toLocaleString('pt-BR')} moedas</p> : null}
                    </>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <GameModal
        open={confirmingSkin !== null}
        onOpenChange={open => { if (!open) setConfirming(null); }}
        title="Comprar gramado"
        subtitle={confirmingSkin ? `${confirmingSkin.name} por ${confirmingSkin.shopPrice?.toLocaleString('pt-BR')} moedas` : undefined}
        footer={
          <div className="flex w-full gap-2">
            <Button type="button" intent="ghost" onClick={() => setConfirming(null)} className="flex-1">Cancelar</Button>
            <Button type="button" intent="primary" loading={busy !== null} onClick={() => void purchase()} className="flex-1">Comprar</Button>
          </div>
        }
      >
        {confirmingSkin ? <PitchPreview theme={pitchThemeFor(confirmingSkin.key)} className="rounded-lg" /> : null}
      </GameModal>
    </>
  );
}
