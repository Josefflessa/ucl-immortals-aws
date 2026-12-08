import type { ReactNode } from 'react';
import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { IconButton, type UiIntent } from './primitives';
import { Tabs as PrimitiveTabs, TabsContent as PrimitiveTabsContent, TabsList as PrimitiveTabsList, TabsTrigger as PrimitiveTabsTrigger } from '../components/ui/tabs';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';

export function Tabs(props: React.ComponentProps<typeof PrimitiveTabs>) {
  return <PrimitiveTabs {...props} className={cn('ui-tabs-root', props.className)} />;
}

export function TabList(props: React.ComponentProps<typeof PrimitiveTabsList>) {
  return <PrimitiveTabsList {...props} className={cn('ui-tabs', props.className)} />;
}

export function Tab(props: React.ComponentProps<typeof PrimitiveTabsTrigger>) {
  return <PrimitiveTabsTrigger {...props} className={cn('ui-tab', props.className)} />;
}

export function TabPanel(props: React.ComponentProps<typeof PrimitiveTabsContent>) {
  return <PrimitiveTabsContent {...props} className={cn('ui-tab-panel', props.className)} />;
}

/** What the modal is about. Drives the border, the icon tile and the main action in the footer. */
export type ModalTone = 'neutral' | 'brand' | 'success' | 'danger' | 'info' | 'warning';
/** Closed set of widths: sm 400 (warning, confirmation), md 560 (default), wide 760 (flows),
 *  xl 1180 (player sheet on desktop) and full (the whole viewport). On a phone `sm` is a centred
 *  card and md, wide and xl are a bottom sheet. */
export type ModalSize = 'sm' | 'md' | 'wide' | 'xl' | 'full';

interface ModalTitleProps {
  /** Short, sentence case (the CSS uppercases it). */
  title: ReactNode;
  /** Icon shown in the fixed 40px tile, coloured by the modal tone. */
  icon?: ReactNode;
  /** Only state (who, how many, which round). Never help text. */
  subtitle?: ReactNode;
  /** The element that carries the title (Radix Title inside a modal). */
  as?: React.ElementType;
  className?: string;
}

/** The one modal heading: optional icon tile, title and a state subtitle. */
export function ModalTitle({ title, icon, subtitle, as: TitleTag = 'h2', className }: ModalTitleProps) {
  return (
    <div className={cn('ui-modal__heading', className)}>
      {icon ? <span className="ui-modal__icon" aria-hidden="true">{icon}</span> : null}
      <div className="min-w-0">
        <TitleTag className="ui-modal__title">{title}</TitleTag>
        {subtitle ? <p className="ui-modal__subtitle">{subtitle}</p> : null}
      </div>
    </div>
  );
}

interface ModalActionsProps {
  /** Buttons in reading order: secondary first, the main action last (right on desktop, full width on a phone). */
  children: ReactNode;
  /** Content on the far left of the row (a third, lesser action or a short state such as "2 de 3"). */
  aside?: ReactNode;
  /** Three or more actions: on a phone the main action takes a row and the others share the one below. */
  stack?: boolean;
  className?: string;
}

/** The one modal footer row. */
export function ModalActions({ children, aside, stack = false, className }: ModalActionsProps) {
  return (
    <div className={cn('ui-modal__actions', stack && 'ui-modal__actions--stack', className)}>
      {aside ? <div className="ui-modal__actions-aside">{aside}</div> : null}
      {children}
    </div>
  );
}

const INTENT_TONE: Record<UiIntent, ModalTone> = { primary: 'brand', secondary: 'neutral', ghost: 'neutral', danger: 'danger', success: 'success', info: 'info' };
const TONE_ICON: Partial<Record<ModalTone, ReactNode>> = { danger: <TriangleAlert />, success: <Check />, info: <Info />, warning: <TriangleAlert /> };

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Plain text or rich content (a cost, a before and after). */
  description: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: string;
  onConfirm: () => void;
  intent?: UiIntent;
  /** Replaces the icon of the tone. `null` hides it. */
  icon?: ReactNode;
}

