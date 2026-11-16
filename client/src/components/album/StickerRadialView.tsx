// The sticker sheet on a phone: the card in the middle of a ring of sectors, the way a thumb
// wants to open things. A sector opens its panel in a bottom sheet while the ring shrinks to the
// top, so the card never leaves the screen. Presentational: the caller builds sectors and panels.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';
import { GameModal, RadialActionRing, type RadialSector } from '../../design-system';
import { AlbumFrameSpace, albumFrameOverflow, type AlbumLevel } from '../game/AlbumLevelFrame';
import { useMainEventItemOwned } from '../../contexts/AlbumContext';
import PlayerCard, { cardTexture, UNIQUE_STYLE } from '../game/PlayerCard';
import { getEvolutionLevel } from '@shared/game/gameEngine';
import type { Player } from '@shared/game/gameData';
import { cn } from '../../lib/utils';

export interface StickerPanel {
  title: string;
  content: ReactNode;
}

interface Props {
  card: Player;
  level: number;
  /** The card is not in the collection: shown faded. */
  dim: boolean;
  accent: string;
  eyebrow: string;
  sectors: RadialSector[];
  panels: Record<string, StickerPanel>;
  /** Shown under the ring while no panel is open. */
  summary: ReactNode;
}

/** Where the card goes when zoomed: moved to the middle of the screen and enlarged. */
interface ZoomTarget { dx: number; dy: number; k: number }

interface Box { w: number; h: number; top: number }

