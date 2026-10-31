// UCL Immortals — the moment a special trait goes on (Turbinar) or comes off (Remover) a card.
// Pure presentation: it receives the card before and the card the rule/server already returned
// after, and only plays the change between them. A tap or click anywhere on it (or Enter/Space)
// jumps to the end, with no visible control; with
// prefers-reduced-motion it starts at the end.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Player } from '@shared/game/gameData';
import { variantDescription, type ShopVariant } from '@shared/game/shop';
import { playSound } from '../../audio/uiSound';
import { FRAME_URL } from './CardShield';
import PlayerCard from './PlayerCard';
import TraitIcon from './TraitIcon';
import './variantCeremony.css';

type CardStats = Parameters<typeof PlayerCard>[0]['effectiveStats'];
export type CeremonyKind = 'add' | 'remove';
export type CeremonyStage = 'charge' | 'impact' | 'reveal' | 'settled';
export interface CeremonyTrait { key: string; label: string; color: string; icon: string }

/** When each stage starts (ms from the start). The card swaps at `impact`. */
export const CEREMONY_TIMELINE: Record<CeremonyKind, { impact: number; reveal: number; settled: number }> = {
  add: { impact: 1050, reveal: 1450, settled: 2900 },
  remove: { impact: 950, reveal: 1350, settled: 2500 },
};

const BURST = Array.from({ length: 14 }, (_, i) => ({ angle: (360 / 14) * i + (i % 2 ? 9 : -6), distance: 120 + (i % 3) * 26, delay: (i % 4) * 30 }));
const SPARKS = Array.from({ length: 8 }, (_, i) => ({ angle: 45 * i + 20, delay: i * 90 }));
const SHARDS = Array.from({ length: 9 }, (_, i) => ({ angle: 40 * i + 12, distance: 70 + (i % 3) * 24, spin: (i % 2 ? 1 : -1) * (120 + i * 25) }));

/** White traits read as light grey on the dark stage (same rule as the shop lists). */
export function traitTone(color: string) {
  return color.toUpperCase() === '#FFFFFF' ? '#E5E7EB' : color;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export default function VariantCeremony({ kind, before, after, beforeStats, afterStats, trait, onSettled }: {
  kind: CeremonyKind;
  before: Player;
  after: Player;
  beforeStats?: CardStats;
  afterStats?: CardStats;
  trait: CeremonyTrait;
  onSettled?: () => void;
}) {
  const [stage, setStage] = useState<CeremonyStage>(() => (prefersReducedMotion() ? 'settled' : 'charge'));
  const timers = useRef<number[]>([]);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useEffect(() => {
    if (stage === 'settled') return;
    const t = CEREMONY_TIMELINE[kind];
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    at(t.impact, () => { setStage('impact'); playSound(kind === 'add' ? 'revealGold' : 'toggleOff'); });
    at(t.reveal, () => setStage('reveal'));
    at(t.settled, () => setStage('settled'));
    return () => { timers.current.forEach(window.clearTimeout); timers.current = []; };
    // Runs once: the timeline belongs to this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage === 'settled') settledRef.current?.();
  }, [stage]);

  const skip = () => {
    if (stage === 'settled') return;
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setStage('settled');
  };
  const skipRef = useRef(skip);
  skipRef.current = skip;

  // No visible control: a tap anywhere on the ceremony skips it, and so do Enter/Space.
  useEffect(() => {
    if (stage === 'settled') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); skipRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  const tone = traitTone(trait.color);
  const running = stage !== 'settled';
  const showAfter = stage !== 'charge';
  const style = { '--vc': tone } as CSSProperties;

  return (
    <div className="variant-ceremony" data-kind={kind} data-stage={stage} style={style} onClick={skip}>
      <div
        className="variant-ceremony__stage"
        // Decorative: the caption below announces the result.
        aria-hidden="true"
      >
        <div className="variant-ceremony__glow" />
        <div className="variant-ceremony__shockwave" />
        <div className="variant-ceremony__trace"><span style={{ "--frame": `url(${FRAME_URL})` } as CSSProperties} /></div>

        <div className="variant-ceremony__card variant-ceremony__card--before" aria-hidden="true">
          <PlayerCard player={before} effectiveStats={beforeStats} scale={0.86} showAlbumLevel lite />
        </div>
        {showAfter && (
          <div className="variant-ceremony__card variant-ceremony__card--after">
            <PlayerCard player={after} effectiveStats={afterStats} scale={0.86} showAlbumLevel lite />
          </div>
        )}
        <div className="variant-ceremony__flash" />

        {running && (
          <div className="variant-ceremony__medal" aria-hidden="true">
            <span className="variant-ceremony__orbit" />
            <span className="variant-ceremony__orbit variant-ceremony__orbit--b" />
            <TraitIcon trait={trait.key} fallback={trait.icon} size={68} />
            {kind === 'add' && SPARKS.map((spark, i) => (
              <span key={i} className="variant-ceremony__spark" style={{ '--a': `${spark.angle}deg`, '--delay': `${spark.delay}ms` } as CSSProperties} />
            ))}
            {kind === 'remove' && SHARDS.map((shard, i) => (
              <span key={i} className="variant-ceremony__shard" style={{ '--a': `${shard.angle}deg`, '--d': `${shard.distance}px`, '--spin': `${shard.spin}deg` } as CSSProperties} />
            ))}
          </div>
        )}

        {(stage === 'impact' || stage === 'reveal') && (
          <div className="variant-ceremony__burst" aria-hidden="true">
            {BURST.map((p, i) => (
              <span key={i} style={{ '--a': `${p.angle}deg`, '--d': `${p.distance}px`, '--delay': `${p.delay}ms` } as CSSProperties} />
            ))}
          </div>
        )}
      </div>

      <div className="variant-ceremony__caption" aria-live="polite">
        {stage === 'reveal' || stage === 'settled' ? (
          <>
            <span className="variant-ceremony__kicker">{kind === 'add' ? 'Nova característica' : 'Característica removida'}</span>
            <span className="variant-ceremony__name">
              <TraitIcon trait={trait.key} fallback={trait.icon} size={28} />
              <span>{trait.label}</span>
            </span>
            <span className="variant-ceremony__detail">
              {kind === 'add'
                ? <>{after.shortName}: {variantDescription(trait.key as ShopVariant)}</>
                : <>{after.shortName} não tem mais essa característica. Você pode aplicar outra em Turbinar carta.</>}
            </span>
          </>
        ) : (
          <span className="variant-ceremony__kicker">{kind === 'add' ? `Turbinando ${before.shortName}…` : `Removendo de ${before.shortName}…`}</span>
        )}
      </div>

    </div>
  );
}