/** Short yes or no question. No X: Cancelar (or Esc) is the way out. A centred card, like every `sm` modal. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', onConfirm, intent = 'danger', icon }: ConfirmDialogProps) {
  const tone = INTENT_TONE[intent];
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="ui-modal-backdrop z-(--ui-z-modal-stacked)">
          <AlertDialogPrimitive.Content className="ui-modal ui-modal--sm" data-tone={tone}>
            <div className="ui-modal__header flex-shrink-0">
              <ModalTitle as={AlertDialogPrimitive.Title} title={title} icon={icon === undefined ? TONE_ICON[tone] : icon} />
            </div>
            <AlertDialogPrimitive.Description asChild>
              <div className="ui-modal__body min-h-0 flex-1 text-sm leading-relaxed text-[var(--ui-text-muted)]">{description}</div>
            </AlertDialogPrimitive.Description>
            <div className="ui-modal__footer">
              <ModalActions>
                <AlertDialogPrimitive.Cancel className="ui-btn ui-btn--ghost">{cancelLabel}</AlertDialogPrimitive.Cancel>
                <AlertDialogPrimitive.Action className="ui-btn ui-btn--primary" onClick={onConfirm}>{confirmLabel}</AlertDialogPrimitive.Action>
              </ModalActions>
            </div>
          </AlertDialogPrimitive.Content>
        </AlertDialogPrimitive.Overlay>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}

interface GameModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Short, sentence case. With `bare` it is only read by screen readers. */
  title?: ReactNode;
  /** Icon for the header tile, coloured by `tone`. */
  icon?: ReactNode;
  /** State under the title (who, how many, which round). Never help text. */
  subtitle?: ReactNode;
  /** Content centred between the title and close button. */
  headerCenter?: ReactNode;
  /** Extra header content before the close button (e.g. a tab counter). */
  headerExtra?: ReactNode;
  /** Footer content: a `ModalActions` row. */
  footer?: ReactNode;
  /** Content pinned between the header and the scrollable body — e.g. a row
   * of section tabs that should stay visible while the body scrolls. */
  stickyTop?: ReactNode;
  size?: ModalSize;
  /** Intent of the modal: border, icon tile and main action. Default neutral. */
  tone?: ModalTone;
  /** No header and no padding: the content draws the whole surface (pack opening, reveal).
   * Focus trap, Esc and layering still come from the shell. Give a `title` for screen readers. */
  bare?: boolean;
  /** A modal opened on top of another already-open modal (e.g. a purchase
   * confirmation over the shop's item modal). Only set this where that is
   * actually true — most modals are the base layer. */
  stacked?: boolean;
  /**
   * false = the decision is mandatory: no X, no Esc, no click-outside.
   * Only the explicit action button(s) in `footer`/children close it
   * (recruitment pick, mission result, trade invite).
   */
  dismissible?: boolean;
  /** aria-label of the close button. Default 'Fechar'. */
  closeLabel?: string;
  bodyClassName?: string;
  bodyStyle?: React.CSSProperties;
  className?: string;
  children?: ReactNode;
}

/**
 * The one modal shell for every game overlay. Built on Radix Dialog (real
 * Esc + focus trap + focus return) and styled with the .ui-modal* classes:
 * fixed header, scrolling body, fixed footer.
 */
export function GameModal({
  open, onOpenChange, title, icon, subtitle, headerCenter, headerExtra, footer, stickyTop,
  size = 'md', tone = 'neutral', bare = false, stacked = false, dismissible = true, closeLabel = 'Fechar',
  bodyClassName, bodyStyle, className, children,
}: GameModalProps) {
  const full = size === 'full';
  // One rule for phones: small modals (warnings, confirmations, quick results) stay a centred card,
  // every other size comes up from the bottom edge, with its actions under the thumb.
  const sheet = size !== 'sm' && !full;
  const hasHeader = !bare && Boolean(title || headerCenter || headerExtra || dismissible);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={next => { if (dismissible || next) onOpenChange(next); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn('ui-modal-backdrop', bare && full ? 'z-(--ui-z-takeover)' : stacked ? 'z-(--ui-z-modal-stacked)' : 'z-(--ui-z-modal)', full && 'ui-modal-backdrop--full', bare && 'ui-modal-backdrop--bare', sheet && 'ui-modal-backdrop--sheet')}
          onClick={event => { if (!dismissible) event.preventDefault(); }}
        >
          <DialogPrimitive.Content
            className={cn('ui-modal', size !== 'md' && `ui-modal--${size}`, sheet && 'ui-modal--sheet', bare && 'ui-modal--bare', className)}
            data-tone={tone}
            aria-describedby={undefined}
            onPointerDownOutside={event => {
              // On touch, Radix only decides "outside" on the click that follows the tap. A tap
              // that confirmed a stacked modal (e.g. a purchase confirmation) arrives after that
              // modal is gone, so it would close this one too. Its target is no longer in the
              // page: that is not a tap outside this modal.
              const target = event.target as Node | null;
              if (!dismissible || (target && !target.isConnected)) event.preventDefault();
            }}
            // Tocar na placa do tutorial (um portal fora do modal) não é tocar fora do modal: não pode fechá-lo.
            onInteractOutside={event => { if ((event.target as Element | null)?.closest?.('[data-tour-layer]')) event.preventDefault(); }}
            onEscapeKeyDown={event => { if (!dismissible) event.preventDefault(); }}
            onOpenAutoFocus={dismissible ? undefined : event => event.preventDefault()}
          >
            {!title || bare ? <DialogPrimitive.Title className="sr-only">{title || 'Janela'}</DialogPrimitive.Title> : null}
            {hasHeader && (
              <div className="ui-modal__header flex-shrink-0">
                {title ? <ModalTitle as={DialogPrimitive.Title} title={title} icon={icon} subtitle={subtitle} /> : <span />}
                {headerCenter}
                <div className="flex flex-shrink-0 items-center gap-2">
                  {headerExtra}
                  {dismissible ? (
                    <DialogPrimitive.Close asChild>
                      <IconButton label={closeLabel}>
                        <X size={20} strokeWidth={2} aria-hidden="true" />
                      </IconButton>
                    </DialogPrimitive.Close>
                  ) : null}
                </div>
              </div>
            )}
            {stickyTop ? <div className="flex-shrink-0">{stickyTop}</div> : null}
            <div className={cn('ui-modal__body min-h-0 flex-1', bodyClassName)} style={bodyStyle}>
              {children}
            </div>
            {footer ? <div className="ui-modal__footer">{footer}</div> : null}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
