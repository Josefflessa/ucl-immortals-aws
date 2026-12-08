// UCL Immortals — Início no PC (1280px para cima, com ou sem conta).
// A mesma ideia do celular, desenhada para a largura: a tira da temporada e os eventos em cima, o palco no centro (o escudo do
// clube, ou as Únicas do dia quando não há campanha, de pé no ponto central do campo), o título da campanha e a ação principal
// embaixo dele, e os destinos nas duas laterais como placas com número e atalho de teclado. Abaixo de 1280px vale o Início do
// celular (HomeMobile) ou o painel do tablet (HomeDashboard). Decisões em docs/design/features/identidade-do-inicio.md.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Lock } from 'lucide-react';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import { SEASON_THEMES } from '@shared/game/seasons';
import { useAccount, type AchievementsPayload } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import type { SavedSoloCampaign } from '../../contexts/GameContext';
import { GUEST_SCOPE, usePatchNotesUnseen } from '../../lib/patchNotesSeen';
import { achievementRewards } from '../account/achievementRewardList';
import DailyRewardsHomeButton from '../account/DailyRewards';
import { GUEST_TAB_FEATURES, HOME_LOCKED_FEATURES, useAccountGate, type AccountGateFeature } from '../account/AccountGate';
import Crest from '../game/Crest';
import AmuletChips from '../amulets/AmuletChips';
import DifficultyEmblem from '../game/DifficultyEmblem';
import { Button, ObjIcon, type UiObject } from '../../design-system';
import { cn } from '../../lib/utils';
import { DailyPacks, EventFrame, EventRow, PACK_TIERS, SEASON_FRAME, type HomeMobileProps } from './HomeMobile';
import './homeMobile.css';
import './homeDesktop.css';

const SCENE_URL = '/stadiums/home-pitch-wide.webp';

/** Atalho de teclado, mostrado só no PC. As teclas valem em `HomeDashboard` (um único ouvinte). */
export function Hotkey({ keys, className }: { keys: string; className?: string }) {
  return <kbd aria-hidden="true" className={cn('hidden h-6 min-w-6 place-items-center rounded-(--ui-radius-sm) border border-[var(--ui-line)] bg-[var(--ui-surface-inset)] px-1.5 font-game text-caption font-bold uppercase text-[var(--ui-text-muted)] xl:inline-grid', className)}>{keys}</kbd>;
}

export interface HomeDesktopProps extends HomeMobileProps {
  onAlbum: () => void;
  onGuide: () => void;
  /** O atalho de teclado da recompensa diária abre o calendário por aqui (o botão dela vem de outro componente). */
  dailyOpenRef: { current: (() => void) | null };
}

/** O herói do palco: o maior que o espaço livre permite, nunca cortado, e guarda o último tamanho enquanto o início está escondido. */
function useStageSize(min: number, max: number, ratio = 1, fill = 1) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState(min + 60);
  const lastSize = useRef(size);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = (sync = false) => {
      const { clientWidth, clientHeight } = el;
      if (clientWidth <= 0 || clientHeight <= 0) return;
      const next = Math.max(min, Math.min(max, Math.floor(Math.min((clientWidth - 40) / ratio, clientHeight - 12) * fill)));
      if (next === lastSize.current) return;
      lastSize.current = next;
      if (sync) flushSync(() => setSize(next));
      else setSize(next);
    };
    fit();
    const observer = new ResizeObserver(() => fit(true));
    observer.observe(el);
    return () => observer.disconnect();
  }, [min, max, ratio, fill]);
  return [ref, size] as const;
}

