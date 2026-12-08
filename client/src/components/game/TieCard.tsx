// UCL Immortals — the knockout tie card: one design for Confrontos, Histórico and the bracket's tie sheet.
// Pure presentation. The caller resolves the teams, the scores and the spoiler rule (what may be shown now)
// and passes them in; this file only draws them. Same look as the league's match line (MatchScoreLine and the
// score box), so a tie reads like two league matches under an aggregate.
import type { ReactNode } from 'react';
import { Check, ChevronRight, Lock, Trophy } from 'lucide-react';
import Crest from './Crest';
import MatchScoreLine from '../../pages/league/MatchScoreLine';
import { cn } from '../../lib/utils';
import { ObjIcon } from '../../design-system';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

export interface TieSide {
  id: string;
  name: string;
  crestId?: string | null;
  /** Your club. */
  mine?: boolean;
  /** Another player's club (online). */
  human?: boolean;
}

export interface TieLeg {
  label: string;
  /** The side that hosts this game: the first team hosts the ida, the second hosts the volta. */
  home: TieSide;
  away: TieSide;
  /** null: still to play. */
  score: { home: number; away: number } | null;
  onOpen?: () => void;
}

/** Colours for the two sides of a score; the base look is neutral. */
const sideColor = (side: TieSide) => (side.mine ? 'var(--ui-brand-strong)' : side.human ? 'var(--ui-info)' : 'var(--ui-text)');

/** The score in two cells, like a broadcast graphic. `toned` colours the goals by who is ahead. */
export function ScoreBox({ home, away, size = 'md', toned = false }: { home: number; away: number; size?: 'md' | 'lg'; toned?: boolean }) {
  const tone = (mine: number, theirs: number) => (!toned ? undefined : mine > theirs ? 'var(--ui-success)' : mine < theirs ? 'var(--ui-danger)' : undefined);
  return (
    <span className={cn('inline-flex overflow-hidden rounded-(--ui-radius-sm) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] font-display leading-none tabular-nums text-[var(--ui-text)]', size === 'lg' ? 'text-3xl' : 'text-xl')}>
      <span className={cn('text-center', size === 'lg' ? 'min-w-11 px-2.5 py-2' : 'min-w-8 px-2 py-1.5')} style={{ color: tone(home, away) }}>{home}</span>
      <span aria-hidden="true" className="w-px bg-[var(--ui-line-subtle)]" />
      <span className={cn('text-center', size === 'lg' ? 'min-w-11 px-2.5 py-2' : 'min-w-8 px-2 py-1.5')} style={{ color: tone(away, home) }}>{away}</span>
    </span>
  );
}

/** A faixa do campeão: troféu, escudo e nome sobre ouro. Vale para o card da final, o chaveamento e a ficha do confronto. */
export function ChampionBanner({ name, crestId, mine = false, note, stacked = false }: { name: string; crestId?: string | null; mine?: boolean; note?: string; stacked?: boolean }) {
  return (
    <div
      role="status"
      aria-label={`${name} é campeão${note ? ` ${note}` : ''}`}
      className={cn('flex items-center gap-3 rounded-(--ui-radius-lg) border px-3 py-2.5', stacked ? 'flex-col text-center' : 'justify-center')}
      style={{ ...GAME, background: 'linear-gradient(135deg, var(--ui-brand-soft), var(--ui-surface-2))', borderColor: 'var(--ui-brand-line)' }}
    >
      <ObjIcon name="trofeu" size={stacked ? 28 : 34} />
      <Crest crestId={crestId} name={name} size={stacked ? 44 : 40} />
      <div className={cn('min-w-0', stacked ? '' : 'text-left')}>
        <div className="text-caption font-black tracking-wide-caps text-[var(--ui-brand)]">CAMPEÃO</div>
        <div className="text-[15px] font-black leading-tight [overflow-wrap:anywhere]" style={{ color: mine ? 'var(--ui-brand-strong)' : 'var(--ui-text)' }}>{name}</div>
        {note ? <div className="text-[11px] font-bold text-[var(--ui-text-muted)]">{note}</div> : null}
      </div>
    </div>
  );
}