function useBox<T extends HTMLElement>(): [RefObject<T | null>, Box] {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<Box>({ w: 0, h: 0, top: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const next = { w: el.clientWidth, h: el.clientHeight, top: el.getBoundingClientRect().top };
      setBox(prev => (prev.w === next.w && prev.h === next.h && Math.abs(prev.top - next.top) < 1 ? prev : next));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    window.addEventListener('resize', read);
    // The modal may still be settling on its first frame.
    const settle = window.setTimeout(read, 320);
    return () => { observer.disconnect(); window.removeEventListener('resize', read); window.clearTimeout(settle); };
  }, []);
  return [ref, box];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export default function StickerRadialView({ card, level, dim, accent, eyebrow, sectors, panels, summary }: Props) {
  const [rootRef, root] = useBox<HTMLDivElement>();
  const [areaRef, area] = useBox<HTMLDivElement>();
  const [open, setOpen] = useState<string | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef(0);
  const cardRef = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState<ZoomTarget | null>(null);
  const zoomTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(zoomTimer.current), []);
  const lastOpen = useRef<string | null>(null);
  if (open) lastOpen.current = open;
  const panel = panels[open ?? lastOpen.current ?? ''];
  const activeSector = sectors.find(sector => sector.id === (open ?? lastOpen.current));
  const ActiveIcon = activeSector?.icon;

  const ready = area.w > 0 && area.h > 0;
  // PC (modal largo): o anel fica à esquerda e o painel do setor abre numa coluna fixa à direita, em vez da folha de baixo do celular.
  const wide = root.w >= 900;
  const ring = clamp(Math.min(area.w - 16, area.h - 8), 220, wide ? 560 : 440);
  // The level frame reaches past the card, so card and frame are sized together to fit the centre
  // disc, and the pair (not the card alone) is centred in it.
  const galaFrames = useMainEventItemOwned('kane-card-frame-set');
  const reach = albumFrameOverflow(level, card.id, galaFrames);
  const boxW = 1 + reach.left + reach.right;
  const boxH = 1 + reach.top + reach.bottom;
  const cardScale = Number(((ring * 0.59 * 1.1) / Math.hypot(200 * boxW, 324 * boxH)).toFixed(3));
  const offX = -((reach.right - reach.left) / 2) * 200 * cardScale;
  const offY = -((reach.bottom - reach.top) / 2) * 324 * cardScale;
  const sheetH = Math.min(Math.round(root.h * (root.h < 700 ? 0.5 : 0.6)), 560);
  // While a panel is open the ring moves to the top of the free space above the sheet.
  const free = root.h - sheetH - 10 - (area.top + 4);
  const openScale = clamp(free / ring, 0.4, 1);
  const openShift = -((area.h - ring) / 2) + 4;

  // Zoom moves the card that is already on screen (a transform, no second modal to mount), so
  // it stays smooth on a phone. The ring and the rest fade out around it.
  const measureZoom = () => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Card and frame together fill the screen, and that pair is what ends up centred.
    const targetH = Math.min((root.h * 0.78) / boxH, ((root.w - 24) / boxW) * (324 / 200));
    const k = targetH / r.height;
    const cx = root.w / 2 - ((reach.right - reach.left) / 2) * r.width * k;
    const cy = root.h / 2 - 6 - ((reach.bottom - reach.top) / 2) * r.height * k;
    setZoom({ dx: offX + cx - (r.left + r.width / 2), dy: offY + cy - (r.top + r.height / 2), k });
  };
  const startZoom = () => {
    if (!open) { measureZoom(); return; }
    // The ring is shrunk while a panel is open: let it settle back before measuring.
    setOpen(null);
    zoomTimer.current = window.setTimeout(measureZoom, 440);
  };

  const select = (id: string) => {
    const sector = sectors.find(item => item.id === id);
    if (sector?.action) { startZoom(); return; }
    setOpen(current => (current === id ? null : id));
    setDragY(0);
  };

  const onHandleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragStart.current = event.clientY;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onHandleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragY(Math.max(0, event.clientY - dragStart.current));
  };
  const onHandleUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragY > 90) setOpen(null);
    setDragY(0);
  };

  return (
    <div ref={rootRef} className="relative flex h-full min-h-0 overflow-hidden" onClick={() => { if (zoom) setZoom(null); }}>
      <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 bg-black/60 transition-opacity duration-300', zoom ? 'opacity-100' : 'opacity-0')} />
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <div aria-hidden="true" className={cn('shrink-0 px-16 text-center transition-opacity duration-300', zoom && 'opacity-0')} style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
        <div className="flex h-12 items-center justify-center">
          <span className="truncate font-display text-4xl font-normal leading-none tracking-wide text-[var(--ui-text)]">{card.shortName}</span>
        </div>
        <p className="-mx-10 mt-0.5 text-balance text-label font-bold uppercase leading-snug tracking-caps" style={{ color: accent }}>{eyebrow}</p>
      </div>

      <div
        ref={areaRef}
        className="relative min-h-0 flex-1"
        onClick={event => { if (event.target === event.currentTarget) setOpen(null); }}
      >
        {ready ? (
          <div
            className="absolute"
            style={{
              left: '50%', top: (area.h - ring) / 2, marginLeft: -ring / 2, width: ring, height: ring,
              transformOrigin: '50% 0',
              transform: open && !wide ? `translateY(${openShift}px) scale(${openScale})` : 'none',
              transition: 'transform 420ms var(--ui-ease-out)',
            }}
          >
            <RadialActionRing sectors={sectors} activeId={open} onSelect={select} lifted={zoom !== null} size={ring} accent={accent} label={`Opções de ${card.shortName}`}>
              <button
                ref={cardRef}
                type="button"
                onClick={zoom ? undefined : startZoom}
                aria-label={zoom ? 'Voltar' : `Ampliar carta de ${card.shortName}`}
                className={cn('rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]', dim && 'opacity-45 grayscale')}
                style={{
                  transform: zoom ? `translate(${zoom.dx}px, ${zoom.dy}px) scale(${zoom.k})` : `translate(${offX}px, ${offY}px)`,
                  transition: 'transform 380ms var(--ui-ease-out)',
                  // Its own layer: the card (two drop-shadows) is painted once and then only moved and scaled.
                  willChange: 'transform',
                }}
              >
                <AlbumFrameSpace mode="reserve" level={level > 0 ? level as AlbumLevel : undefined} cardId={card.id} width={200 * cardScale} height={324 * cardScale}>
                  <PlayerCard player={card} lite scale={cardScale} albumLevel={level > 0 ? level as AlbumLevel : undefined} />
                </AlbumFrameSpace>
              </button>
            </RadialActionRing>
          </div>
        ) : null}
      </div>

      <div className={cn('shrink-0 px-4 pt-1 transition-opacity duration-300', zoom && 'pointer-events-none opacity-0')} style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
        {summary}
      </div>
      </div>

      {wide ? (
        <aside aria-label={panel?.title ?? 'Detalhes da carta'} className="flex w-[460px] shrink-0 flex-col border-l border-[var(--ui-brand-line)] bg-[var(--ui-bg-raised)]">
          <div className="flex h-20 shrink-0 items-center justify-between gap-3 border-b border-[var(--ui-line-subtle)] pl-5 pr-20">
            <div className="flex min-w-0 items-center gap-2.5">
              {ActiveIcon ? <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]"><ActiveIcon size={17} strokeWidth={2.2} aria-hidden="true" /></span> : null}
              <h2 className="truncate font-display text-2xl font-normal leading-none tracking-wide text-[var(--ui-text)]">{open ? panel?.title : 'Escolha um setor'}</h2>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            {open ? panel?.content : <p className="text-body text-[var(--ui-text-muted)]">Toque num setor do anel para ver a ficha, a evolução e a carreira desta carta.</p>}
          </div>
        </aside>
      ) : null}

      <section
        aria-label={panel?.title}
        inert={!open || wide}
        hidden={wide}
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-[22px] border border-b-0 border-[var(--ui-brand-line)] bg-[var(--ui-bg-raised)] shadow-[0_-18px_50px_rgba(0,0,0,.55)]"
        style={{
          height: sheetH,
          transform: open ? `translateY(${dragY}px)` : 'translateY(104%)',
          transition: dragging ? 'none' : 'transform 420ms var(--ui-ease-out)',
        }}
      >
        <div
          className="shrink-0 cursor-grab touch-none select-none px-4 pb-2.5 pt-2"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
        >
          <span aria-hidden="true" className="mx-auto mb-2 block h-1 w-10 rounded-full bg-[var(--ui-line-strong)]" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {ActiveIcon ? <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]"><ActiveIcon size={17} strokeWidth={2.2} aria-hidden="true" /></span> : null}
              <h2 className="truncate font-display text-2xl font-normal leading-none tracking-wide text-[var(--ui-text)]">{panel?.title}</h2>
            </div>
            <button
              type="button"
              onPointerDown={event => event.stopPropagation()}
              onClick={() => setOpen(null)}
              aria-label="Fechar painel"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] outline-none transition-colors hover:bg-[var(--ui-surface-3)] hover:text-[var(--ui-text)] focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
            >
              <ChevronDown size={22} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))', touchAction: 'pan-y' }}>
          {panel?.content}
        </div>
      </section>
    </div>
  );
}

/** The full-screen modal both phone sheets (album and catalogue) live in: the card's own texture behind the ring. */
export function CardRadialModal({ open, onClose, card, title, closeLabel, children }: {
  open: boolean;
  onClose: () => void;
  card: Player;
  /** Read by screen readers only: the visible name is drawn by the view. */
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const texture = UNIQUE_STYLE[card.id]?.texture ?? cardTexture(card.rarity, getEvolutionLevel(card), card.specialization);
  return (
    <GameModal
      open={open}
      onOpenChange={next => { if (!next) onClose(); }}
      size="full"
      title={<span className="sr-only">{title}</span>}
      closeLabel={closeLabel}
      bodyClassName="relative !p-0 !overflow-hidden"
      bodyStyle={{
        backgroundColor: '#090910',
        backgroundImage: `linear-gradient(180deg,rgba(9,9,16,.55),rgba(9,9,16,.82)),url(${texture})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {children}
    </GameModal>
  );
}
