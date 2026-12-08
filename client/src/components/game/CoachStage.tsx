// Coach selection on a phone, in the way of a character-select screen: a strip of portraits to pick from and
// one detail card for the coach picked, so the choice fits a screen instead of ten tall cards in a column.
// Swiping the card sideways moves to the neighbouring coach. Under 1280px (phone and tablet) it is the phone stage, from 1280px the PC one (CoachPage).
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { GraduationCap, Sparkles, Zap } from 'lucide-react';
import type { Coach } from '@shared/game/gameData';
import { schoolOf } from '@shared/game/coachMastery';
import { PREFERRED_FORMATION_CHEM_BONUS } from '@shared/game/gameEngine';
import { coachBaseDescription, coachPrimeDefinition } from '../../lib/coachPrime';
import { Button } from '../../design-system';
import { coachColor, coachIcon, coachShortName } from './coachStyle';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { cn } from '../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const SWIPE_DISTANCE = 56;
/** Phones with a short viewport (the browser's own bars take a lot): everything gets one notch smaller. */
export const SHORT_VIEWPORT = '(max-height: 700px)';

interface Props {
  coaches: readonly Coach[];
  selectedId: string | null;
  onSelect: (coachId: string) => void;
  onOpenTree?: (coachId: string) => void;
  /** Desktop: the coaches as a grid of portraits on the left and a flat detail panel on the right (no swipe, no animation). */
  wide?: boolean;
  onConfirm?: (coachId: string) => void;
}

/** The coach's picture, or his style as an icon when there is no photo. */
function Portrait({ coach, className, iconSize }: { coach: Coach; className?: string; iconSize: number }) {
  const color = coachColor(coach.id);
  const Style = coachIcon(coach.id);
  return coach.photoUrl ? (
    <img src={coach.photoUrl} alt="" referrerPolicy="no-referrer" draggable={false} className={cn('object-cover', className)} style={{ objectPosition: 'center top' }} />
  ) : (
    <span className={cn('flex items-center justify-center', className)} style={{ background: `${color}22` }}>
      {Style ? <Style size={iconSize} strokeWidth={2.2} color={color} aria-hidden="true" /> : <span aria-hidden="true">⚽</span>}
    </span>
  );
}

function Info({ icon, label, color, className, children }: { icon: ReactNode; label: string; color: string; className?: string; children: ReactNode }) {
  const short = useMediaQuery(SHORT_VIEWPORT);
  return (
    <section className={cn('min-w-0 rounded-xl border px-3', short ? 'py-2' : 'py-2.5 xl:py-3', className)} style={{ borderColor: `${color}2E`, background: `${color}10` }}>
      <h3 className="mb-1 flex flex-wrap items-center gap-x-1.5 text-micro font-black tracking-kicker xl:text-xs" style={{ ...GAME, color }}>{icon}{label}</h3>
      <div className="text-sm leading-snug text-[var(--ui-text)] xl:text-base" style={GAME}>{children}</div>
    </section>
  );
}

