import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import GuestHeader from "./components/account/GuestHeader";
import { useChromeHidden } from "./lib/chrome";
import { useTabSlide } from "./lib/useTabSlide";
import { scheduleScreenWarm, showPreparedScreen } from "./lib/warmScreen";
import { preloadMerchantMedia } from "./lib/merchantMedia";
import { music, musicZoneForPhase } from "./audio/musicPlayer";
import { warmAccountScreens, warmClashSkin, warmGameArt, warmGoalSkin } from "./lib/appPrefetch";
import { preloadPlayerCardArtwork, preloadProfileLooks } from "./lib/cardPreload";
import { currentSeason } from "@shared/game/seasons";
import { loadFirstScreenArt, loadFonts, loadStoreScreens, paintSplash, runBoot, type BootStep } from "./lib/bootLoader";
import { Toaster } from "@/components/ui/sonner";
import { GameProvider, useGame } from "./contexts/GameContext";
import { AccountProvider, api, useAccount } from "./contexts/AccountContext";
import { ALL_UNIQUE_CARDS, UNIQUE_CARDS, type Player } from "@shared/game/gameData";
import { SquadDrawOverlay } from "./components/custom/CustomDrawOverlays";
import { AlbumProvider, useAlbum } from "./contexts/AlbumContext";
import AlbumGrantsPrompt from "./components/album/AlbumGrantsPrompt";
import ErrorBoundary from "./components/ErrorBoundary";
import InstallPrompt from "./components/InstallPrompt";
import MenuPage from "./pages/MenuPage";
import { createCompetitionFormat } from "@shared/game/competition";
import RoomInvitationPrompt from "./components/account/RoomInvitationPrompt";
import TradeInvitePrompt from "./components/social/TradeInvitePrompt";
import AccountHeader from "./components/account/AccountHeader";
import AccountBackdrop from "./components/account/AccountBackdrop";
import AccountTabBar, { type AccountNavigationTab } from "./components/account/AccountTabBar";
import { AccountGateProvider, GUEST_TAB_FEATURES, useAccountGate } from "./components/account/AccountGate";
import { useWideNav } from "./lib/navSlot";
import { preloadDailyRewards } from "./components/account/DailyRewards";

// Every screen is imported statically on purpose: per-screen code-splitting
// showed an empty screen for a moment on every phase change, which
// happens all the time in a session (see commit 4b629b4).
import AlbumPage from "./pages/AlbumPage";
import StorePage from "./pages/StorePage";
import AchievementsPage from "./pages/AchievementsPage";
import EventsPage from "./pages/EventsPage";
import InventoryPage from "./pages/InventoryPage";
import SetupPage from "./pages/SetupPage";
import TournamentFormatPage from "./pages/TournamentFormatPage";
import CustomModelsPage from "./pages/CustomModelsPage";
import AlbumPickPage from "./pages/AlbumPickPage";
import { HiddenCardInfoContext } from "./components/game/hiddenCardInfo";
import AuctionBoard from "./components/game/AuctionBoard";
import CrestPage from "./pages/CrestPage";
import CoachPage from "./pages/CoachPage";
import FormationPage from "./pages/FormationPage";
import DraftPage from "./pages/DraftPage";
import SquadReviewPage from "./pages/SquadReviewPage";
import LeaguePage from "./pages/LeaguePage";
import SurvivalPage from "./pages/SurvivalPage";
import ReportPage from "./pages/ReportPage";
import MatchSimPage from "./pages/MatchSimPage";
import AccountPage, { AccountSectionPage } from "./pages/AccountPage";
import SeasonPage from "./pages/SeasonPage";
import NovidadesPage from "./pages/NovidadesPage";
import GuidePage from "./pages/GuidePage";
import TutorialDriver from "./components/tutorial/TutorialDriver";
import { countsPlaytime } from "./contexts/game/tutorialGuard";
import NovidadesPrompt from "./components/novidades/NovidadesPrompt";

