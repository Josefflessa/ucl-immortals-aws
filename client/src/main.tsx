import { createRoot } from "react-dom/client";
import { installDevTimeTravel } from "./lib/devTimeTravel";
import App from "./App";
import "./index.css";
import { installUiSounds } from "./audio/uiSound";
import { getAudioContext } from "./audio/audioCore";
import { soundSettings } from "./audio/soundSettings";

// Some touch browsers still open an image or link menu even when text selection is disabled.
document.addEventListener("contextmenu", event => {
  const pointerType = "pointerType" in event ? event.pointerType : "";
  const touch = pointerType === "touch" || (!pointerType && matchMedia("(hover: none) and (pointer: coarse)").matches);
  if (touch && event.target instanceof Element && !event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) {
    event.preventDefault();
  }
});

// Dev-only: `?hoje=2026-11-20` pretends it is that day (season, pass and missions before their real start).
if (import.meta.env.DEV) installDevTimeTravel();

// Dev-only pitch gallery (#lances). `import.meta.env.DEV` is false in production
// builds, so this branch and its chunk are removed entirely.
if (import.meta.env.DEV && location.hash === "#ficha-jogador") {
  void import("./pages/dev/PlayerSheetPreviewPage").then(({ default: PlayerSheetPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<PlayerSheetPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#lances") {
  void import("./pages/dev/PitchGalleryPage").then(({ default: PitchGalleryPage }) => {
    createRoot(document.getElementById("root")!).render(<PitchGalleryPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#gacha") {
  // Dev-only: play the banner reveal with made-up draws, every rarity, 1 and 10 cards.
  void import("./pages/dev/GachaPreviewPage").then(({ default: GachaPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<GachaPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#unicas") {
  // Dev-only: every Única side by side, to frame a new card's render.
  void import("./pages/dev/UniqueCardsPage").then(({ default: UniqueCardsPage }) => {
    createRoot(document.getElementById("root")!).render(<UniqueCardsPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#molduras-kane") {
  // Dev-only: the Kane (Bola de Ouro) frame fit, edited with sliders and saved into AlbumLevelFrame.tsx.
  void import("./pages/dev/KaneFrameEditorPage").then(({ default: KaneFrameEditorPage }) => {
    createRoot(document.getElementById("root")!).render(<KaneFrameEditorPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#molduras") {
  // Dev-only: the album level frames on a card, plain and with special traits.
  void import("./pages/dev/AlbumFramesPage").then(({ default: AlbumFramesPage }) => {
    createRoot(document.getElementById("root")!).render(<AlbumFramesPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#cartas-carreira")) {
  // Dev-only: Minhas cartas with a simulated account, to review the career orders.
  void import("./pages/dev/OwnedCardsStatsPage").then(({ default: OwnedCardsStatsPage }) => {
    createRoot(document.getElementById("root")!).render(<OwnedCardsStatsPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#mural-molduras") {
  // Dev-only: the profile mural with an album card at every level and the themed frames.
  void import("./pages/dev/ShowcaseFramesPage").then(({ default: ShowcaseFramesPage }) => {
    createRoot(document.getElementById("root")!).render(<ShowcaseFramesPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#campo-status") {
  // Dev-only: the match field in every formation, with cards and injuries on the starters.
  void import("./pages/dev/FieldStatusPage").then(({ default: FieldStatusPage }) => {
    createRoot(document.getElementById("root")!).render(<FieldStatusPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#tecnico") {
  // Dev-only: the coach selection screen on its own.
  void import("./pages/dev/CoachPickPage").then(({ default: CoachPickPage }) => {
    createRoot(document.getElementById("root")!).render(<CoachPickPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#hub-knockout")) {
  // Dev-only: the competition hub in the knockout stage on simulated state (first leg, second leg, decided, eliminated, final, online).
  void import("./pages/dev/HubKnockoutPage").then(({ default: HubKnockoutPage }) => {
    createRoot(document.getElementById("root")!).render(<HubKnockoutPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#hub-stats")) {
  // Dev-only: the hub statistics rankings on a full simulated season.
  void import("./pages/dev/HubStatsPage").then(({ default: HubStatsPage }) => {
    createRoot(document.getElementById("root")!).render(<HubStatsPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#hub-online")) {
  // Dev-only: the competition hub on a simulated online room (host, guest, spectator, finished round).
  void import("./pages/dev/HubOnlinePage").then(({ default: HubOnlinePage }) => {
    createRoot(document.getElementById("root")!).render(<HubOnlinePage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-draft") {
  // Dev-only: the phone draft board running a real local draft.
  void import("./pages/dev/DraftProposalPage").then(({ default: DraftProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<DraftProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#escolha-album") {
  // Dev-only: the Personalizado "Escolher do Álbum" screen on simulated state.
  void import("./pages/dev/AlbumPickPreviewPage").then(({ default: AlbumPickPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<AlbumPickPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#esconder") {
  // Dev-only: a carta com cada informação escondida.
  void import("./pages/dev/HiddenCardPreviewPage").then(({ default: HiddenCardPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<HiddenCardPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#sala") {
  // Dev-only: a sala de espera online em dados simulados.
  void import("./pages/dev/RoomLobbyPreviewPage").then(({ default: RoomLobbyPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<RoomLobbyPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#personalizado") {
  // Dev-only: the whole Personalizado screen on simulated state.
  void import("./pages/dev/CustomEditorPreviewPage").then(({ default: CustomEditorPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<CustomEditorPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#perfil-ascensao") {
  // Dev-only: a full-screen profile with a god's Ascensão rewards.
  void import("./pages/dev/AscensaoProfilePreviewPage").then(({ default: AscensaoProfilePreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<AscensaoProfilePreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#prancheta") {
  // Dev-only: the Prancheta (formation adjuster) on its own, with starters.
  void import("./pages/dev/PranchetaPreviewPage").then(({ default: PranchetaPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<PranchetaPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-formacao") {
  // Dev-only: the phone formation screen with real formations, outside any campaign.
  void import("./pages/dev/FormationProposalPage").then(({ default: FormationProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<FormationProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-escudo") {
  // Dev-only: the phone crest and name step with the real crest catalogue, outside any campaign.
  void import("./pages/dev/CrestProposalPage").then(({ default: CrestProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<CrestProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-cosmeticos") {
  // Dev-only: the Cosméticos setup step with both sections (Gramado and Reações), outside any competition.
  void import("./pages/dev/CosmeticsProposalPage").then(({ default: CosmeticsProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<CosmeticsProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-reacoes") {
  // Dev-only: the match Reações tray and incoming card with simulated state, outside any match.
  void import("./pages/dev/ReactionsProposalPage").then(({ default: ReactionsProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<ReactionsProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-reacoes-passe") {
  // Dev-only: art preview of the season pass Reações (not wired to the game).
  void import("./pages/dev/ReactionsPassProposal").then(({ default: ReactionsPassProposal }) => {
    createRoot(document.getElementById("root")!).render(<ReactionsPassProposal />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-dificuldade") {
  // Dev-only: the phone difficulty step as an account sees it (with the rewards button).
  void import("./pages/dev/DifficultyProposalPage").then(({ default: DifficultyProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<DifficultyProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-consulta") {
  // Dev-only: the Guia screen (training match + Consulta do jogo) with the real components.
  void import("./pages/dev/ReferenceProposalPage").then(({ default: ReferenceProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<ReferenceProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-tutorial") {
  // Dev-only: the tutorial highlight engine over real screens, plus the step list.
  void import("./pages/dev/TutorialProposalPage").then(({ default: TutorialProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<TutorialProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-gramado") {
  // Dev-only: the phone pitch step with the real pitch skins.
  void import("./pages/dev/PitchProposalPage").then(({ default: PitchProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<PitchProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#leilao") {
  void import("./pages/dev/AuctionPreviewPage").then(({ default: AuctionPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<AuctionPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#rivalidade") {
  void import("./pages/dev/RivalryPreviewPage").then(({ default: RivalryPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<RivalryPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#card-campeao") {
  void import("./pages/dev/ShareCardPreviewPage").then(({ default: ShareCardPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<ShareCardPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#proposta-novidades") {
  // Dev-only: the Novidades (patch notes) screen, highlight modal and new-dot, not wired to the game yet.
  void import("./pages/dev/NovidadesProposalPage").then(({ default: NovidadesProposalPage }) => {
    createRoot(document.getElementById("root")!).render(<NovidadesProposalPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#evento-banner") {
  // Dev-only: the main event panel with a simulated server answer (the banner's daily lineup).
  void import("./pages/dev/EventBannerPage").then(({ default: EventBannerPage }) => {
    createRoot(document.getElementById("root")!).render(<EventBannerPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#anel-radial")) {
  // Dev-only: the phone sticker sheet (card inside a ring of sectors) with sample panels.
  void import("./pages/dev/AlbumRadialPage").then(({ default: AlbumRadialPage }) => {
    createRoot(document.getElementById("root")!).render(<AlbumRadialPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#animacoes")) {
  // Dev-only: the proposed animations, each playing alone for approval (none is in the game yet).
  void import("./pages/dev/MotionPreviewPage").then(({ default: MotionPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<MotionPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#moldura-animada") {
  // Dev-only: an avatar frame with light moving over its own art, for approval (not in the game).
  void import("./pages/dev/AnimatedFramePreviewPage").then(({ default: AnimatedFramePreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<AnimatedFramePreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#reacoes-animadas") {
  // Dev-only: the lion's reactions as short looping animations, next to the still ones (not in the match).
  void import("./pages/dev/AnimatedReactionsPreviewPage").then(({ default: AnimatedReactionsPreviewPage }) => {
    createRoot(document.getElementById("root")!).render(<AnimatedReactionsPreviewPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#movimento") {
  // Dev-only: the basic motion layer (touch response, screen change, numbers and rewards) for approval.
  void import("./pages/dev/MotionBasicsPage").then(({ default: MotionBasicsPage }) => {
    createRoot(document.getElementById("root")!).render(<MotionBasicsPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#turbinar") {
  // Dev-only: the shop's Turbinar / Remover característica flows and their ceremony.
  void import("./pages/dev/TraitShopPage").then(({ default: TraitShopPage }) => {
    createRoot(document.getElementById("root")!).render(<TraitShopPage />);
  });
} else if (import.meta.env.DEV && location.hash === "#sons") {
  // Dev-only: hear the match sound options side by side.
  installUiSounds();
  void import("./pages/dev/SoundsPage").then(({ default: SoundsPage }) => {
    createRoot(document.getElementById("root")!).render(<SoundsPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#modais")) {
  // Dev-only: the modal system (types, tones, sizes) on made-up data.
  void import("./pages/dev/ModalsPage").then(({ default: ModalsPage }) => {
    createRoot(document.getElementById("root")!).render(<ModalsPage />);
  });
} else if (import.meta.env.DEV && location.hash.startsWith("#partida")) {
  // Dev-only: a whole match on generated teams, outside any campaign (#partida, #partida-penaltis).
  void import("./pages/dev/MatchHarnessPage").then(({ default: MatchHarnessPage }) => {
    createRoot(document.getElementById("root")!).render(<MatchHarnessPage penalties={location.hash === "#partida-penaltis"} />);
  });
} else {
  installUiSounds();
  createRoot(document.getElementById("root")!).render(<App />);
}

// Dev-only: the pages above are picked when the page loads, so typing #lances (or leaving it)
// in a tab that is already open has to reload it, or the old page just stays there.
if (import.meta.env.DEV) {
  const isDevPage = (hash: string) => ["#lances", "#gacha", "#sons", "#movimento", "#unicas", "#molduras-kane", "#card-campeao", "#rivalidade", "#leilao", "#esconder"].includes(hash) || hash.startsWith("#anel-radial") || hash === "#evento-banner" || hash === "#prancheta" || hash === "#proposta-draft" || hash.startsWith("#animacoes") || hash === "#moldura-animada" || hash === "#reacoes-animadas" || hash.startsWith("#hub-online") || hash.startsWith("#hub-stats") || hash.startsWith("#hub-knockout") || hash === "#proposta-formacao" || hash === "#proposta-escudo" || hash === "#proposta-dificuldade" || hash === "#proposta-reacoes" || hash === "#proposta-reacoes-passe" || hash === "#proposta-cosmeticos" || hash === "#proposta-gramado" || hash === "#proposta-como-jogar" || hash === "#proposta-tutorial" || hash === "#proposta-novidades" || hash === "#tecnico" || hash === "#campo-status" || hash === "#mural-molduras" || hash.startsWith("#cartas-carreira") || hash.startsWith("#partida") || hash.startsWith("#modais");
  const openedOn = location.hash;
  window.addEventListener("hashchange", () => {
    if (isDevPage(location.hash) || isDevPage(openedOn)) location.reload();
  });
}

// PWA: register the service worker (enables "install to home screen"). Best-effort; never blocks the app.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// The opening screen in index.html stays until the app has drawn its first frame. If the music is on and the
// browser has not allowed sound yet, it then turns into an "Entrar" button: that tap is the one the browser needs,
// so the game opens with the music already playing. Otherwise it simply fades out.
(function runSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  const customDevPage = import.meta.env.DEV && location.hash.length > 0;
  let appReady = customDevPage;
  let minimumTimeElapsed = false;
  let splashDecisionMade = false;
  const tryFinish = () => {
    if (!minimumTimeElapsed || !appReady || splashDecisionMade) return;
    const enter = document.getElementById("splash-enter") as HTMLButtonElement | null;
    const context = getAudioContext();
    const needsTap = !!enter && !!context && context.state !== "running" && !soundSettings.get().musicMuted
      && !(import.meta.env.DEV && location.hash);
    splashDecisionMade = true;
    if (!needsTap) { finish(); return; }
    splash.classList.add("splash--ready");
    enter!.tabIndex = 0;
    enter!.focus({ preventScroll: true });
    enter!.addEventListener("click", () => { void context!.resume().catch(() => undefined); finish(); }, { once: true });
  };
  const finish = () => {
    splash.classList.add("splash--out");
    setTimeout(() => splash.remove(), 450);
  };
  const markAppReady = () => {
    appReady = true;
    tryFinish();
  };
  window.addEventListener("ucl:initial-data-ready", markAppReady, { once: true });
  // Keep startup recoverable if application boot fails before it can signal readiness.
  window.setTimeout(markAppReady, 15_000);
  const started = performance.now();
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    minimumTimeElapsed = true;
    tryFinish();
  }, Math.max(0, 450 - (performance.now() - started)))));
})();
