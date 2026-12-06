import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CalendarDays, Check } from 'lucide-react';
import { BANNER_3_PITY_LIMIT, BANNER_3_PRICE, type HalloweenBannerRotations } from '@shared/game/album';
import { getRarityColor, type Rarity } from '@shared/game/gameData';
import { api, useAccount } from '../../contexts/AccountContext';
import { useAlbum, type BannerBatchResult } from '../../contexts/AlbumContext';
import { Button, GameModal, StatusBanner } from '../../design-system';
import PlayerCard from '../game/PlayerCard';
import { albumCard, RARITY_LABEL } from '../album/albumData';
import { CoinAmount, QuantityStepper } from '../album/AlbumPieces';
import BannerHero from './BannerHero';
import BannerPityMeter from './BannerPityMeter';
import { formatBannerRotation } from './bannerDates';
import BannerBatchResultModal from './BannerBatchResultModal';

const FILTERS = ['legendary', 'immortal', 'unique'] as const satisfies readonly Rarity[];
const FEATURED_COUNT: Record<(typeof FILTERS)[number], number> = { legendary: 4, immortal: 4, unique: 1 };
const CACHE_TTL_MS = 60_000;
let halloweenCache: { value?: HalloweenBannerRotations; updatedAt: number; request?: Promise<HalloweenBannerRotations> } | undefined;

export function loadHalloweenRotations() {
  if (halloweenCache?.value && Date.now() - halloweenCache.updatedAt < CACHE_TTL_MS) return Promise.resolve(halloweenCache.value);
  if (halloweenCache?.request) return halloweenCache.request;
  const entry = halloweenCache ?? { updatedAt: 0 };
  let request: Promise<HalloweenBannerRotations>;
  request = api<HalloweenBannerRotations>('/api/account/album/halloween-banner').then(value => {
    entry.value = value;
    entry.updatedAt = Date.now();
    return value;
  }).finally(() => { if (entry.request === request) entry.request = undefined; });
  entry.request = request;
  halloweenCache = entry;
  return request;
}