export default function CoachStage({ coaches, selectedId, onSelect, onOpenTree, onConfirm, wide = false }: Props) {
  const reduceMotion = useReducedMotion();
  const short = useMediaQuery(SHORT_VIEWPORT);
  const index = Math.max(0, coaches.findIndex(coach => coach.id === selectedId));
  const coach = coaches[index];
  // Which way the card enters from: forward (to the right in the strip) or back.
  const direction = useRef(1);
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // Keep the picked portrait in view in the strip.
  useEffect(() => {
    if (!coach) return;
    tiles.current.get(coach.id)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [coach, reduceMotion]);

  if (!coach) return null;
  const color = coachColor(coach.id);
  const school = schoolOf(coach.id);
  const base = coachBaseDescription(coach);
  const ability = coachPrimeDefinition(coach).normal;

  const pick = (nextIndex: number) => {
    const next = coaches[Math.min(coaches.length - 1, Math.max(0, nextIndex))];
    if (!next || next.id === coach.id) return;
    direction.current = nextIndex > index ? 1 : -1;
    onSelect(next.id);
  };

  const onStripKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); pick(index + 1); }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); pick(index - 1); }
    else if (event.key === 'Home') { event.preventDefault(); pick(0); }
    else if (event.key === 'End') { event.preventDefault(); pick(coaches.length - 1); }
    else return;
    // Focus follows the pick, so the arrows keep working.
    window.requestAnimationFrame(() => (event.currentTarget.querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus());
  };

  const swipeStart = (event: ReactPointerEvent<HTMLDivElement>) => { swipe.current = { x: event.clientX, y: event.clientY }; };
  const swipeEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Mostly sideways and long enough: a vertical scroll never changes the coach.
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) pick(index + (dx < 0 ? 1 : -1));
  };

  const detail = (
    <>
      <div className={cn('flex items-center', short ? 'gap-3' : 'gap-4')}>
        <div className={cn('shrink-0 overflow-hidden rounded-2xl', short ? 'h-[86px] w-[67px]' : 'h-[118px] w-[92px] xl:h-[136px] xl:w-[106px]')} style={{ border: `2px solid ${color}`, boxShadow: `0 10px 26px ${color}40` }}>
          <Portrait coach={coach} className="size-full" iconSize={40} />
        </div>
        <div className="min-w-0">
          <h2 className={cn('font-display uppercase leading-none tracking-display text-[var(--ui-brand-strong)]', short ? 'text-[24px]' : 'text-[28px] xl:text-[34px]')}>{coach.name}</h2>
          <p className="mt-1.5 text-sm font-bold leading-snug xl:text-base" style={{ ...GAME, color }}>{coach.philosophy}</p>
        </div>
      </div>

      <div className={cn('flex flex-col gap-2', short ? 'mt-2.5' : 'mt-3')}>
        <Info icon={<Zap size={13} strokeWidth={2.6} aria-hidden="true" />} label="BÔNUS BASE" color={color}>
          <div className="space-y-0.5 font-semibold">{base.map((line, i) => <p key={i}>{line}</p>)}</div>
        </Info>
        <Info icon={<Sparkles size={13} strokeWidth={2.6} aria-hidden="true" />} label={`HABILIDADE · ${coach.specialAbilityName.toUpperCase()}`} color={color}>
          <p className="text-[var(--ui-text-soft)]">{ability}</p>
        </Info>
        <div className="grid grid-cols-2 gap-2">
          <Info icon={<GraduationCap size={13} strokeWidth={2.6} aria-hidden="true" />} label="FILOSOFIA" color={color}>
            <p className="truncate font-bold" title={school.name}>{school.name}</p>
            {onOpenTree ? <Button intent="secondary" size="small" className="mt-1.5 w-full" onClick={() => onOpenTree(coach.id)}>Ver árvore</Button> : null}
          </Info>
          <Info icon={<Zap size={13} strokeWidth={2.6} aria-hidden="true" />} label="FORMAÇÃO PREFERIDA" color={color}>
            <span className="inline-block rounded-lg bg-[var(--ui-surface-3)] px-2.5 py-0.5 text-[15px] font-black text-[var(--ui-brand-strong)]">{coach.preferredFormation}</span>
            <p className="mt-1 text-xs leading-snug text-[var(--ui-success)] xl:text-sm">+{PREFERRED_FORMATION_CHEM_BONUS} de química geral</p>
          </Info>
        </div>
      </div>
    </>
  );

  if (wide) {
    return (
      <section aria-label="Escolher treinador" className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,var(--ui-rail-w,380px))]">
        <div role="radiogroup" aria-label="Treinadores" onKeyDown={onStripKey} className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
          {coaches.map(item => {
            const itemColor = coachColor(item.id);
            const selected = item.id === coach.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => pick(coaches.indexOf(item))}
                onDoubleClick={() => onConfirm?.(item.id)}
                title="Clique duas vezes para escolher e continuar"
                className={cn('ui-choice flex flex-col items-center gap-2 border p-3 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]', selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] hover:bg-[var(--ui-surface-2)]')}
              >
                <span className="block h-[104px] w-[82px] overflow-hidden rounded-xl" style={{ border: `2px solid ${selected ? itemColor : `${itemColor}55`}` }}>
                  <Portrait coach={item} className="size-full" iconSize={34} />
                </span>
                <span className={cn('w-full text-center text-sm font-bold leading-tight', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-soft)]')} style={GAME}>{coachShortName(item.id, item.name)}</span>
              </button>
            );
          })}
        </div>
        <aside className="ui-panel p-5 xl:sticky xl:top-6" style={{ borderColor: `${color}55` }} aria-label={`Treinador ${coach.name}`}>
          {detail}
        </aside>
      </section>
    );
  }

  return (
    <section aria-label="Escolher treinador" className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Treinadores"
        onKeyDown={onStripKey}
        className="-mx-[var(--ui-gutter)] flex snap-x gap-1 overflow-x-auto px-[calc(var(--ui-gutter)-4px)] pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {coaches.map(item => {
          const itemColor = coachColor(item.id);
          const selected = item.id === coach.id;
          return (
            <button
              key={item.id}
              ref={node => { if (node) tiles.current.set(item.id, node); else tiles.current.delete(item.id); }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => pick(coaches.indexOf(item))}
              className={cn('flex shrink-0 snap-center flex-col items-center rounded-2xl p-1 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]', short ? 'w-[66px] gap-1' : 'w-[74px] gap-1.5')}
            >
              <span
                className={cn('block overflow-hidden rounded-xl transition-[box-shadow,opacity,transform] duration-200', short ? 'size-[50px]' : 'size-[62px]')}
                style={{
                  border: `2px solid ${selected ? itemColor : `${itemColor}55`}`,
                  boxShadow: selected ? `0 0 0 3px ${itemColor}33, 0 8px 20px ${itemColor}45` : undefined,
                  opacity: selected ? 1 : 0.72,
                  transform: selected ? 'translateY(-2px)' : undefined,
                }}
              >
                <Portrait coach={item} className="size-full" iconSize={26} />
              </span>
              <span className={cn('w-full truncate text-center text-micro font-bold leading-tight', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')} style={GAME} title={item.name}>{coachShortName(item.id, item.name)}</span>
            </button>
          );
        })}
      </div>

      <div
        onPointerDown={swipeStart}
        onPointerUp={swipeEnd}
        onPointerCancel={() => { swipe.current = null; }}
        className="relative touch-pan-y overflow-hidden rounded-2xl border"
        style={{ borderColor: `${color}55`, background: `radial-gradient(120% 80% at 90% 0%, ${color}28 0%, transparent 62%), var(--ui-surface-1)` }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={coach.id}
            initial={reduceMotion ? false : { opacity: 0, x: direction.current * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: direction.current * -28 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={short ? 'p-3' : 'p-4'}
          >
            {detail}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