/** What stands where the score would be when it may not be shown. */
function HiddenScore({ kind }: { kind: 'live' | 'lock' }) {
  return kind === 'live'
    ? <span className="inline-flex animate-pulse items-center gap-1.5 text-xs font-black text-[var(--ui-brand)]" style={GAME}><span className="size-2 rounded-full bg-red-600" />AO VIVO</span>
    : <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ui-text-faint)]" style={GAME}><Lock size={13} aria-hidden="true" />Oculto</span>;
}

/** One game of the tie, or the aggregate: label, the two teams and the score. Tappable when it has details. */
export function TieScoreRow({ label, home, away, score, hidden = false, pendingText = 'A jogar', onOpen, size = 'md', toned = false, highlight = false }: {
  label: string;
  home: TieSide;
  away: TieSide;
  score: { home: number; away: number } | null;
  hidden?: false | 'live' | 'lock';
  pendingText?: string;
  onOpen?: () => void;
  size?: 'md' | 'lg';
  toned?: boolean;
  highlight?: boolean;
}) {
  const interactive = !!onOpen && !hidden && !!score;
  const content = hidden
    ? <HiddenScore kind={hidden} />
    : score
      ? <ScoreBox home={score.home} away={score.away} size={size} toned={toned} />
      : <span className="text-xs font-bold text-[var(--ui-text-faint)]" style={GAME}>{pendingText}</span>;
  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive && score ? `${label}: ${home.name} ${score.home} a ${score.away} ${away.name}. Ver detalhes da partida` : undefined}
      onClick={interactive ? onOpen : undefined}
      onKeyDown={interactive ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen?.(); } } : undefined}
      className={cn(
        'group/leg relative min-h-14 rounded-(--ui-radius-lg) px-3 py-2.5',
        interactive && 'cursor-pointer pr-7 transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]',
      )}
      style={{
        background: highlight ? 'var(--ui-brand-soft)' : 'var(--ui-surface-1)',
        border: `1px solid ${highlight ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)'}`,
      }}
    >
      <div className="mb-1.5 text-caption font-black tracking-wide-caps" style={{ ...GAME, color: highlight ? 'var(--ui-brand-strong)' : 'var(--ui-text-faint)' }}>{label}</div>
      <MatchScoreLine
        homeName={home.name}
        awayName={away.name}
        homeCrestId={home.crestId}
        awayCrestId={away.crestId}
        homeColor={sideColor(home)}
        awayColor={sideColor(away)}
        score={content}
      />
      {interactive && <ChevronRight size={16} aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)] transition-colors group-hover/leg:text-[var(--ui-brand-strong)]" />}
    </div>
  );
}

/** One game of the tie as a pill: "Ida [crest] 0 × 2 [crest]". The order of the crests says who hosted. Tappable when it has details. */
function LegPill({ leg, hidden }: { leg: TieLeg; hidden: false | 'live' | 'lock' }) {
  const interactive = !!leg.onOpen && !hidden && !!leg.score;
  const body = (
    <>
      <span className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--ui-text-faint)]">{leg.label}</span>
      {hidden && leg.score
        ? <Lock size={13} aria-hidden="true" className="text-[var(--ui-text-faint)]" />
        : leg.score
          ? (
            <span className="flex items-center gap-1.5">
              <Crest crestId={leg.home.crestId} name={leg.home.name} size={14} />
              <span className="font-display text-base leading-none tabular-nums text-[var(--ui-text)]">{leg.score.home} × {leg.score.away}</span>
              <Crest crestId={leg.away.crestId} name={leg.away.name} size={14} />
            </span>
          )
          : <span className="text-xs font-bold text-[var(--ui-text-faint)]">A jogar</span>}
    </>
  );
  const className = 'flex min-h-11 min-w-0 items-center justify-between gap-1.5 whitespace-nowrap rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-2 text-left';
  const label = leg.score && !hidden
    ? `${leg.label}: ${leg.home.name} ${leg.score.home} a ${leg.score.away} ${leg.away.name}.${interactive ? ' Ver detalhes da partida' : ''}`
    : `${leg.label}: ${hidden ? 'oculto' : 'a jogar'}`;
  return interactive
    ? <button type="button" onClick={leg.onOpen} aria-label={label} className={cn(className, 'transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]')} style={GAME}>{body}</button>
    : <div aria-label={label} className={className} style={GAME}>{body}</div>;
}