const ACCOUNT_PAGE_PHASES = new Set(['menu', 'account', 'album', 'store', 'achievements', 'events', 'mini_events', 'inventory', 'season', 'novidades', 'como_jogar']);
const PLAYTIME_PHASES = new Set(['draft', 'squad_review', 'league', 'knockout', 'match_sim', 'report']);
const PLAYTIME_HEARTBEAT_INTERVAL_MS = 120_000;

/** The main tab a screen belongs to; screens reached from a tab's content (Conquistas, Eventos) belong to none. */
// The tabs in the order the phone bar draws them (see AccountTabBar), with Início in the middle. Only the phone slides between tabs.
const PHONE_TAB_ORDER = ['store', 'album', 'home', 'records', 'friends'] as const;

function activeMainTab(phase: string, accountSection: AccountNavigationTab): AccountNavigationTab | null {
  switch (phase) {
    case 'menu': return 'home';
    case 'store': return 'store';
    case 'inventory': return 'inventory';
    case 'album': return 'album';
    case 'account': return accountSection;
    default: return null;
  }
}

// Pré-carrega a moldura + texturas das cartas uma vez (cacheia; evita "flash" na primeira carta).
['card-frame', 'bg-bronze', 'bg-prata', 'bg-ouro', 'bg-lendario', 'bg-imortal'].forEach((n) => {
  const img = new Image();
  img.src = `/cards/${n}.webp`;
});

// Modal aberto não pode deixar a página por baixo continuar rolando. O lock é
// centralizado aqui para cobrir tanto os modais do design system quanto os
// overlays legados que usam apenas `fixed inset-0`, sem bloquear o scroll
// interno do próprio modal.
const OPEN_MODAL_SELECTOR = '.ui-modal-backdrop, .fixed.inset-0, [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

function ModalScrollLock() {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
    };
    // Modern browsers can reserve the scrollbar gutter even while overflow is
    // locked. When that is available, changing modal state no longer changes
    // the page width, so the shop grid does not need a forced repaint.
    const hasStableScrollbarGutter = typeof CSS !== 'undefined'
      && typeof CSS.supports === 'function'
      && CSS.supports('scrollbar-gutter: stable');
    let locked = false;

    const scrollbarCompensation = () => Math.max(0, window.innerWidth - html.clientWidth);

    const setLocked = (next: boolean) => {
      if (next === locked) return;
      locked = next;
      if (next) {
        // Keep the document in its normal flow. Fixing the body and restoring
        // it with window.scrollTo caused the whole home screen to repaint/
        // flash whenever a modal was closed. Keep a stable gutter when the
        // browser supports it; older browsers use the measured fallback.
        html.style.overflow = 'hidden';
        body.style.overflow = 'hidden';
        if (hasStableScrollbarGutter) {
          body.style.paddingRight = previous.bodyPaddingRight;
        } else {
          const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
          const scrollbarWidth = scrollbarCompensation();
          body.style.paddingRight = scrollbarWidth > 0
            ? `${currentPaddingRight + scrollbarWidth}px`
            : previous.bodyPaddingRight;
        }
        return;
      }
      html.style.overflow = previous.htmlOverflow;
      body.style.overflow = previous.bodyOverflow;
      body.style.paddingRight = previous.bodyPaddingRight;
    };

    const update = () => setLocked(document.querySelector(OPEN_MODAL_SELECTOR) !== null);
    const observer = new MutationObserver(update);
    update();
    observer.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-state'] });

    return () => {
      observer.disconnect();
      setLocked(false);
    };
  }, []);

  return null;
}