export default function HalloweenBannerShop() {
  const { album, buyHalloweenBannerCards } = useAlbum();
  const { getEvents } = useAccount();
  const [rotations, setRotations] = useState<HalloweenBannerRotations | null>(() => halloweenCache?.value ?? null);
  const [loading, setLoading] = useState(() => !halloweenCache?.value);
  const [error, setError] = useState<string | null>(null);
  const [previewNext, setPreviewNext] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('unique');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drawCount, setDrawCount] = useState(1);
  const [drawn, setDrawn] = useState<BannerBatchResult | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const cached = halloweenCache?.value ?? null;
    if (cached) { setRotations(cached); setLoading(false); setError(null); }
    if (cached && Date.now() - (halloweenCache?.updatedAt ?? 0) < CACHE_TTL_MS) return () => { active = false; };
    void loadHalloweenRotations().then(value => {
      if (active) { setRotations(value); setError(null); }
    }).catch(cause => {
      if (active && !cached) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o banner de Halloween.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleOffer = previewNext ? rotations?.next ?? null : rotations?.current ?? null;
  const featured = useMemo(() => (visibleOffer?.cards[filter] ?? [])
    .map(id => ({ id, card: albumCard(id) }))
    .filter((item): item is { id: string; card: NonNullable<ReturnType<typeof albumCard>> } => !!item.card), [filter, visibleOffer]);
  const topPrize = useMemo(() => {
    for (const rarity of ['unique', 'immortal', 'legendary'] as const) {
      const id = visibleOffer?.cards[rarity][0];
      const card = id ? albumCard(id) : undefined;
      if (card) return card;
    }
    return undefined;
  }, [visibleOffer]);
  const startAt = rotations?.startsAt ?? 0;
  const endAt = rotations?.endsAt ?? 0;
  const upcoming = !!rotations && now < startAt;
  const ended = !!rotations && now >= endAt;
  const eventActive = !!rotations && !upcoming && !ended;
  const preview = !eventActive || previewNext;
  const price = visibleOffer?.price ?? BANNER_3_PRICE;
  const coins = album?.coins ?? 0;
  const dateTarget = previewNext && visibleOffer ? visibleOffer.dayStart : upcoming ? startAt : Math.max(startAt, endAt - 60_000);
  const dateLabel = previewNext ? 'Prévia da rotação' : upcoming ? 'O evento começa em' : ended ? 'Evento encerrado em' : 'O evento termina em';
  const previewMessage = upcoming ? `${topPrize?.shortName ?? 'A carta especial'} é o destaque do evento de Halloween.` : ended ? 'Confira as cartas que marcaram o evento.' : 'Prévia das cartas em destaque do próximo dia.';
  const rotationDate = formatBannerRotation(dateTarget ?? endAt);

  const buy = async () => {
    if (busy || drawn || !eventActive || previewNext) return;
    setBusy(true);
    try {
      const result = await buyHalloweenBannerCards(drawCount);
      setConfirmOpen(false);
      setDrawn(result);
      if (result.cards.some(draw => draw.rarity === 'unique')) void getEvents().catch(() => undefined);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir a compra.');
    } finally { setBusy(false); }
  };

  if (loading) return <div className="h-72 animate-pulse rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]" aria-label="Carregando banners" />;
  if (error || !rotations || !visibleOffer) return <StatusBanner tone="danger" title="Banner indisponível">{error ?? 'Tente novamente em instantes.'}</StatusBanner>;

  return (
    <div className="space-y-5">
      {!eventActive ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-400/[0.10] via-orange-500/[0.06] to-transparent px-4 py-3.5 sm:px-5">
          <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border border-amber-300/20 bg-amber-300/10 text-amber-200">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-amber-100">{ended ? 'Evento de Halloween encerrado' : 'Prepare-se para o Halloween'}</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--ui-text-soft)]">
              {ended
                ? 'O banner sazonal esteve disponível de 28 de outubro de 2026, às 19h, a 6 de novembro, às 23h59 (horário de Brasília).'
                : <>O banner sazonal abre hoje, <strong className="font-semibold text-[var(--ui-text)]">28 de outubro, às 19h</strong>, e fica disponível até <strong className="font-semibold text-[var(--ui-text)]">6 de novembro, às 23h59</strong> (horário de Brasília).</>}
            </p>
          </div>
        </div>
      ) : null}
      <BannerHero
        bannerNumber={3}
        rotationDate={rotationDate}
        preview={preview}
        previewMessage={previewMessage}
        dateLabel={dateLabel}
        featuredCard={topPrize}
        price={price}
        drawCount={drawCount}
        onDrawCountChange={setDrawCount}
        coins={coins}
        busy={busy}
        onDraw={() => setConfirmOpen(true)}
        backgroundImage="/cards/halloween/suarez_halloween_bg.webp"
      />
      <BannerPityMeter
        misses={album?.bannerPity.banner3 ?? 0}
        limit={BANNER_3_PITY_LIMIT}
        guarantee="Uma Única exclusiva é garantida até o 60º sorteio deste banner."
        missLabel="a Única exclusiva de Halloween"
      />

      <section aria-labelledby="halloween-banner-highlights" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="halloween-banner-highlights" className="text-base font-semibold text-[var(--ui-text)]">Cartas em destaque</h3>
          <div role="group" aria-label="Escolher dia do banner para visualizar" className="inline-flex rounded-xl border border-[var(--ui-line-subtle)] p-1">
            <button type="button" aria-pressed={!previewNext} onClick={() => setPreviewNext(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!previewNext ? 'bg-[var(--ui-surface-2)] text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>{eventActive ? 'Hoje' : 'Abertura'}</button>
            <button type="button" aria-pressed={previewNext} onClick={() => setPreviewNext(true)} disabled={ended} className={`rounded-lg px-3 py-2 text-xs font-semibold ${previewNext ? 'bg-[var(--ui-surface-2)] text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'} disabled:opacity-40`}>Amanhã</button>
          </div>
        </div>

        <div role="group" aria-label="Filtrar cartas em destaque" className="flex border-b border-[var(--ui-line-subtle)]">
          {FILTERS.map(rarity => {
            const active = filter === rarity;
            const title = rarity === 'unique' ? 'Única' : RARITY_LABEL[rarity];
            return <button key={rarity} type="button" aria-pressed={active} onClick={() => setFilter(rarity)} className={`relative flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 px-2 py-2 text-xs font-semibold ${active ? '' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'}`} style={active ? { color: getRarityColor(rarity) } : undefined}>
              <span className="truncate">{title}</span><span className={`shrink-0 rounded-md px-1.5 py-0.5 text-micro tabular-nums ${active ? '' : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-faint)]'}`} style={active ? { backgroundColor: `${getRarityColor(rarity)}18` } : undefined}>{FEATURED_COUNT[rarity]}</span>
              {active ? <span aria-hidden="true" className="absolute inset-x-3 bottom-[-1px] h-0.5 rounded-full" style={{ backgroundColor: getRarityColor(rarity) }} /> : null}
            </button>;
          })}
        </div>

        {featured.length ? <div className={`grid justify-items-center gap-x-3 gap-y-4 pt-1 xl:flex xl:flex-wrap xl:justify-center xl:gap-x-6 ${filter === 'unique' ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'}`}>
          {featured.map(({ id, card }) => <div key={id} className="flex min-w-0 flex-col items-center">
            <PlayerCard player={card} lite scale={0.68} />
            <span className="mt-1.5 max-w-full truncate text-center text-micro font-bold" style={{ color: getRarityColor(filter) }}>{card.shortName}</span>
            <span className="mt-1 flex min-h-4 items-center justify-center gap-1 text-micro font-semibold text-[var(--ui-success)]">{album?.stickers.has(id) ? <><Check size={12} aria-hidden="true" /> <span>Já tem</span></> : null}</span>
          </div>)}
        </div> : <p className="py-4 text-center text-xs text-[var(--ui-text-faint)]">Sem cartas desta raridade na rotação selecionada.</p>}
      </section>

      <section aria-labelledby="halloween-banner-odds" className="border-t border-[var(--ui-line-subtle)] pt-4">
        <h3 id="halloween-banner-odds" className="text-xs font-bold uppercase text-[var(--ui-text-soft)]">Chances por sorteio</h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
          {(['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'] as Rarity[]).map(rarity => <div key={rarity} className="flex min-w-0 items-center justify-between gap-2 text-xs">
            <dt className="truncate" style={{ color: getRarityColor(rarity) }}>{rarity === 'unique' ? 'Única exclusiva: Suárez' : RARITY_LABEL[rarity]}</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-[var(--ui-text-soft)]">{visibleOffer.odds[rarity]}%</dd>
          </div>)}
        </dl>
        <p className="mt-3 text-micro text-[var(--ui-text-faint)]">Banner temporário de Halloween. A Única exclusiva não sai em pacotes nem envelopes.</p>
      </section>

      <GameModal
        open={confirmOpen}
        onOpenChange={open => { if (!busy) setConfirmOpen(open); }}
        title={`Sortear ${drawCount === 1 ? 'uma carta' : `${drawCount} cartas`}?`}
        subtitle="O resultado vai direto para o Álbum; cada sorteio conta para a garantia."
        closeLabel="Fechar confirmação"
        footer={<div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button intent="ghost" disabled={busy} onClick={() => setConfirmOpen(false)}>Cancelar</Button><Button intent="primary" className="w-full sm:w-auto" loading={busy} disabled={coins < price * drawCount} onClick={() => void buy()}><span>Confirmar</span><CoinAmount value={price * drawCount} size={14} className="text-inherit" /></Button></div>}
      >
        <p className="text-center text-sm text-[var(--ui-text-soft)]">{drawCount} {drawCount === 1 ? 'sorteio' : 'sorteios'} de {price.toLocaleString('pt-BR')} moedas cada. Total: <strong className="inline-flex items-center gap-1 text-[var(--ui-text)]"><CoinAmount value={price * drawCount} size={14} /></strong>.</p>
      </GameModal>
      <BannerBatchResultModal draws={drawn} onClose={() => setDrawn(null)} />
    </div>
  );
}
