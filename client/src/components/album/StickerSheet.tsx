// A sticker of the album, up close: its level and the copies towards the next one, and what to do
// with the spare copies (paste one to level up, or sell them for account coins); or, when it is
// missing, where it comes from (packs and envelopes only: a sticker is never bought).
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowUpCircle, Lock, Minus, PackageOpen, Plus, Star, Trophy, UserRound } from 'lucide-react';
import { albumLevelForCard, EVENT_UNIQUE_MATCHES_PER_LEVEL, copiesToNextLevel, MAX_COPIES, SELL_VALUE } from '@shared/game/album';

import { canonicalClubName } from '@shared/game/crests';
import { EVENT_UNIQUE_CARDS, getRarityColor } from '@shared/game/gameData';
import { Button, GameModal, type RadialSector } from '../../design-system';
import PlayerCard from '../game/PlayerCard';
import { useMediaQuery } from '../../lib/useMediaQuery';
import CardFicha from './CardFicha';
import LevelRail from './LevelRail';
import CardOrigin, { cameFrom, howToGet, packTiersFor } from './CardOrigin';
import StickerRadialView, { CardRadialModal, type StickerPanel } from './StickerRadialView';
import { AlbumFrameSpace, type AlbumLevel } from '../game/AlbumLevelFrame';
import { useAlbum } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import { cn } from '../../lib/utils';
import { albumCard, CATALOG, exclusiveAvailability, RARITY_LABEL } from './albumData';
import { CoinAmount, LevelStars } from './AlbumPieces';
import CardCareerStatsPanel from './CardCareerStatsPanel';
import { CardMarkBar, MarkButton, useMarkToggle } from './CardMarks';

const EVENT_UNIQUE_CARD_IDS = new Set(EVENT_UNIQUE_CARDS.map(card => card.id));
const albumLevelFramePreloads = new Map<number, HTMLImageElement>();

function preloadAlbumLevelFrames() {
  for (const level of [2, 3, 4, 5]) {
    if (albumLevelFramePreloads.has(level)) continue;
    const image = new Image();
    image.decoding = 'sync';
    image.fetchPriority = 'high';
    image.src = `/cards/album-level-${level}.webp`;
    albumLevelFramePreloads.set(level, image);
    void image.decode().catch(() => undefined);
  }
}


