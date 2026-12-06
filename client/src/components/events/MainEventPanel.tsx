import { amuletByKey } from '@shared/game/amulets';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Check } from 'lucide-react';
import { ALL_UNIQUE_CARDS, DIFFICULTY_LEVELS, getRarityColor, PLAYERS, type Player, type Rarity } from '@shared/game/gameData';
import { GALA_MAIN_EVENT, MAIN_EVENT_BY_ID, mainEventStoreItems, type MainEventId, type MainEventRotation } from '@shared/game/mainEvents';
import { useAlbum, type BannerBatchResult } from '../../contexts/AlbumContext';
import { RARITY_LABEL } from '../album/albumData';
import { CoinAmount } from '../album/AlbumPieces';
import StyledName from '../account/StyledName';
import { Badge, Button, GameModal, Panel, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../../design-system';
import PlayerCard from '../game/PlayerCard';
import { KANE_GALA_PLACEMENT } from '../game/AlbumLevelFrame';
import BannerHero from '../store/BannerHero';
import BannerBatchResultModal from '../store/BannerBatchResultModal';
import BannerPityMeter from '../store/BannerPityMeter';
import MainEventShop from './MainEventShop';
import PanteaoRewards from './PanteaoRewards';
import { ASCENSAO_PRICES } from '@shared/game/ascensaoCatalog';
import PanteaoOverview, { type PanteaoTrialsData } from './PanteaoOverview';
import { PANTEAO_GODS } from '@shared/game/panteao';

const BANNER_HIGHLIGHTS = ['legendary', 'immortal', 'unique'] as const satisfies readonly Rarity[];
const PLAYER_BY_ID = new Map<string, Player>(PLAYERS.map(card => [card.id, card]));

type EventStatus = 'upcoming' | 'active' | 'ended';
interface MainEventData {
  event: { id: string; startsAt: number; endsAt: number; status: EventStatus };
  balance: number;
  ownedItems: string[];
  banner: {
    drawsSinceFeaturedCard: number; totalDraws: number; price: number; pityLimit: number;
    /** The Legendary and Immortal cards on the banner today and tomorrow, from the server. The draw only picks among today's. */
    rotation: { current: MainEventRotation; next: MainEventRotation | null };
  };
  activity: { goalsCredited: number; pointsCredited: number; competitionsCredited: number };
  /** Provas do Panteão do Olimpo (null nos eventos de gols). */
  trials?: PanteaoTrialsData | null;
}
interface DrawResult {
  cardId: string;
  rarity: Rarity;
  pityTriggered: boolean;
  isFeaturedCard: boolean;
  duplicate: boolean;
  albumLevel?: number;
}
function newRequestId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function formatDate(value: number): string {
  const parts = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(value => value.type === type)?.value ?? '';
  return `${part('day')} ${part('month')}`;
}
export function daysLeft(endAt: number): number {
  return Math.max(0, Math.ceil((endAt - Date.now()) / 86_400_000));
}
function apiMessage(error: unknown, currencyName: string): string {
  const code = error instanceof Error ? error.message : '';
  if (code === 'insufficient_balance') return `Seu saldo de ${currencyName} é insuficiente.`;
  if (code === 'invalid_quantity') return 'Escolha de 1 a 10 sorteios.';
  if (code === 'event_not_active') return 'Esta ação fica disponível durante o evento.';
  if (code === 'item_already_owned') return 'Você já tem este item.';
  if (code === 'goal_not_reached') return 'A prova deste nível ainda não foi cumprida.';
  if (code === 'already_consecrated') return 'Este nível já foi conquistado.';
  return 'Não foi possível concluir a ação. Tente novamente.';
}
async function readApi<T>(response: Response): Promise<T> {
  const value = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(value.error || 'request_failed');
  return value;
}

/** Enquadramento da arte atrás do painel de cada evento principal (cada arte tem o seu assunto). */
const PANEL_ART: Record<string, { size: string; position: string }> = {
  'panteao-olimpo-2026': { size: 'cover', position: 'right 45%' },
};
const DEFAULT_PANEL_ART = { size: 'auto 200%', position: 'right 48%' };

export default function MainEventPanel({ eventId = GALA_MAIN_EVENT.id }: { eventId?: MainEventId }) {
  const event = MAIN_EVENT_BY_ID.get(eventId) ?? GALA_MAIN_EVENT;
  const items = Object.entries(mainEventStoreItems(event)).map(([id, item]) => ({ id, ...item }));
  const { album, refresh, refreshMainEventItems } = useAlbum();
  const [data, setData] = useState<MainEventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [drawCount, setDrawCount] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawn, setDrawn] = useState<BannerBatchResult | null>(null);
  const [tab, setTab] = useState('overview');
  const [highlightRarity, setHighlightRarity] = useState<(typeof BANNER_HIGHLIGHTS)[number]>('legendary');
  const [previewTomorrow, setPreviewTomorrow] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const pendingRequestIds = useRef(new Map<string, string>());
  const requestIdFor = (action: string) => {
    let id = pendingRequestIds.current.get(action);
    if (!id) { id = newRequestId(); pendingRequestIds.current.set(action, id); }
    return id;
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    void fetch(`/api/account/main-event?eventId=${encodeURIComponent(event.id)}`, { credentials: 'include' })
      .then(readApi<MainEventData>)
      .then(value => { if (alive) setData(value); })
      .catch(() => { if (alive) setError(`Não foi possível carregar a campanha ${event.name}.`); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [attempt, event.id]);

  // At midnight in Brasília the banner changes: ask the server for the new lineup and go back to "Hoje".
  const rotationEndsAt = data?.banner.rotation.current.endsAt;
  const eventStatus = data?.event.status;
  useEffect(() => {
    if (!rotationEndsAt || eventStatus !== 'active' || rotationEndsAt >= event.endsAt) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      setPreviewTomorrow(false);
      void fetch(`/api/account/main-event?eventId=${encodeURIComponent(event.id)}`, { credentials: 'include' })
        .then(readApi<MainEventData>)
        .then(value => { if (alive) setData(value); })
        .catch(() => undefined);
    }, Math.max(0, rotationEndsAt - Date.now()) + 1_000);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [rotationEndsAt, eventStatus, event.endsAt, event.id]);

  const purchase = async (itemId: string) => {
    setBusy(itemId); setActionError('');
    const item = mainEventStoreItems(event)[itemId];
    try {
      const updated = await readApi<Pick<MainEventData, 'balance' | 'ownedItems'>>(await fetch('/api/account/main-event/purchase', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: event.id, itemId, requestId: requestIdFor(`${event.id}:purchase:${itemId}`) }),
      }));
      pendingRequestIds.current.delete(`${event.id}:purchase:${itemId}`);
      setData(current => current ? { ...current, ...updated } : current);
      if (item?.kind === 'card-frame-set') void refreshMainEventItems(event.id).catch(() => undefined);
      if (item?.kind === 'amulet') toast.success('Amuleto guardado no Inventário.');
    } catch (cause) { setActionError(apiMessage(cause, event.currency.shortName)); }
    finally { setBusy(null); }
  };

  /** O deus cuja foto de perfil acabou de ser liberada (abre o aviso). */
  const [patronPhoto, setPatronPhoto] = useState<string | null>(null);
  const patronGod = PANTEAO_GODS.find(god => god.id === patronPhoto);
  const choosePatron = async (godId: string) => {
    setBusy('patron'); setActionError('');
    try {
      const result = await readApi<{ patron: string }>(await fetch('/api/account/main-event/patron', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: event.id, godId }),
      }));
      setData(current => current?.trials ? { ...current, trials: { ...current.trials, patron: result.patron } } : current);
      setPatronPhoto(result.patron);
      toast.success('Patrono escolhido.');
    } catch (cause) { setActionError(apiMessage(cause, event.currency.shortName)); }
    finally { setBusy(null); }
  };

  const consecrate = async (godId: string) => {
    setBusy(`consecrate:${godId}`); setActionError('');
    try {
      const result = await readApi<{ level: number; state: PanteaoTrialsData }>(await fetch('/api/account/main-event/consecrate', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ godId }),
      }));
      setData(current => current ? { ...current, trials: result.state, balance: current.balance - ASCENSAO_PRICES[result.level - 1] } : current);
      toast.success(['Estilo de nome liberado.', 'Moldura liberada.', 'Capa liberada.'][result.level - 1]);
    } catch (cause) { setActionError(apiMessage(cause, event.currency.shortName)); }
    finally { setBusy(null); }
  };

  const draw = async () => {
    if (!data || data.event.status === 'upcoming' || busy !== null || drawn) return;
    setBusy('draw'); setActionError('');
    try {
      const updated = await readApi<Pick<MainEventData, 'balance' | 'ownedItems' | 'banner'> & { results: DrawResult[]; pageRewards: BannerBatchResult['pageRewards']; price: number }>(await fetch('/api/account/main-event/draw', {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: event.id, quantity: drawCount, requestId: requestIdFor(`${event.id}:draw`) }),
      }));
      pendingRequestIds.current.delete(`${event.id}:draw`);
      setData(current => current ? { ...current, balance: updated.balance, ownedItems: updated.ownedItems, banner: updated.banner } : current);
      setConfirmOpen(false);
      void refresh().catch(() => undefined);
      setDrawn({
        cards: updated.results.map(result => ({ card: { id: result.cardId, isNew: !result.duplicate }, rarity: result.rarity, pityTriggered: result.pityTriggered })),
        dayStart: new Date(data.event.startsAt).toISOString().slice(0, 10),
        price: updated.price,
        pageRewards: updated.pageRewards,
      });
    } catch (cause) { setActionError(apiMessage(cause, event.currency.shortName)); }
    finally { setBusy(null); }
  };

  if (loading && !data) return <div className="space-y-4" aria-label="Carregando evento"><Skeleton className="h-64 w-full rounded-2xl" /><Skeleton className="h-24 w-full rounded-2xl" /></div>;
  if (!data) return <StatusBanner tone="danger" title="Campanha indisponível">{error} <Button type="button" intent="ghost" onClick={() => setAttempt(value => value + 1)} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button></StatusBanner>;

  const pityTarget = data.banner.pityLimit;
  const misses = data.banner.drawsSinceFeaturedCard;
  const owned = new Set(data.ownedItems);
  const active = data.event.status === 'active';
  const featuredCard = [...PLAYERS, ...ALL_UNIQUE_CARDS].find(card => card.id === event.banner.featuredCardId);
  const featuredName = event.banner.featuredName;
  // The lineup comes from the server, which draws from it: what is shown is what can drop.
  const rotation = previewTomorrow && data.banner.rotation.next ? data.banner.rotation.next : data.banner.rotation.current;
  const canPreviewTomorrow = active && data.banner.rotation.next !== null;
  const bannerHighlights = highlightRarity === 'unique'
    ? featuredCard ? [featuredCard] : []
    : rotation.cards[highlightRarity].map(id => PLAYER_BY_ID.get(id)).filter((card): card is Player => card !== undefined);
  const difficultyNames = event.activity.difficultyIds.map(id => DIFFICULTY_LEVELS.find(level => level.id === id)?.name ?? id).join(' ou ');
  const modeLabel = event.activity.modes.map(mode => mode === 'online' ? 'Multiplayer' : 'Solo').join(' e ');
  const rarityNames: Record<Rarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal', unique: 'Única' };
  const bannerOdds: Rarity[] = ['unique', 'immortal', 'legendary', 'gold', 'silver', 'bronze'];
  const currencyName = (amount: number) => amount === 1 ? event.currency.shortName : event.currency.pluralName;
  const panelArt = PANEL_ART[event.id] ?? DEFAULT_PANEL_ART;
  const currency = (amount: number) => <span className="inline-flex items-center gap-1.5 font-game font-bold tabular-nums text-[var(--ui-brand-strong)]"><img src={event.currency.icon} alt="" aria-hidden="true" className="size-5 object-contain" />{amount.toLocaleString('pt-BR')} {currencyName(amount)}</span>;
  const bannerDate = data.event.status === 'upcoming' ? data.event.startsAt : data.event.endsAt;
  const bannerDateLabel = data.event.status === 'upcoming' ? 'Abre em' : data.event.status === 'active' ? 'Encerra em' : 'Encerrou em';
  const remainingDays = daysLeft(data.event.endsAt);
  const bannerPreviewMessage = data.event.status === 'upcoming'
    ? `Cada tentativa custa ${data.banner.price} ${currencyName(data.banner.price)}. O sorteio abre junto com a campanha.`
    : 'O banner desta edição foi encerrado.';
  return (
    <div className="space-y-4">
      {error ? <StatusBanner tone="warning" title="A campanha pode estar desatualizada">{error} <Button type="button" intent="ghost" onClick={() => setAttempt(value => value + 1)} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button></StatusBanner> : null}
      {actionError ? <StatusBanner tone="danger" title="Ação não concluída">{actionError}</StatusBanner> : null}
      {data.event.status === 'ended' ? <StatusBanner tone="warning" title="Evento encerrado">Você não ganha mais {event.currency.shortName} nem prêmios deste evento. O saldo que sobrou ainda pode ser gasto na Loja e no Banner.</StatusBanner> : null}

      <Panel tone="accent" className="relative isolate overflow-hidden border-[var(--ui-brand-line)] p-0 shadow-[var(--ui-shadow-panel)]" style={{
        backgroundImage: `linear-gradient(90deg, rgba(8,8,16,.91) 0%, rgba(8,8,16,.72) 48%, rgba(8,8,16,.18) 100%), url("${event.homeCardImage}")`,
        backgroundSize: `100% 100%, ${panelArt.size}`,
        backgroundPosition: `center, ${panelArt.position}`,
      }}>
        <div className="relative flex min-h-60 flex-col justify-between p-8 sm:min-h-72 sm:px-7 sm:py-10 xl:min-h-80 xl:px-12">
          <div>
            <h2 className="font-display text-heading uppercase leading-none tracking-display text-[var(--ui-text)] sm:text-display">{event.name}</h2>
            <p className="mt-2 max-w-[42rem] text-body-sm leading-ui-snug text-[var(--ui-text-soft)]">{event.summary}</p>
          </div>
          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <img src={event.currency.icon} alt="" aria-hidden="true" className="size-12 shrink-0 object-contain sm:size-14" />
              <div className="min-w-0">
                <p className="ui-section-label">Seu {event.currency.shortName}</p>
                <p className="mt-1 font-display text-heading leading-none tabular-nums text-[var(--ui-text)] sm:text-display">
                  {data.balance.toLocaleString('pt-BR')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <Tabs value={tab} onValueChange={setTab} className="ui-tabs-root--side space-y-3 xl:space-y-0">
        <TabList aria-label="Seções da campanha" className="ui-tabs--equal ui-tabs--side">
          <Tab value="overview" className="min-h-12 px-1 py-3 text-caption font-bold sm:text-body-sm xl:justify-start xl:px-4">Visão geral</Tab>
          {event.activity.kind === 'trials' ? <Tab value="rewards" className="min-h-12 px-1 py-3 text-caption font-bold sm:text-body-sm xl:justify-start xl:px-4">Prêmios</Tab> : null}
          <Tab value="shop" className="min-h-12 px-1 py-3 text-caption font-bold sm:text-body-sm xl:justify-start xl:px-4">Loja</Tab>
          <Tab value="banner" className="min-h-12 px-1 py-3 text-caption font-bold sm:text-body-sm xl:justify-start xl:px-4">Banner</Tab>
        </TabList>

        <TabPanel value="overview" className="grid items-start gap-3 pt-0 md:grid-cols-2">
          {event.activity.kind === 'trials' ? (data.trials ? <PanteaoOverview data={data.trials} ascension={{ onConsecrate: consecrate, busyGod: busy?.startsWith('consecrate:') ? busy : null, balance: data.balance, open: data.event.status === 'active', error: actionError }} patron={{ onChoose: choosePatron, busy: busy === 'patron', error: actionError, open: data.event.status === 'active' }} /> : <StatusBanner tone="warning" title="Provas indisponíveis">Não foi possível carregar o seu progresso agora.</StatusBanner>) : <>
          <Panel className="overflow-hidden p-0">
            <div className="border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5"><h3 className="font-display text-title-sm uppercase tracking-caps">Seu progresso</h3></div>
            <dl className="grid grid-cols-3 divide-x divide-[var(--ui-line-subtle)]">
              <div className="min-w-0 px-3 py-4 sm:px-5"><dd className="font-display text-heading leading-none tabular-nums text-[var(--ui-text)]">{data.activity.goalsCredited.toLocaleString('pt-BR')}</dd><dt className="mt-2 text-caption font-bold uppercase tracking-caps leading-ui-tight text-[var(--ui-text-muted)]">Gols</dt></div>
              <div className="min-w-0 px-3 py-4 sm:px-5"><dd className="font-display text-heading leading-none tabular-nums text-[var(--ui-text)]">{data.activity.competitionsCredited.toLocaleString('pt-BR')}</dd><dt className="mt-2 text-caption font-bold uppercase tracking-caps leading-ui-tight text-[var(--ui-text-muted)]">Competições</dt></div>
              <div className="min-w-0 px-3 py-4 sm:px-5"><dd className="font-display text-heading leading-none tabular-nums text-[var(--ui-text)]">{data.ownedItems.length}/{items.filter(item => item.kind !== 'amulet').length}</dd><dt className="mt-2 text-caption font-bold uppercase tracking-caps leading-ui-tight text-[var(--ui-text-muted)]">Recompensas</dt></div>
            </dl>
          </Panel>

          <Panel tone="accent" className="overflow-hidden p-0">
            <div className="border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5">
              <h3 className="font-display text-title-sm uppercase tracking-caps">Como ganhar {event.currency.shortName}</h3>
            </div>
            <div>
              <div className="p-4 sm:p-5">
                <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] items-center gap-1 rounded-(--ui-radius-md) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3 py-4 sm:px-5">
                  <div className="flex min-w-0 flex-col items-center text-center"><span className="ui-section-label min-h-4">A CADA GOL</span><p className="mt-1 inline-flex h-7 items-center justify-center gap-1 whitespace-nowrap font-display text-title leading-none tabular-nums">1 <span className="font-ui text-body-sm font-semibold leading-none">GOL</span></p></div>
                  <ArrowRight size={20} aria-hidden="true" className="mx-auto text-[var(--ui-brand-strong)]" />
                  <div className="flex min-w-0 flex-col items-center text-center"><span className="ui-section-label min-h-4">VOCÊ GANHA</span><p className="mt-1 inline-flex h-7 items-center justify-center gap-1 whitespace-nowrap font-display text-title leading-none tabular-nums text-[var(--ui-brand-strong)]"><img src={event.currency.icon} alt="" aria-hidden="true" className="size-6 shrink-0 object-contain" />{event.activity.pointsPerGoal} <span className="font-ui text-body-sm font-semibold leading-none">{event.currency.shortName}</span></p></div>
                </div>
              </div>
              <div className="border-t border-[var(--ui-line-subtle)] p-4 sm:p-5">
                <p className="ui-section-label">REQUISITOS DA COMPETIÇÃO</p>
                <dl className="mt-1 divide-y divide-[var(--ui-line-subtle)]">
                  <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-body-sm text-[var(--ui-text-muted)]">Modo</dt><dd className="text-body-sm font-semibold">{modeLabel}</dd></div>
                  <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-body-sm text-[var(--ui-text-muted)]">Dificuldade</dt><dd className="text-body-sm font-semibold text-right">{difficultyNames}</dd></div>
                  <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-body-sm text-[var(--ui-text-muted)]">Condição</dt><dd className="text-body-sm font-semibold text-right">Concluir a competição</dd></div>
                </dl>
              </div>
            </div>
            <div className="border-t border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3 text-body-sm leading-ui-normal text-[var(--ui-text-muted)]">Parciais e abandonadas não rendem Prestígio.</div>
          </Panel>
          </>}
        </TabPanel>

        {event.activity.kind === 'trials' && data.trials ? (
          <TabPanel value="rewards" className="pt-0">
            <PanteaoRewards seals={data.trials.seals} apexes={data.trials.apexes} />
          </TabPanel>
        ) : null}

        <TabPanel value="shop" className="pt-0">
          <MainEventShop items={items} owned={owned} balance={data.balance} active={data.event.status !== 'upcoming'} busyId={busy} featuredName={featuredName} currency={currency} coinIcon={event.currency.icon} onPurchase={id => void purchase(id)} />
        </TabPanel>

        <TabPanel value="banner" className="space-y-4 pt-0">
          <BannerHero
            bannerNumber={1}
            bannerLabel={event.name}
            rotationDate={{ date: formatDate(bannerDate), time: '' }}
            preview={data.event.status === 'upcoming'}
            previewMessage={bannerPreviewMessage}
            dateLabel={bannerDateLabel}
            featuredCard={featuredCard}
            price={data.banner.price}
            drawCount={drawCount}
            onDrawCountChange={setDrawCount}
            currency={{ icon: event.currency.icon, singular: event.currency.shortName, plural: event.currency.pluralName }}
            coins={data.balance}
            busy={busy === 'draw'}
            onDraw={() => setConfirmOpen(true)}
          />
          <BannerPityMeter misses={misses} limit={pityTarget} guarantee={`${featuredName} é garantido até o ${pityTarget}º sorteio.`} missLabel={featuredName} />

          <section aria-labelledby="main-event-banner-highlights" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="main-event-banner-highlights" className="text-base font-semibold text-[var(--ui-text)]">Cartas em destaque</h3>
              {canPreviewTomorrow ? (
                // Kane is fixed, so on his tab the switch is hidden but keeps its space: the title must not move.
                <div role="group" aria-label="Escolher dia do banner para visualizar" className={`inline-flex rounded-xl border border-[var(--ui-line-subtle)] p-1 ${highlightRarity === 'unique' ? 'invisible' : ''}`}>
                  <button type="button" aria-pressed={!previewTomorrow} onClick={() => setPreviewTomorrow(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!previewTomorrow ? 'bg-[var(--ui-surface-2)] text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>Hoje</button>
                  <button type="button" aria-pressed={previewTomorrow} onClick={() => setPreviewTomorrow(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${previewTomorrow ? 'bg-[var(--ui-surface-2)] text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>Amanhã</button>
                </div>
              ) : null}
            </div>
            <div role="group" aria-label="Filtrar cartas em destaque" className="flex border-b border-[var(--ui-line-subtle)]">
              {BANNER_HIGHLIGHTS.map(rarity => {
                const selected = highlightRarity === rarity;
                const title = rarity === 'unique' ? 'Única' : RARITY_LABEL[rarity];
                return <button key={rarity} type="button" aria-pressed={selected} onClick={() => setHighlightRarity(rarity)} className={`relative flex min-h-11 min-w-0 flex-1 items-center justify-center px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ui-brand)] ${selected ? '' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'}`} style={selected ? { color: getRarityColor(rarity) } : undefined}>
                  <span className="truncate">{title}</span>
                  {selected ? <span aria-hidden="true" className="absolute inset-x-3 bottom-[-1px] h-0.5 rounded-full" style={{ backgroundColor: getRarityColor(rarity) }} /> : null}
                </button>;
              })}
            </div>
            {bannerHighlights.length ? <div className={`grid justify-items-center gap-x-3 gap-y-4 pt-1 xl:flex xl:flex-wrap xl:justify-center xl:gap-x-6 ${highlightRarity === 'unique' ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]'}`}>
              {bannerHighlights.map(card => <div key={card.id} className="flex min-w-0 flex-col items-center">
                <PlayerCard player={card} lite scale={0.68} />
                <span className="mt-1.5 max-w-full truncate text-center text-micro font-bold" style={{ color: getRarityColor(highlightRarity) }}>{card.shortName}</span>
                <span className="mt-1 flex min-h-4 items-center justify-center gap-1 text-micro font-semibold text-[var(--ui-success)]">{album?.stickers.has(card.id) ? <><Check size={12} aria-hidden="true" /><span>Já tem</span></> : null}</span>
              </div>)}
            </div> : null}
            {highlightRarity !== 'unique' && previewTomorrow && data.banner.rotation.next ? <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
              {`Prévia: estas cartas entram no banner à meia-noite de ${formatDate(data.banner.rotation.next.startsAt)}, horário de Brasília.`}
            </p> : null}
          </section>

          <section aria-labelledby="main-event-banner-odds" className="border-t border-[var(--ui-line-subtle)] pt-4">
            <h3 id="main-event-banner-odds" className="text-xs font-bold uppercase text-[var(--ui-text-soft)]">Chances por sorteio</h3>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 xl:grid-cols-6">
              {bannerOdds.map(rarity => <div key={rarity} className="flex min-w-0 items-center justify-between gap-2 text-xs">
                <dt className="truncate" style={{ color: getRarityColor(rarity) }}>{rarity === 'unique' ? featuredName : rarityNames[rarity]}</dt>
                <dd className="shrink-0 font-semibold tabular-nums text-[var(--ui-text-soft)]">{event.banner.rarityOdds[rarity]}%</dd>
              </div>)}
            </dl>
          </section>
        </TabPanel>
      </Tabs>

      <GameModal
        open={patronGod !== undefined}
        onOpenChange={open => { if (!open) setPatronPhoto(null); }}
        title="Foto de perfil liberada"
        subtitle={patronGod ? `${patronGod.name} é o seu patrono` : undefined}
        footer={<Button type="button" intent="primary" onClick={() => setPatronPhoto(null)}>Entendi</Button>}
      >
        {patronGod ? (
          <div className="grid place-items-center gap-4 py-2 text-center">
            <span className="grid size-36 place-items-center overflow-hidden rounded-full border-2" style={{ borderColor: patronGod.color, background: `radial-gradient(circle, ${patronGod.color}33, var(--ui-surface-inset))` }}>
              <img src={`/avatars/olimpo/${patronGod.id}.webp`} alt={`Foto de ${patronGod.name}`} className="size-full object-contain" draggable={false} />
            </span>
            <p className="max-w-[28ch] text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">Para usar, abra <b>Personalizar perfil</b>, escolha <b>Foto</b> e toque na aba <b>Evento</b>.</p>
          </div>
        ) : null}
      </GameModal>

      <GameModal
        open={confirmOpen}
        onOpenChange={open => { if (busy !== 'draw') setConfirmOpen(open); }}
        title={`Sortear ${drawCount === 1 ? 'uma carta' : `${drawCount} cartas`}?`}
        subtitle="O resultado vai direto para o Álbum; cada sorteio conta para a garantia."
        closeLabel="Fechar confirmação"
        footer={<div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button intent="ghost" disabled={busy === 'draw'} onClick={() => setConfirmOpen(false)}>Cancelar</Button><Button intent="primary" className="w-full sm:w-auto" loading={busy === 'draw'} disabled={data.balance < data.banner.price * drawCount} onClick={() => void draw()}><span>Confirmar</span><CoinAmount value={data.banner.price * drawCount} size={14} className="text-inherit" /></Button></div>}
      >
        <p className="text-center text-sm text-[var(--ui-text-soft)]">{drawCount} {drawCount === 1 ? 'sorteio' : 'sorteios'} de {data.banner.price.toLocaleString('pt-BR')} {currencyName(data.banner.price)} cada. Total: <strong className="inline-flex align-middle items-center gap-1 text-[var(--ui-text)]"><CoinAmount value={data.banner.price * drawCount} size={14} /></strong>.</p>
      </GameModal>
      <BannerBatchResultModal draws={drawn} onClose={() => setDrawn(null)} />
    </div>
  );
}