export interface TieCardProps {
  /** The phase, e.g. "OITAVAS DE FINAL". */
  phase: string;
  /** The tie's first and second team (the first hosts the ida). */
  home: TieSide;
  away: TieSide;
  /** The games to list, in order. A game with `score: null` reads "A jogar". Empty: nothing played yet. */
  legs: TieLeg[];
  /** Single game: the main line is the score (and opens the details); there are no pills. */
  single?: boolean;
  /** The tie's total (or the first leg while the second is to come: set `partial`). null: none yet. */
  aggregate?: { home: number; away: number } | null;
  partial?: boolean;
  /** A rodada ao vivo (acompanhar todas as partidas): o placar e o relógio que correm no lugar do placar. */
  liveScore?: ReactNode;
  /** The score may not be shown yet (spoiler rule): "live" pulses AO VIVO, "lock" shows a padlock. */
  hidden?: false | 'live' | 'lock';
  /** Who advances (a check beside the name, the other side dimmed), once decided and allowed to show. */
  winner?: 'home' | 'away';
  /** The final: the winner gets a trophy instead of the check. */
  champion?: boolean;
  /** Small text under the score, e.g. "pên 4-3". The partial score is announced to screen readers, not drawn. */
  note?: string;
  /** For screen readers: "Arsenal avança". */
  winnerText?: string;
  /** Your tie (gold border) or a tie between two players (online). */
  mine?: boolean;
  humanMatch?: boolean;
  /** Decided and shown: the label of your tie reads "Seu jogo · encerrado". */
  decided?: boolean;
  /** Your own tie on a phone: big crests above the names. */
  featured?: boolean;
  className?: string;
  /** A compact action (the bet button), centred under the teams or the pills. */
  action?: ReactNode;
  /** A strip attached to the card's bottom edge, edge to edge (the missions, on your own tie on a phone). */
  footer?: ReactNode;
  /** Notes or actions under the card body (bet results, watch buttons). */
  children?: ReactNode;
}