/** A temporada é um card (placa chanfrada) com a arte do tema entrando pela direita, maior que os cards de evento. */
function SeasonHero({ hasAccount, season, seasonDays, seasonRank, seasonPoints, seasonLoading, onClick }: Pick<HomeMobileProps, 'hasAccount' | 'season' | 'seasonDays' | 'seasonRank' | 'seasonPoints' | 'seasonLoading'> & { onClick: () => void }) {
  const theme = SEASON_THEMES[season];
  const strip = theme?.strip;
  const rank = !hasAccount ? null : seasonLoading ? '…' : seasonRank ?? 'Sem pontos';
  return (
    <button type="button" onClick={onClick} className="ui-plaque hd-season" aria-label={`Temporada ${season}, ${seasonDays > 0 ? `${seasonDays} dias restantes` : 'encerrada'}${hasAccount ? `, ranking ${seasonRank ?? 'sem pontos'}${seasonPoints !== null ? `, ${seasonPoints.toLocaleString('pt-BR')} pontos` : ''}` : ', ranking exige conta'}`}>
      <span className="ui-plaque__clip">
        {strip ? <span className="hd-season__art" aria-hidden="true" style={{ backgroundImage: `url("${strip.src}")`, backgroundSize: strip.size, backgroundPosition: strip.position }} /> : null}
      </span>
      {SEASON_FRAME[season] ? <EventFrame corners={SEASON_FRAME[season].corners} rich={SEASON_FRAME[season]} /> : null}
      <span className="hd-season__text">
        {theme
          ? <img className="hd-season__wordmark" src={theme.wordmark.src} width={theme.wordmark.width} height={theme.wordmark.height} alt={`Temporada ${season}`} draggable={false} />
          : <span className="hm-display hd-season__title">Temporada {season}</span>}
        <span className="hd-season__sub">
          <span>{seasonDays > 0 ? `Restam ${seasonDays} ${seasonDays === 1 ? 'dia' : 'dias'}` : 'Encerrada'}</span>
          <span className="hd-season__rank">Ranking {rank === null ? <Lock size={13} aria-hidden="true" /> : <b>{rank}</b>}</span>
          {hasAccount && !seasonLoading && seasonPoints !== null ? <span className="hd-season__rank"><b>{seasonPoints.toLocaleString('pt-BR')}</b> pts</span> : null}
        </span>
      </span>
      <Hotkey keys="T" className="hd-season__key" />
    </button>
  );
}

/** Um destino na lateral do palco: o objeto e o nome, mais o atalho de teclado e os avisos (bolinha, número, cadeado). */
function Tile({ side, icon, art, title, hotkey, badge = 0, badgeText, dot = false, gold = false, idle = false, locked = false, onClick }: {
  side: 'left' | 'right'; icon?: UiObject; art?: ReactNode; title: string; hotkey?: string; badge?: number; badgeText?: (count: number) => string; dot?: boolean; gold?: boolean; idle?: boolean; locked?: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={cn('ui-plaque hd-tile', `hd-tile--${side}`, gold && 'hd-tile--gold', idle && 'hd-tile--idle')}>
      <span className="hd-tile__object">
        {icon ? <ObjIcon name={icon} size={58} /> : art}
        {badge > 0 ? <b className="hm-badge" aria-hidden="true">{badge > 9 ? '9+' : badge}</b> : null}
        {dot ? <i className="hm-side-btn__dot" aria-hidden="true" /> : null}
      </span>
      <span className="hm-display hd-tile__title">{title}</span>
      <span className="hd-tile__aside">
        {locked ? <><Lock size={13} aria-hidden="true" className="text-[var(--ui-text-faint)]" /><i className="sr-only">(precisa de conta)</i></> : null}
        {hotkey ? <Hotkey keys={hotkey} /> : null}
      </span>
      {badge > 0 ? <i className="sr-only">({badgeText ? badgeText(badge) : `${badge} ${badge === 1 ? 'novidade' : 'novidades'}`})</i> : null}
    </button>
  );
}

