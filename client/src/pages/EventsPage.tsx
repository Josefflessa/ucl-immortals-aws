// UCL Immortals — Events page
// Every account event in one place: what is running now, what is coming and what
// is over (ended, or already completed by the account), each with its challenges
// and the reward it unlocks.

import { useEffect, useRef, useState } from 'react';
import { useGame } from '../contexts/GameContext';
import { useAccount, type EventsPayload, type GameEventState } from '../contexts/AccountContext';
import { MAIN_EVENTS, mainEventStatus } from '@shared/game/mainEvents';
import EventArchive from '../components/account/EventArchive';
import { CardRewardEventCard, ChoiceEventCard, ClashSkinRewardEventCard, CoachRewardEventCard, CrestRewardEventCard, PitchRewardEventCard, EventCard, NameStyleEventCard, EventPair } from '../components/account/GameEvents';
import MainEventPanel, { daysLeft, formatDate } from '../components/events/MainEventPanel';
import { cn } from '../lib/utils';
import { AppShell, Button, EmptyState, PageContainer, SectionHeader, Select, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';

type EventStatus = GameEventState['status'];

/** The account already got what the event gives (a name style event counts once the style is picked). */
function rewardObtained(event: GameEventState): boolean {
  if (event.rewardNameStyles) return !!event.chosenKey;
  if (event.frameKey || event.rewardProfileCoverKey) {
    return (!event.frameKey || event.frameUnlocked)
      && (!event.rewardProfileCoverKey || !!event.coverUnlocked)
      && (!event.rewardCardId || event.cardUnlocked)
      && (!event.rewardNameStyleKey || !!event.nameStyleUnlocked);
  }
  if (event.rewardCoachId) return !!event.coachUnlocked;
  return event.cardUnlocked || event.crestUnlocked || !!event.pitchUnlocked || !!event.clashSkinUnlocked;
}

/** The tab an event lives in: finished events (ended or completed with the reward in hand) go to 'ended'. */
function sectionOf(event: GameEventState): EventStatus {
  if (event.status === 'ended') return 'ended';
  return event.status === 'active' && event.completed && rewardObtained(event) ? 'ended' : event.status;
}

const SECTIONS: { status: EventStatus; title: string; emptyTitle: string; empty: string }[] = [
  { status: 'active', title: 'Em andamento', emptyTitle: 'Nenhum evento em andamento', empty: 'Nenhum evento acontecendo agora. Fique de olho: os próximos aparecem em "Em breve".' },
  { status: 'upcoming', title: 'Em breve', emptyTitle: 'Nenhum evento a caminho', empty: 'Nenhum evento anunciado por enquanto.' },
  { status: 'ended', title: 'Encerrados', emptyTitle: 'Nenhum evento encerrado', empty: 'Os eventos que terminarem ou que você concluir ficam guardados aqui.' },
];

/** The events: the main event on its own screen and the mini-events on another one (two buttons on the home). */
const MAIN_STATUS_LABEL = { active: 'Em andamento', upcoming: 'Em breve', ended: 'Encerrado' } as const;

/** Os eventos principais: um de cada vez, com a troca no topo. O atual vem primeiro e os encerrados continuam a um toque, com o saldo que sobrou. */
function MainEventsSection({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string) => void }) {
  if (!MAIN_EVENTS.length) return <EmptyState title="Nenhum evento principal" description="As próximas campanhas aparecem aqui quando forem anunciadas." />;
  const events = [...MAIN_EVENTS].sort((a, b) => Number(mainEventStatus(a) === 'ended') - Number(mainEventStatus(b) === 'ended') || b.startsAt - a.startsAt);
  const selected = events.find(event => event.id === selectedId) ?? events[0];
  return (
    <div className="space-y-5">
      <Select
        value={selected.id}
        onValueChange={onSelect}
        aria-label="Evento principal"
        className="h-auto min-h-16 w-full py-2.5 sm:max-w-md"
        options={events.map(event => {
          const status = mainEventStatus(event);
          const remaining = daysLeft(event.endsAt);
          return {
            value: event.id,
            label: (
              <span className="flex min-w-0 flex-col gap-1 text-left">
                <span className="flex items-center gap-2">
                  <b className="truncate text-body-sm">{event.name}</b>
                  <span className={cn('shrink-0 rounded-full px-2 text-[10px] font-bold uppercase leading-5 tracking-caps', status === 'active' ? 'bg-[var(--ui-success)]/20 text-[var(--ui-success)]' : 'bg-[var(--ui-surface-inset)] text-[var(--ui-text-muted)]')}>{MAIN_STATUS_LABEL[status]}</span>
                </span>
                <span className="text-caption font-medium text-[var(--ui-text-muted)]">
                  {formatDate(event.startsAt)} → {formatDate(event.endsAt)}{status === 'active' ? ` · Restam ${remaining} ${remaining === 1 ? 'dia' : 'dias'}` : status === 'ended' ? ' · Saldo ainda gastável na Loja' : ''}
                </span>
              </span>
            ),
          };
        })}
      />
      <MainEventPanel key={selected.id} eventId={selected.id} />
    </div>
  );
}