export default function TieCard({ phase, home, away, legs, single = false, aggregate = null, partial = false, hidden = false, liveScore, winner, champion = false, note, winnerText, mine = false, humanMatch = false, decided = false, featured = false, className, action, footer, children }: TieCardProps) {
  const anyPlayed = legs.some(leg => leg.score);
  const showPills = !single && anyPlayed;
  // A single game's main line IS the score: show the leg's, and let it open the details.
  const mainScore = hidden ? null : single ? (legs[0]?.score ?? null) : aggregate;
  const mainOpen = single && !hidden && legs[0]?.score ? legs[0].onOpen : undefined;
  // Na final decidida a faixa do campeão já diz quem venceu, então o nome não leva troféu.
  const badge = (side: 'home' | 'away') => (winner === side && !hidden && !champion
    ? <Check size={14} aria-label={winnerText ?? 'Avança'} className="shrink-0 text-[var(--ui-success)]" />
    : null);
  const winnerSide = winner === 'home' ? home : winner === 'away' ? away : null;
  const crowned = champion && !!winnerSide && !hidden;
  const dimmed = (side: 'home' | 'away') => !!winner && !hidden && winner !== side;
  const middle = liveScore ?? (hidden
    ? <HiddenScore kind={hidden} />
    : mainScore
      ? (
        <>
          <ScoreBox home={mainScore.home} away={mainScore.away} size={featured ? 'lg' : 'md'} />
          {note ? <span className="mt-1 text-[10px] font-bold text-[var(--ui-text-faint)]" style={GAME}>{note}</span> : null}
        </>
      )
      : <span className="text-xs font-bold text-[var(--ui-text-faint)]" style={GAME}>×</span>);

  const mainLine = featured ? (
    <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
      {([['home', home], ['away', away]] as const).map(([key, side], index) => (
        <div key={side.id || index} className={cn('flex min-w-0 flex-col items-center gap-2 text-center', index === 1 && 'order-3', dimmed(key) && 'opacity-55')}>
          <Crest crestId={side.crestId} name={side.name} size={56} />
          <div className="flex max-w-full items-center justify-center gap-1 text-[15px] font-black leading-tight [overflow-wrap:anywhere]" style={{ ...GAME, color: sideColor(side) }}>{side.name}{badge(key)}</div>
        </div>
      ))}
      <div className="order-2 flex min-h-14 flex-col items-center justify-center self-center">{middle}</div>
    </div>
  ) : (
    <MatchScoreLine
      homeName={home.name}
      awayName={away.name}
      homeCrestId={home.crestId}
      awayCrestId={away.crestId}
      homeColor={sideColor(home)}
      awayColor={sideColor(away)}
      homeBadge={badge('home')}
      awayBadge={badge('away')}
      homeDim={dimmed('home')}
      awayDim={dimmed('away')}
      score={middle}
    />
  );

  return (
    <section
      className={cn('flex flex-col gap-2 rounded-(--ui-radius-lg) p-3', className)}
      aria-label={`${phase}: ${home.name} contra ${away.name}${winnerText && !hidden ? `. ${winnerText}` : ''}${partial && !hidden ? '. Parcial' : ''}`}
      // The same card as a league match: gold for yours, indigo for two players, plain otherwise.
      style={{
        background: mine ? 'linear-gradient(135deg, var(--ui-surface-2), #0b0b14)' : humanMatch ? 'linear-gradient(135deg, #0f0f1f, #0a0a18)' : 'var(--ui-surface-1)',
        border: mine || crowned ? '1px solid var(--ui-brand-line)' : humanMatch ? '1px solid rgba(129, 140, 248, 0.3)' : '1px solid var(--ui-line-subtle)',
        boxShadow: mine ? '0 0 15px rgba(201, 168, 76, 0.1)' : 'none',
      }}
    >
      {/* Only your own tie carries a label, like the league's "Seu jogo · rodada 5". The phase of the others is the title of their list. */}
      {mine && (
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ui-text-faint)]" style={GAME}>
          {decided ? 'Seu jogo · encerrado' : `Seu jogo · ${phase}`}
        </div>
      )}

      {crowned && winnerSide ? <ChampionBanner name={winnerSide.name} crestId={winnerSide.crestId} mine={winnerSide.mine} /> : null}

      {mainOpen ? (
        <div
          role="button"
          tabIndex={0}
          aria-label={`${home.name} ${mainScore?.home} a ${mainScore?.away} ${away.name}. Ver detalhes da partida`}
          onClick={mainOpen}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); mainOpen(); } }}
          className="cursor-pointer rounded-lg transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"
        >
          {mainLine}
        </div>
      ) : mainLine}

      {showPills && (
        <div className="grid grid-cols-2 gap-2">
          {legs.map(leg => <LegPill key={leg.label} leg={leg} hidden={hidden} />)}
        </div>
      )}
      {/* The bet button is centred under the teams or the pills, like the league's (a small button, no line before it). */}
      {action ? <div className="flex justify-center">{action}</div> : null}
      {children ? <div className="flex flex-col items-center gap-2">{children}</div> : null}
      {footer ? <div className="-mx-3 -mb-3 mt-1 overflow-hidden rounded-b-(--ui-radius-lg)">{footer}</div> : null}
    </section>
  );
}