function usePreparedHubScreen(accountId: string | undefined, active: boolean, home: boolean, retain: boolean, delay: number) {
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  const wasActive = useRef(false);
  useEffect(() => {
    if (!retain) { setPreparedFor(null); return undefined; }
    if (active && accountId) { setPreparedFor(accountId); return undefined; }
    if (!accountId || !home || preparedFor === accountId) return undefined;
    return scheduleScreenWarm(delay, () => startTransition(() => setPreparedFor(accountId)));
  }, [accountId, active, home, retain, preparedFor, delay]);
  useLayoutEffect(() => {
    // A portal can outlive its hidden screen. Dispose it when navigation occurs with a dialog open.
    if (wasActive.current && !active && document.querySelector('[role="dialog"], [role="alertdialog"]')) setPreparedFor(null);
    wasActive.current = active;
  }, [active]);
  return showPreparedScreen(active, retain, accountId, preparedFor);
}

const HIDDEN_HUB_SCREEN = { position: 'fixed', inset: 0, visibility: 'hidden', pointerEvents: 'none', overflow: 'hidden' } as const;

function GameRouter() {
  const { state, dispatch } = useGame();
  const { account, loading: accountLoading } = useAccount();
  const { requireAccount } = useAccountGate();
  const wideNav = useWideNav();
  const chromeHidden = useChromeHidden();
  const playtimeActive = !!account && !!state.playerTeam && PLAYTIME_PHASES.has(state.phase) && countsPlaytime(state);
  // Accounts play a fixed format but choose the difficulty (the 'setup' page).
  const accountOnLegacySetup = !!account && state.phase === 'format';
  const visiblePhase = accountOnLegacySetup ? 'setup' : state.phase;
  const isHomePhase = visiblePhase === 'menu' || visiblePhase === 'lobby';
  const isAlbumPhase = visiblePhase === 'album';
  const isSocialPhase = visiblePhase === 'account' && state.accountSection === 'friends';
  const isStorePhase = visiblePhase === 'store';
  const isRankingPhase = visiblePhase === 'account' && state.accountSection === 'records';
  const retainHubScreens = ACCOUNT_PAGE_PHASES.has(visiblePhase);
  const homeForPreparation = visiblePhase === 'menu';
  const albumReady = usePreparedHubScreen(account?.id, isAlbumPhase, homeForPreparation, retainHubScreens, 2000);
  const socialReady = usePreparedHubScreen(account?.id, isSocialPhase, homeForPreparation && albumReady, retainHubScreens, 2000);
  const storeReady = usePreparedHubScreen(account?.id, isStorePhase, homeForPreparation && albumReady && socialReady, retainHubScreens, 2000);
  const rankingReady = usePreparedHubScreen(account?.id, isRankingPhase, homeForPreparation && albumReady && socialReady && storeReady, retainHubScreens, 2000);

  // Cada "página" é uma fase (state.phase). Ao trocar de fase, a janela mantinha o
  // scroll da fase anterior (ex.: rolou lá no fim do Escudo → o Treinador abria no meio).
  // Volta ao topo sempre que a fase muda, pra cada etapa começar do começo.
  useEffect(() => {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  }, [state.phase]);

  useEffect(() => {
    if (!playtimeActive) return;
    let queue: Promise<unknown> = Promise.resolve();
    const heartbeat = (active: boolean) => {
      queue = queue.then(() => api('/api/account/playtime/heartbeat', {
        method: 'POST', body: JSON.stringify({ active }),
      })).catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        heartbeat(true);
        heartbeat(false);
      } else heartbeat(true);
    };
    heartbeat(true);
    const interval = window.setInterval(() => {
      if (!document.hidden) heartbeat(true);
    }, PLAYTIME_HEARTBEAT_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!document.hidden) heartbeat(true);
      heartbeat(false);
    };
  }, [account?.id, playtimeActive]);

  useEffect(() => {
    if (!accountOnLegacySetup) return;
    dispatch({ type: 'SET_COMPETITION_FORMAT', format: createCompetitionFormat('league_knockout') });
    dispatch({ type: 'SET_PHASE', phase: 'setup' });
  }, [accountOnLegacySetup, dispatch]);

  // Push links can be opened from a cold start or while another game phase is
  // visible. Route them to the account surface that can show the notification.
  useEffect(() => {
    if (!account || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    // An invite link (?add=name) lands on Social, where the add-friend dialog opens by itself.
    // A shared rules link (?regras=...) lands on the Modo Personalizado, which opens the rules and clears the parameter.
    if (params.has('regras') && state.phase === 'menu') { dispatch({ type: 'SET_PHASE', phase: 'custom_models' }); return; }
    const destination = params.get('open') ?? (params.has('add') ? 'friends' : null);
    if (destination === 'notifications') {
      if (!ACCOUNT_PAGE_PHASES.has(state.phase)) dispatch({ type: 'SET_PHASE', phase: 'menu' });
    } else if (destination === 'friends' || destination === 'chat') {
      if (state.phase !== 'account') dispatch({ type: 'SET_PHASE', phase: 'account' });
      if (state.accountSection !== 'friends') dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'friends' });
    } else if (destination === 'events' || destination === 'novidades') {
      if (state.phase !== destination) dispatch({ type: 'SET_PHASE', phase: destination });
      params.delete('open');
      const query = params.toString();
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    }
  }, [account?.id, state.phase, state.accountSection, dispatch]);

  useEffect(() => {
    const onServiceWorkerMessage = (event: MessageEvent) => {
      const friendshipId = event.data?.type === 'friend-message' ? event.data.friendshipId : null;
      if (typeof friendshipId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(friendshipId)) return;
      const url = new URL(window.location.href);
      url.searchParams.set('open', 'chat');
      url.searchParams.set('friendship', friendshipId);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
      dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'friends' });
      dispatch({ type: 'SET_PHASE', phase: 'account' });
    };
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage);
  }, [dispatch]);

  // PC: Esc volta ao Início a partir das telas de conta, a não ser que haja um diálogo, uma lista aberta, um campo em foco ou o tutorial.
  useEffect(() => {
    if (state.phase === 'menu' || !ACCOUNT_PAGE_PHASES.has(state.phase) || state.tutorial) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !window.matchMedia('(min-width: 1280px)').matches) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')) return;
      if (document.activeElement?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      dispatch({ type: 'SET_PHASE', phase: 'menu' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.phase, state.tutorial, dispatch]);

  const showAccountHeader = !!account && ACCOUNT_PAGE_PHASES.has(state.phase) && !chromeHidden;
  // Someone without an account gets the same bars on the home and on the catalogue, so the two read as one place.
  const guestChrome = !account && !accountLoading && (state.phase === 'menu' || state.phase === 'album' || state.phase === 'novidades');

  // Changing tab slides the screen in with a fade; the guided practice match measures targets, so it never moves under it.
  const slideRef = useRef<HTMLDivElement>(null);
  const slideTab = showAccountHeader ? activeMainTab(state.phase, state.accountSection) : guestChrome ? (state.phase === 'album' ? 'album' : 'home') : null;
  useTabSlide(slideRef, slideTab, PHONE_TAB_ORDER, !wideNav && !state.tutorial);

  return (
    <>
      {showAccountHeader ? <AccountBackdrop /> : null}
      {showAccountHeader ? <AccountHeader /> : null}
      {/* One bar stays mounted across all account screens. */}
      {account ? <AccountTabBar hidden={!showAccountHeader} active={showAccountHeader ? activeMainTab(state.phase, state.accountSection) : null} /> : null}
      {/* O visitante vê o cabeçalho do PC também no Guia (a barra de abas do celular continua só nas telas de antes). */}
      {guestChrome || (!account && !accountLoading && state.phase === 'como_jogar') ? <GuestHeader active={state.phase === 'album' ? 'album' : 'home'} /> : null}
      {/* Phones get the same tabs as guests on wide screens, at the bottom. */}
      {guestChrome && !wideNav ? (
        <AccountTabBar guest active={state.phase === 'album' ? 'album' : 'home'} onNavigate={tab => {
          if (tab === 'home') dispatch({ type: 'SET_PHASE', phase: 'menu' });
          else requireAccount(GUEST_TAB_FEATURES[tab]);
        }} />
      ) : null}
      {/* Keep the home instance alive while phase-based screens replace its visible content. */}
      <div ref={slideRef}>
        <div hidden={!isHomePhase} aria-hidden={!isHomePhase}>
          <MenuPage active={isHomePhase} />
        </div>
        {albumReady ? (
          <div data-hub-active={isAlbumPhase ? '' : undefined} inert={!isAlbumPhase} style={isAlbumPhase ? undefined : HIDDEN_HUB_SCREEN}>
            <AlbumPage key={account?.id ?? 'guest'} active={isAlbumPhase} initialTab={state.patchNoteTarget === 'album-catalogo' ? 'catalog' : 'cards'} />
          </div>
        ) : null}
        {socialReady ? (
          <div data-hub-active={isSocialPhase ? '' : undefined} inert={!isSocialPhase} style={isSocialPhase ? undefined : HIDDEN_HUB_SCREEN}>
            <AccountSectionPage key={account?.id ?? 'guest'} tab="friends" active={isSocialPhase} />
          </div>
        ) : null}
        {storeReady ? (
          <div data-hub-active={isStorePhase ? '' : undefined} inert={!isStorePhase} style={isStorePhase ? undefined : HIDDEN_HUB_SCREEN}>
            <StorePage key={account?.id ?? 'guest'} active={isStorePhase} openAmulets={isStorePhase && state.patchNoteTarget === 'loja-amuletos'} dispatch={dispatch} />
          </div>
        ) : null}
        {rankingReady ? (
          <div data-hub-active={isRankingPhase ? '' : undefined} inert={!isRankingPhase} style={isRankingPhase ? undefined : HIDDEN_HUB_SCREEN}>
            <AccountSectionPage key={account?.id ?? 'guest'} tab="records" active={isRankingPhase} />
          </div>
        ) : null}
        {isHomePhase || isAlbumPhase || isSocialPhase || isStorePhase || isRankingPhase ? null : renderPhase(visiblePhase)}
      </div>
      {/* A partida de treino guiada. Só em solo: numa sala online o draft tem relógio e a sala espera todo mundo. */}
      {state.tutorial && state.mode === 'solo' ? <TutorialDriver /> : null}
    </>
  );
}

/** The Únicas the account owns feed its Única pack offers in solo games. */
function EventCardsSync() {
  const { eventCards } = useAccount();
  const { album } = useAlbum();
  const { state, dispatch } = useGame();
  // The Únicas the account owns: the event and store ones plus the general ones in its album.
  const stickers = album?.stickers;
  const key = useMemo(
    () => [...eventCards, ...UNIQUE_CARDS.filter(card => stickers?.has(card.id)).map(card => card.id)].join(','),
    [eventCards, stickers],
  );
  useEffect(() => {
    if ((state.eventUniqueIds ?? []).join(',') !== key) dispatch({ type: 'SET_EVENT_UNIQUE_IDS', ids: key ? key.split(',') : [] });
  }, [key, state.eventUniqueIds, dispatch]);
  return null;
}

/** A new key restarts the replay screen from the kick-off when a spectator asks to see the match from the start. */
function MatchScreen() {
  const { state } = useGame();
  return <MatchSimPage key={state.spectateEpoch} />;
}

/** Elenco Sorteado e começo do Híbrido: a cena das cartas toca antes da revisão ou do draft, que só abrem depois dela. */
function SquadDrawScreen({ children }: { children: ReactNode }) {
  const { state, dispatch } = useGame();
  const players = state.draftedPlayers.filter((card): card is Player => !!card);
  if (!state.squadDraw || players.length === 0) return <>{children}</>;
  const style = state.ruleSet?.build.draftStyle;
  return <SquadDrawOverlay players={players} hybrid={state.ruleSet?.build.method === 'hybrid'} group={style === 'nation' || style === 'club' ? style : undefined} onDone={() => dispatch({ type: 'SQUAD_DRAW_DONE' })} />;
}

/** Esconde partes das cartas enquanto o elenco é montado, se as regras da sala pedirem (a revisão do elenco mostra tudo). */
function HiddenCardInfoScope({ children }: { children: ReactNode }) {
  const { state } = useGame();
  const keys = state.ruleSet?.build.hiddenCardInfo;
  const hidden = useMemo(() => new Set(keys ?? []), [keys]);
  return <HiddenCardInfoContext.Provider value={hidden}>{children}</HiddenCardInfoContext.Provider>;
}

/** O draft de sempre, o leilão ao vivo (online) ou a escolha do Álbum quando as regras personalizadas pedem. */
function DraftScreen() {
  const { state, auctionBidOnline, auctionPassOnline, swapDraftPlayersOnline } = useGame();
  if (state.ruleSet?.build.method === 'auction' && state.auctionState) {
    const me = state.onlinePlayers.find(p => p.socketId === state.socketId);
    return (
      <AuctionBoard state={state.auctionState} viewerId={me?.id ?? ''} onBid={auctionBidOnline} onPass={auctionPassOnline} onSwap={swapDraftPlayersOnline} />
    );
  }
  return state.ruleSet?.build.method === 'album' ? <AlbumPickPage /> : <DraftPage />;
}

function SeasonScreen() {
  const { state } = useGame();
  return state.mode === 'solo' && state.ruleSet?.survival?.enabled ? <SurvivalPage /> : <LeaguePage />;
}

function renderPhase(phase: string) {
  switch (phase) {
    case 'menu':
    case 'lobby': return <MenuPage />;
    case 'account': return <AccountPage />;
    case 'achievements': return <AchievementsPage />;
    case 'events': return <EventsPage category="main" />;
    case 'mini_events': return <EventsPage category="minor" />;
    case 'inventory': return <InventoryPage />;
    case 'season': return <SeasonPage />;
    case 'novidades': return <NovidadesPage />;
    case 'como_jogar': return <GuidePage />;
    case 'custom_models': return <CustomModelsPage />;
    case 'format': return <TournamentFormatPage />;
    case 'setup': return <SetupPage />;
    case 'crest': return <CrestPage />;
    case 'coach': return <CoachPage />;
    case 'formation': return <FormationPage />;
    case 'draft': return <HiddenCardInfoScope><SquadDrawScreen><DraftScreen /></SquadDrawScreen></HiddenCardInfoScope>;
    case 'squad_review': return <SquadDrawScreen><SquadReviewPage /></SquadDrawScreen>;
    // Both phases share the same season hub (rounds/standings vs ties/bracket).
    case 'league':
    case 'knockout': return <SeasonScreen />;
    case 'match_sim': return <MatchScreen />;
    case 'report': return <ReportPage />;
    default: return <MenuPage />;
  }
}

/** Once the player is in, warms the store and the rest in the background (see appPrefetch). */
function AccountPrefetcher() {
  const { account, eventCards, getScoreLeaderboard } = useAccount();
  const accountId = account?.id ?? null;
  useEffect(() => (accountId ? warmAccountScreens() : undefined), [accountId]);
  // Also warm the media on login after the guest splash has already finished.
  useEffect(() => { if (accountId) void preloadMerchantMedia(); }, [accountId]);
  // A abertura da partida: a arte da skin que a conta equipou já está no navegador quando a partida abre.
  const equippedClashSkin = account?.clashSkinKey ?? null;
  useEffect(() => warmClashSkin(equippedClashSkin), [equippedClashSkin]);
  const equippedGoalSkin = account?.goalSkinKey ?? null;
  useEffect(() => warmGoalSkin(equippedGoalSkin), [equippedGoalSkin]);
  // The ranking's Top 10 rows: other players' portraits (including player photos) and covers come with the data, so they are warmed once it is read.
  useEffect(() => {
    if (!accountId) return undefined;
    let cancelled = false;
    void getScoreLeaderboard(null, currentSeason()).then(entries => (cancelled ? undefined : preloadProfileLooks(entries.slice(0, 10), 8000))).catch(() => undefined);
    return () => { cancelled = true; };
  }, [accountId, getScoreLeaderboard]);
  // The Únicas of the events the account owns are drawn on the events screens: texture, render and photo ready before they open.
  useEffect(() => {
    if (!accountId || eventCards.length === 0) return;
    void preloadPlayerCardArtwork(ALL_UNIQUE_CARDS.filter(card => eventCards.includes(card.id)));
  }, [accountId, eventCards]);
  // The art of the game itself is warmed for guests too.
  useEffect(() => warmGameArt(), []);
  return null;
}

/** Keeps the opening splash up until the account data shown on the home screen has settled. */
function InitialDataReady() {
  const {
    account,
    loading: accountLoading,
    getEvents,
    getFriends,
    getRoomInvitations,
    getScoreLeaderboardPosition,
  } = useAccount();
  const { refresh: refreshAlbum } = useAlbum();
  const announced = useRef(false);

  useEffect(() => {
    if (accountLoading || announced.current) return;
    let active = true;

    const announceReady = async () => {
      const steps: BootStep[] = [
        { label: 'Carregando interface', weight: 1, run: loadFonts },
        { label: 'Carregando cartas e telas', weight: 3, run: loadFirstScreenArt(!!account) },
      ];
      if (account) {
        steps.push({
          label: 'Sincronizando sua conta',
          weight: 3,
          run: async report => {
            const loads: Array<() => Promise<unknown>> = [() => refreshAlbum(), () => getEvents(), () => getFriends(), () => getRoomInvitations(), () => getScoreLeaderboardPosition(), () => preloadDailyRewards(account.id)];
            let done = 0;
            await Promise.all(loads.map(load => Promise.resolve().then(() => load()).catch(() => undefined).then(() => report(++done, loads.length))));
          },
        });
        steps.push({ label: 'Carregando loja', weight: 2, run: loadStoreScreens });
        steps.push({ label: 'Preparando os vendedores', weight: 2, run: preloadMerchantMedia });
      }
      await runBoot(steps, paintSplash);
      // Hold the full bar for a beat, then let the providers' state updates render under the splash before revealing the menu.
      await new Promise<void>(resolve => setTimeout(resolve, 200));
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!active || announced.current) return;
      announced.current = true;
      window.dispatchEvent(new Event("ucl:initial-data-ready"));
    };

    void announceReady();
    return () => { active = false; };
  }, [account, accountLoading, getEvents, getFriends, getRoomInvitations, getScoreLeaderboardPosition, refreshAlbum]);

  return null;
}

/** The music follows the screen: the account side, the competition, or silence for the match. */
function MusicController() {
  const { state } = useGame();
  const zone = musicZoneForPhase(state.phase);
  useEffect(() => { music.setZone(zone); }, [zone]);
  return null;
}

function App() {
  return (
    <ErrorBoundary>
      <Toaster />
      <AccountProvider>
        <AlbumProvider>
          <GameProvider>
            <AccountGateProvider>
            <ModalScrollLock />
            <EventCardsSync />
            <AccountPrefetcher />
            <InitialDataReady />
            <MusicController />
            <GameRouter />
            <RoomInvitationPrompt />
            <TradeInvitePrompt />
            <InstallPrompt />
            <AlbumGrantsPrompt />
            <NovidadesPrompt />
            </AccountGateProvider>
          </GameProvider>
        </AlbumProvider>
      </AccountProvider>
    </ErrorBoundary>
  );
}

export default App;