export default function EventsPage({ category }: { category: 'main' | 'minor' }) {
  const { state, dispatch } = useGame();
  const { account, loading, getEvents, peekEvents, chooseEventOption, updateProfile } = useAccount();
  const [payload, setPayload] = useState<EventsPayload | null>(() => peekEvents());
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<EventStatus>('active');
  const [mainEventId, setMainEventId] = useState<string | null>(null);
  const accountId = account?.id ?? null;
  const userSelectedTab = useRef(false);

  useEffect(() => {
    if (userSelectedTab.current || state.patchNoteTarget !== 'mini-evento-neon' || !payload) return;
    const event = payload.events.find(item => item.id === 'noites-de-neon-2026');
    if (event) setTab(sectionOf(event));
  }, [state.patchNoteTarget, payload]);

  // Events belong to an account; without one there is nothing to show.
  useEffect(() => {
    if (!loading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [accountId, dispatch, loading]);

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    const cached = peekEvents();
    setPayload(cached);
    setError('');
    void getEvents()
      .then(result => { if (active) setPayload(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Não foi possível carregar os eventos.'); });
    return () => { active = false; };
  }, [accountId, attempt, getEvents, peekEvents]);

  const choose = async (eventId: string, choice: string) => {
    setPayload(await chooseEventOption(eventId, choice));
  };

  const equip = async (frameKey: string, backgroundKey?: string, coverKey?: string) => {
    await updateProfile({
      avatarFrameKey: frameKey,
      ...(backgroundKey ? { avatarBackgroundKey: backgroundKey } : {}),
      ...(coverKey ? { coverKey } : {}),
    });
    setPayload(current => current ? { ...current, equippedFrame: frameKey, ...(coverKey ? { equippedCover: coverKey } : {}) } : current);
  };

  const renderCard = (event: GameEventState) => payload
    ? event.rewardNameStyles
      ? <NameStyleEventCard key={event.id} event={event} playerName={account?.displayName ?? ''} onChoose={choice => choose(event.id, choice)} />
      : event.choices
        ? <ChoiceEventCard key={event.id} event={event} onChoose={choice => choose(event.id, choice)} />
        : event.rewardCoachId
          ? <CoachRewardEventCard key={event.id} event={event} />
          : event.rewardClashSkinKey
            ? <ClashSkinRewardEventCard key={event.id} event={event} />
            : event.rewardPitchKey
            ? <PitchRewardEventCard key={event.id} event={event} />
            : event.rewardCrestId
              ? <CrestRewardEventCard key={event.id} event={event} />
              : event.rewardCardId && !event.frameKey
                ? <CardRewardEventCard key={event.id} event={event} />
                : <EventCard key={event.id} event={event} equippedFrame={payload.equippedFrame} equippedBackground={account?.avatarBackgroundKey} equippedCover={payload.equippedCover ?? account?.coverKey} onEquip={equip} />
    : null;

  return (
    <AppShell>
      {/* Same shell and header as the other account screens. */}
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader title={category === 'main' ? 'Evento principal' : 'Mini-eventos'} />
        {category === 'main' ? <MainEventsSection selectedId={mainEventId} onSelect={setMainEventId} /> : (
            <div className="space-y-4">
              {error ? <StatusBanner tone="warning" title="Os mini-eventos podem estar desatualizados">
                {error}{' '}
                <Button type="button" intent="ghost" onClick={() => setAttempt(value => value + 1)} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button>
              </StatusBanner> : null}
              {!payload ? <div className="space-y-3" aria-label="Carregando mini-eventos"><Skeleton className="h-[320px] w-full rounded-2xl" /></div> : <Tabs value={tab} onValueChange={value => { userSelectedTab.current = true; setTab(value as EventStatus); }} className="ui-tabs-root--side">
                <TabList aria-label="Situação dos mini-eventos" className="ui-tabs--equal ui-tabs--side">
                  {SECTIONS.map(section => {
                    const count = payload.events.filter(event => sectionOf(event) === section.status).length;
                    return <Tab key={section.status} value={section.status} title={section.title} className="inline-flex items-center justify-center gap-1.5 xl:justify-between">
                      {section.title}{count > 0 ? <span className="tabular-nums opacity-70">{count}</span> : null}
                    </Tab>;
                  })}
                </TabList>
                {SECTIONS.map(section => {
                  const events = payload.events
                    .filter(event => sectionOf(event) === section.status)
                    .sort((a, b) => section.status === 'upcoming' ? a.startsAt - b.startsAt
                      : section.status === 'active' ? a.endsAt - b.endsAt
                      : b.endsAt - a.endsAt);
                  return (
                    <TabPanel key={section.status} value={section.status} className={cn('space-y-3 pt-4', section.status === 'active' && events.length > 0 && 'pc-event-grid xl:grid xl:grid-cols-2 xl:items-stretch xl:gap-4 xl:space-y-0')}>
                      {events.length === 0
                        ? <EmptyState title={section.emptyTitle} description={section.empty} />
                        : section.status === 'active'
                          ? Array.from({ length: Math.ceil(events.length / 2) }, (_, pair) => <EventPair key={pair}>{events.slice(pair * 2, pair * 2 + 2).map(renderCard)}</EventPair>)
                          : <EventArchive initialEventId={state.patchNoteTarget === 'mini-evento-neon' ? 'noites-de-neon-2026' : undefined} variant={section.status === 'ended' ? 'ended' : 'upcoming'} events={events} isCollected={rewardObtained} renderCard={renderCard} />}
                    </TabPanel>
                  );
                })}
              </Tabs>}
            </div>
        )}
      </PageContainer>
    </AppShell>
  );
}