export default function HomeDesktop(props: HomeDesktopProps) {
  const { active, hasAccount, savedCampaign, stageLabel, busy } = props;
  const { requireAccount } = useAccountGate();
  const { album } = useAlbum();
  const inventoryNewCount = hasAccount ? album?.inventoryNewCount ?? 0 : 0;
  const { dispatch } = props;
  const { account, peekOwnAchievements, getOwnAchievements } = useAccount();
  const newsCount = usePatchNotesUnseen(account?.id ?? GUEST_SCOPE, account?.createdAt).length;
  // Prêmios de conquista esperando resgate: a mesma bolinha vermelha do celular.
  const [rewardsToClaim, setRewardsToClaim] = useState(0);
  useEffect(() => {
    if (!account || !active) return undefined;
    let current = true;
    const count = (payload: AchievementsPayload) => achievementRewards(payload).filter(reward => !reward.claimed).length;
    const cached = peekOwnAchievements();
    if (cached) setRewardsToClaim(count(cached));
    void getOwnAchievements().then(payload => { if (current) setRewardsToClaim(count(payload)); }).catch(() => undefined);
    return () => { current = false; };
  }, [account?.id, active, getOwnAchievements, peekOwnAchievements]);
  const gated = (feature: AccountGateFeature, action: () => void) => (hasAccount ? action : () => requireAccount(feature));
  const difficultyName = savedCampaign?.difficulty ? DIFFICULTY_LEVELS.find(level => level.id === savedCampaign.difficulty)?.name : null;
  const locked = !hasAccount;

  // O início ocupa o que sobra da janela sob o cabeçalho (e o aviso de bônus), com um mínimo para janelas baixas.
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const lastHeight = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const fit = (sync = false) => {
      const box = rootRef.current?.getBoundingClientRect();
      if (!box?.width) return;
      const next = Math.max(0, Math.round(window.innerHeight - box.top + window.scrollY));
      if (next === lastHeight.current) return;
      lastHeight.current = next;
      if (sync) flushSync(() => setHeight(next));
      else setHeight(next);
    };
    const resize = () => fit();
    // Sem isso a altura mínima da página (100dvh sob o cabeçalho) deixaria uma rolagem sobrando abaixo do início.
    document.documentElement.classList.add('home-fit-desktop');
    if (lastHeight.current === null) fit();
    window.addEventListener('resize', resize);
    const observer = new ResizeObserver(() => fit(true));
    observer.observe(document.body);
    return () => { document.documentElement.classList.remove('home-fit-desktop'); window.removeEventListener('resize', resize); observer.disconnect(); };
  }, [active]);

  const [stageRef, size] = useStageSize(96, savedCampaign ? 540 : 620, savedCampaign ? 1 : 1.7, savedCampaign ? 0.92 : 0.84);
  const [stageLabelMain, stageLabelSub] = (stageLabel ?? '').split(' · ');
  const stageKicker = stageLabelSub ? stageLabelMain : 'Momento';
  const stageValue = stageLabelSub ?? stageLabelMain;

  return (
    <div ref={rootRef} style={height === null ? undefined : { height: Math.max(620, height) }} className={cn('hd-root', locked && 'hd-root--guest')}>
      <h1 className="sr-only">UCL Immortals — início</h1>

      <div className="hd-top">
        <SeasonHero hasAccount={hasAccount} season={props.season} seasonDays={props.seasonDays} seasonRank={props.seasonRank} seasonPoints={props.seasonPoints} seasonLoading={props.seasonLoading} onClick={gated(HOME_LOCKED_FEATURES.season, props.onSeason)} />
        <div className="hd-top__events">
          <EventRow
            hasAccount={hasAccount} mainEvent={props.mainEvent} activeEvents={props.activeEvents}
            onMain={gated(HOME_LOCKED_FEATURES.events, props.onEvents)} onMini={gated(HOME_LOCKED_FEATURES.events, props.onMiniEvents)}
            keys={{ main: <Hotkey keys="E" className="hd-top__key" />, mini: <Hotkey keys="M" className="hd-top__key" /> }}
          />
        </div>
      </div>

      <div className="hd-main">
        <nav className="hd-rail hd-rail--left" aria-label="Seu progresso">
          <Tile side="left" icon="cartas" title={hasAccount ? 'Álbum' : 'Catálogo'} hotkey="A" onClick={props.onAlbum} />
          <Tile
            side="left" icon="trofeu" title="Conquistas" hotkey="C" locked={locked} badge={hasAccount ? rewardsToClaim : 0}
            badgeText={count => `${count} ${count === 1 ? 'prêmio para resgatar' : 'prêmios para resgatar'}`}
            onClick={gated(HOME_LOCKED_FEATURES.achievements, props.onAchievements)}
          />
          <Tile side="left" icon="historico" title="Histórico" hotkey="H" locked={locked} onClick={gated(HOME_LOCKED_FEATURES.history, props.onHistory)} />
          {/* Novidades não pede conta: o visitante lê as notas igual. */}
          <Tile side="left" art={<img src="/objects/novidades.webp" alt="" draggable={false} className="hd-tile__img" />} title="Novidades" hotkey="V" badge={newsCount} onClick={() => dispatch({ type: 'SET_PHASE', phase: 'novidades' })} />
        </nav>

        <div className="hd-center">
          <section ref={stageRef} aria-label={savedCampaign ? 'Sua campanha' : 'Modo solo'} className="hd-stage">
            <div className={cn('hm-hero', !savedCampaign && 'hm-hero--fan')} style={{ width: savedCampaign ? size : Math.round(size * 1.7), height: size, '--s': `${size}px` } as CSSProperties}>
              <img className="hd-scene" src={SCENE_URL} alt="" aria-hidden="true" decoding="async" />
              <i className="hm-shadow" aria-hidden="true" />
              {savedCampaign
                ? <Crest crestId={savedCampaign.crestId ?? null} name={savedCampaign.teamName || undefined} size={size} />
                : <div className="hm-hero__fan">{props.cardFan}</div>}
              {hasAccount ? <AmuletChips /> : null}
            </div>
          </section>

          {savedCampaign ? (
            <section className="hd-title" aria-label="Sua campanha">
              <div className="hd-title__kicker">
                <i className="ui-rule" aria-hidden="true" />
                <span className="hm-kicker">{savedCampaign?.custom ? 'Campanha personalizada' : 'Sua campanha'}</span>
                <i className="ui-rule" aria-hidden="true" style={{ transform: 'scaleX(-1)' }} />
              </div>
              <h2 className="hm-display ui-silver hd-title__name">{savedCampaign.teamName || 'Seu time'}</h2>
              <div className="ui-plaque ui-plaque--slant hm-info">
                {stageValue ? (
                  <span>
                    <ObjIcon name="trofeu" size={22} />
                    <span><small>{stageKicker}</small><b>{stageValue}</b></span>
                  </span>
                ) : null}
                {difficultyName ? (
                  <span>
                    <DifficultyEmblem difficulty={savedCampaign.difficulty} size={22} />
                    <span><small>Dificuldade</small><b className="hm-gold">{difficultyName}</b></span>
                  </span>
                ) : null}
              </div>
            </section>
          ) : null}

          <div className="hd-actions">
            {savedCampaign ? (
              <>
                <Button intent="primary" size="large" block className="hd-cta" onClick={props.onContinue} disabled={busy}>Continuar</Button>
                <div className="hd-cta-row">
                  <Button intent="secondary" className="hd-cta--quiet" onClick={props.onNewCampaign} disabled={busy}>Nova campanha</Button>
                  <Button intent="secondary" className="hd-cta--quiet" onClick={props.onRemoveCampaign} disabled={busy}>Remover campanha</Button>
                </div>
              </>
            ) : (
              <>
                <Button intent="primary" size="large" block className="hd-cta" onClick={props.onPlaySolo} disabled={busy}>Jogar solo</Button>
                <div className="hd-cta-row">
                  <Button intent="secondary" className="hd-cta--quiet" onClick={props.onOnline} disabled={busy}>Multiplayer</Button>
                  <Button intent="secondary" className="hd-cta--quiet" onClick={props.onCustom} disabled={busy}>Personalizado</Button>
                </div>
              </>
            )}
            <p className="hd-hint" aria-hidden="true">
              <Hotkey keys="Enter" /> {savedCampaign ? 'continua' : 'joga solo'}<span className="hd-hint__sep" /><Hotkey keys="N" /> {savedCampaign ? 'nova campanha' : 'multiplayer'}
            </p>
          </div>
        </div>

        <nav className="hd-rail hd-rail--right" aria-label="Recompensa e inventário">
          {hasAccount ? (
            <DailyRewardsHomeButton renderTrigger={info => {
              props.dailyOpenRef.current = info.open;
              return (
              <Tile
                side="right" title="Recompensa diária" hotkey="D"
                art={<DailyPacks tier={info.rewardTier && PACK_TIERS.has(info.rewardTier) ? info.rewardTier : 'gold'} count={info.available ? info.quantity ?? 1 : 1} />}
                dot={info.available} gold={info.available} idle={!info.loading && !info.available} onClick={info.open}
              />
              );
            }} />
          ) : (
            <Tile side="right" art={<img src="/packs/gold.webp" alt="" draggable={false} className="hd-tile__img hd-tile__img--pack" />} title="Recompensa diária" hotkey="D" locked onClick={gated(HOME_LOCKED_FEATURES.dailyRewards, () => undefined)} />
          )}
          <Tile side="right" icon="bau" title="Inventário" hotkey="I" locked={locked} badge={inventoryNewCount} onClick={gated(GUEST_TAB_FEATURES.inventory, props.onInventory)} />
          <Tile side="right" icon="podio" title="Rankings" hotkey="R" locked={locked} onClick={gated(HOME_LOCKED_FEATURES.rankings, () => dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'records' }))} />
          {/* O Guia não pede conta: o visitante usa igual. */}
          <Tile side="right" art={<img src="/objects/comojogar.webp" alt="" draggable={false} className="hd-tile__img" />} title="Guia" hotkey="G" onClick={props.onGuide} />
        </nav>
      </div>
    </div>
  );
}