export default function StickerSheet({ cardId, onClose }: { cardId: string | null; onClose: () => void }) {
  const { album, applyCopy, sell } = useAlbum();
  const toggleMark = useMarkToggle();
  const { eventCards } = useAccount();
  const [busy, setBusy] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [zoom, setZoom] = useState(false);
  // The ring is shared by phones and PC; tablet widths keep the existing wide sheet.
  const radial = useMediaQuery('(max-width: 639px), (min-width: 1280px)');

  useEffect(() => { setQuantity(1); setZoom(false); }, [cardId]);
  useEffect(() => { if (cardId !== null) preloadAlbumLevelFrames(); }, [cardId]);

  const card = cardId ? albumCard(cardId) : undefined;
  const sticker = cardId ? CATALOG.stickers.get(cardId) : undefined;
  const owned = cardId ? album?.stickers.get(cardId) : undefined;
  const eventOwned = cardId ? eventCards.includes(cardId) : false;
  const page = sticker?.pageId ? CATALOG.pageById.get(sticker.pageId) : undefined;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir agora.');
    } finally { setBusy(false); }
  };

  if (!card || !sticker) return null;
  const eventCard = EVENT_UNIQUE_CARD_IDS.has(card.id);
  const eventMatches = owned?.eventMatches ?? 0;
  const level = owned ? albumLevelForCard(card.id, owned.copies, eventMatches) : 0;
  const toNext = owned ? eventCard ? level >= 5 ? null : level * EVENT_UNIQUE_MATCHES_PER_LEVEL - eventMatches : copiesToNextLevel(owned.copies) : null;
  const spare = owned?.spare ?? 0;
  const locked = !!owned?.locked;
  const sellQuantity = Math.min(quantity, Math.max(1, spare));
  const maxed = level >= 5;
  const applyQuantity = owned ? Math.min(sellQuantity, MAX_COPIES - owned.copies) : 0;

  const accent = getRarityColor(card.rarity);
  const subtitle = `Nº ${sticker.number} · ${page?.title ?? (sticker.pageId === null ? 'Cartas Exclusivas' : canonicalClubName(card.club))} · ${RARITY_LABEL[card.rarity]}`;

  const levelSection = owned ? (
    <section className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
      <LevelRail cardId={card.id} copies={owned.copies} eventMatches={eventMatches} />
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#E9C46A]/20 bg-[#E9C46A]/[.06] px-3.5 py-2.5">
        <span className="font-display text-3xl leading-none tabular-nums text-[#E9C46A]">+{level}</span>
        <p className="text-caption leading-snug text-[var(--ui-text-muted)]">
          em todos os atributos nas competições. Geral <strong className="tabular-nums text-[var(--ui-text)]">{card.overall}</strong> → <strong className="tabular-nums text-[#E9C46A]">{card.overall + level}</strong>
        </p>
      </div>
      {eventCard && <p className="mt-3 text-caption leading-relaxed text-[var(--ui-text-muted)]">Evolui a cada 100 partidas concluídas como titular, no solo ou online. O progresso acumula entre campanhas e continua após o evento.</p>}
    </section>
  ) : null;

  const spareSection = owned && !eventCard ? (
    <section className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-[var(--ui-text)]">Cópias repetidas</div>
          <div className="mt-0.5 text-caption text-[var(--ui-text-muted)]">Aplique para evoluir ou venda por moedas.</div>
        </div>
        <div className="rounded-lg bg-[var(--ui-surface-3)] px-2.5 py-1 text-sm font-bold tabular-nums text-[var(--ui-text)]">{spare}</div>
      </div>
      {spare > 0 ? (
        <div className="mt-3 flex flex-col gap-2">
          {!maxed ? (
            <Button intent="primary" disabled={busy || applyQuantity < 1} onClick={() => run(async () => { await applyCopy(card.id, applyQuantity); setQuantity(1); toast.success(`${applyQuantity} ${applyQuantity === 1 ? 'cópia aplicada' : 'cópias aplicadas'} ao nível da carta.`); })} className="w-full">
              <ArrowUpCircle size={16} aria-hidden="true" /> Aplicar {applyQuantity} {applyQuantity === 1 ? 'cópia' : 'cópias'}
            </Button>
          ) : null}
          {locked ? (
            <p className="flex items-start gap-2 rounded-lg bg-[var(--ui-surface-2)] px-3 py-2.5 text-caption leading-snug text-[var(--ui-text-muted)]">
              <Lock size={14} aria-hidden="true" className="mt-px shrink-0" /> Carta trancada: as repetidas ficam guardadas. Destranque para vender.
            </p>
          ) : (
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
            <div className="flex h-11 items-center rounded-lg border border-[var(--ui-line-subtle)]">
              <button type="button" aria-label="Menos" disabled={sellQuantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))} className="flex size-11 items-center justify-center text-[var(--ui-text-muted)] disabled:opacity-30"><Minus size={14} /></button>
              <span aria-live="polite" className="min-w-7 text-center text-sm font-bold tabular-nums">{sellQuantity}</span>
              <button type="button" aria-label="Mais" disabled={sellQuantity >= spare} onClick={() => setQuantity(value => Math.min(spare, value + 1))} className="flex size-11 items-center justify-center text-[var(--ui-text-muted)] disabled:opacity-30"><Plus size={14} /></button>
            </div>
            <Button intent="secondary" disabled={busy} onClick={() => run(async () => { const earned = await sell(card.id, sellQuantity); setQuantity(1); toast.success(`Vendida${sellQuantity > 1 ? 's' : ''} por ${earned} moedas.`); })} className="h-auto min-h-11 w-full min-w-0 px-2 py-1.5">
              <span className="flex w-full min-w-0 flex-col items-center justify-center gap-0.5 leading-tight md:flex-row md:gap-2 md:whitespace-nowrap">
                <span>Vender {sellQuantity === spare ? 'todas' : sellQuantity}</span>
                <CoinAmount value={SELL_VALUE[card.rarity] * sellQuantity} size={13} className="shrink-0 text-inherit" />
              </span>
            </Button>
          </div>
          )}
        </div>
      ) : (
        <p className="mt-1 text-xs text-[var(--ui-text-faint)]">Suas cópias extras aparecem aqui.</p>
      )}
    </section>
  ) : null;

  const originSection = owned ? null : eventOwned ? (
    <section className="rounded-xl border border-[#55CBA0]/25 bg-[#55CBA0]/[.04] p-4">
      <div className="text-sm font-bold text-[#55CBA0]">Carta exclusiva conquistada</div>
      <p className="mt-1 text-xs text-[var(--ui-text-muted)]">Esta carta já está disponível na sua coleção. Ela não tem cópias do álbum para aplicar ou vender.</p>
    </section>
  ) : (
    <section className="rounded-xl border border-[var(--ui-line-subtle)] p-4">
      <div className="text-sm font-bold text-[var(--ui-text)]">Carta faltando</div>
      <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{sticker.pageId === null ? exclusiveAvailability(card.id) : `Pode sair nos pacotes e envelopes ${packTiersFor(card.rarity)}.`}</p>
    </section>
  );

  const rewardSection = (
    <section className={cn('rounded-xl border p-3.5', maxed ? 'border-[#55CBA0]/30 bg-[#55CBA0]/[.05]' : 'border-[#E9C46A]/25 bg-[#E9C46A]/[.035]')}>
      <div className="flex items-start gap-3">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg text-sm font-black', maxed ? 'bg-[#55CBA0]/15 text-[#55CBA0]' : 'bg-[#E9C46A]/10 text-[#E9C46A]')}>{maxed ? '✓' : '★5'}</span>
        <div className="min-w-0">
          <div className={cn('text-caption font-bold uppercase tracking-kicker', maxed ? 'text-[#55CBA0]' : 'text-[#E9C46A]')}>{maxed ? 'Foto de perfil desbloqueada' : 'Recompensa do nível 5'}</div>
          <p className="mt-1 text-caption leading-relaxed text-[var(--ui-text-muted)]">{maxed ? `A foto de ${card.shortName} já está liberada. Você pode equipá-la em Personalizar Perfil.` : `Ao atingir o nível 5, você desbloqueia a foto de ${card.shortName} para usar como foto de perfil.`}</p>
        </div>
      </div>
    </section>
  );

  const zoomModal = (
    <GameModal open={zoom} onOpenChange={setZoom} stacked title={<span className="sr-only">Zoom da carta de {card.shortName}</span>} closeLabel="Fechar zoom" bodyClassName="flex items-center justify-center">
      <AlbumFrameSpace mode="room" level={level > 0 ? level as AlbumLevel : undefined} cardId={card.id} width={200 * 1.4} height={324 * 1.4}>
        <PlayerCard player={card} lite scale={1.4} albumLevel={level > 0 ? level as AlbumLevel : undefined} />
      </AlbumFrameSpace>
    </GameModal>
  );

  if (radial) {
    const hasCopies = owned && !eventCard;
    // Only what the card can show: a missing card has no level or stats, so its ring is the sheet and how to get it.
    const have = owned !== undefined || eventOwned;
    const sectors: RadialSector[] = [
      { id: 'ficha', label: 'Ficha', icon: UserRound },
      ...(owned ? [{ id: 'evolucao', label: 'Evolução', icon: Star, badge: hasCopies ? spare : undefined }] : []),
      ...(have ? [{ id: 'carreira', label: 'Carreira', icon: Trophy }] : [{ id: 'como', label: 'Como obter', icon: PackageOpen }]),
    ];
    const pageLabel = page?.title ?? (sticker.pageId === null ? 'Cartas Exclusivas' : canonicalClubName(card.club));
    const panels: Record<string, StickerPanel> = {
      ficha: { title: 'Ficha', content: <CardFicha player={card} bonus={level} origin={have ? cameFrom(card.id) : null} page={`Nº ${sticker.number} · ${pageLabel}`} /> },
      // Level, the copies that raise it and the reward at ★5: one place, so applying a copy shows the track move.
      evolucao: { title: 'Evolução', content: <div className="space-y-3.5">{levelSection}{spareSection}{rewardSection}</div> },
      carreira: { title: 'Carreira', content: <CardCareerStatsPanel cardId={card.id} /> },
      como: { title: 'Como obter', content: <CardOrigin card={card} fromPage={sticker.pageId !== null} pageLabel={pageLabel} number={sticker.number} /> },
    };
    const summary = owned ? (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#E9C46A]/10 px-2 py-0.5 text-sm font-black tabular-nums text-[#E9C46A]">★{level}</span>
            <LevelStars level={level} size={14} />
          </div>
          <p className="mt-1 text-caption text-[var(--ui-text-muted)]">{toNext === null ? 'Nível máximo' : <>{toNext === 1 ? 'Falta' : 'Faltam'} <strong className="tabular-nums text-[var(--ui-text)]">{toNext}</strong>{eventCard ? (toNext === 1 ? ' partida' : ' partidas') : ''} para ★{level + 1}</>}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hasCopies && spare > 0 ? <span className="rounded-lg bg-[var(--ui-brand-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--ui-brand-strong)]">{spare} {spare === 1 ? 'repetida' : 'repetidas'}</span> : null}
          <MarkButton mark="favorite" size={44} active={!!owned.favorite} onToggle={() => toggleMark(card.id, 'favorite')} />
          {!eventCard ? <MarkButton mark="locked" size={44} active={!!owned.locked} onToggle={() => toggleMark(card.id, 'locked')} /> : null}
        </div>
      </div>
    ) : eventOwned ? (
      <div className="rounded-xl border border-[#55CBA0]/25 bg-[#55CBA0]/[.04] px-3.5 py-3">
        <div className="text-sm font-bold text-[#55CBA0]">Carta exclusiva conquistada</div>
        <p className="mt-0.5 text-caption text-[var(--ui-text-muted)]">{cameFrom(card.id) ?? 'Está na sua coleção.'}</p>
      </div>
    ) : (
      <div className="rounded-xl border border-dashed border-[var(--ui-line)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
        <div className="text-sm font-bold text-[var(--ui-text)]">Carta faltando</div>
        <p className="mt-0.5 text-caption leading-snug text-[var(--ui-text-muted)]">{howToGet(card, sticker.pageId !== null)}</p>
      </div>
    );
    return (
      <>
        <CardRadialModal open={cardId !== null} onClose={onClose} card={card} title={`${card.shortName}, ${subtitle}`} closeLabel="Fechar carta">
          <StickerRadialView card={card} level={level} dim={!owned && !eventOwned} accent={accent} eyebrow={subtitle} sectors={sectors} panels={panels} summary={summary} />
        </CardRadialModal>
      </>
    );
  }

  return (
    <>
      <GameModal
        open={cardId !== null}
        onOpenChange={open => { if (!open) onClose(); }}
        size="wide"
        title={<span className="font-display text-3xl font-normal tracking-wide">{card.shortName}</span>}
        subtitle={subtitle}
        closeLabel="Fechar carta"
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(150px,220px)_minmax(0,1fr)] sm:items-start sm:gap-5">
          <div className={cn('mx-auto pt-1 sm:pt-0', !owned && !eventOwned && 'opacity-45 grayscale')}>
            {/* The frame reaches past the card's box; this space keeps its top inside the modal's scroll area. */}
            <AlbumFrameSpace mode="room" level={level > 0 ? level as AlbumLevel : undefined} cardId={card.id} width={200 * 0.76} height={324 * 0.76}>
              <PlayerCard player={card} lite scale={0.76} albumLevel={level > 0 ? level as AlbumLevel : undefined} />
            </AlbumFrameSpace>
          </div>
          <div className="min-w-0 space-y-3.5">
            {owned ? <><CardMarkBar cardId={card.id} showLock={!eventCard} />{levelSection}{spareSection}</> : originSection}
            {rewardSection}
          </div>
        </div>
        <CardCareerStatsPanel cardId={card.id} />
      </GameModal>
      {zoomModal}
    </>
  );
}
