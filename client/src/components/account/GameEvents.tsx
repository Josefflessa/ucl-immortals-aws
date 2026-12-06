// UCL Immortals — account events: the home shortcut and the event card used on
// the events screen (challenges, progress and the frame each event unlocks).

import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Check, ChevronDown, Clock, Lock, PartyPopper, Sparkles } from 'lucide-react';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { getProfileCover } from '@shared/profileCovers';
import { ALL_UNIQUE_CARDS, COACHES, type Player } from '@shared/game/gameData';
import { getCrest } from '@shared/game/crests';
import type { EventChoiceState, EventObjectiveState, GameEventState } from '../../contexts/AccountContext';
import { Button, ConfirmDialog, GameModal, ModalActions, StatusBanner } from '../../design-system';
import { cn } from '../../lib/utils';
import PlayerCard from '../game/PlayerCard';
import { NAME_STYLE_BY_KEY } from '@shared/game/nameStyles';
import StyledName from './StyledName';
import { FrameImage } from './AvatarFrame';
import { toast } from 'sonner';
import { useAlbum } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import { CLASH_SKIN_BY_KEY } from '@shared/game/clashSkins';
import { ClashSkinShowcase, ClashSkinThumb } from '../motion/ClashSkinPreview';
import { COSMETIC_KIND_LABEL } from '../season/PassRewardArt';
import { PitchPreview } from '../game/pitch/LivePitch';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { coachBaseDescription, coachPrimeDefinition } from '../../lib/coachPrime';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Termina em 12 dias", "Começa amanhã", "Evento encerrado". */
export function eventTimeLabel(event: Pick<GameEventState, 'status' | 'startsAt' | 'endsAt'>, now = Date.now()): string {
  if (event.status === 'ended') return 'Evento encerrado';
  const target = event.status === 'upcoming' ? event.startsAt : event.endsAt;
  const days = Math.ceil((target - now) / DAY_MS);
  const verb = event.status === 'upcoming' ? 'Começa' : 'Termina';
  if (days <= 1) {
    const hours = Math.max(1, Math.ceil((target - now) / (60 * 60 * 1000)));
    return hours < 24 ? `${verb} em ${hours} ${hours === 1 ? 'hora' : 'horas'}` : `${verb} amanhã`;
  }
  return `${verb} em ${days} dias`;
}

/** Home shortcut to the events screen; the badge counts running events still open. */
export function EventsHomeButton({ pending, onOpen }: { pending: number; onOpen: () => void }) {
  return (
    <Button
      type="button"
      intent="ghost"
      aria-label={pending > 0 ? `Eventos: ${pending} em andamento` : 'Eventos'}
      title="Eventos"
      onClick={onOpen}
      className="relative size-10 min-h-10 w-10 justify-center rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)]/90 p-0 sm:size-11 sm:min-h-11 sm:w-11"
    >
      <PartyPopper size={19} aria-hidden="true" />
      {pending > 0 ? (
        <span aria-hidden="true" className="pointer-events-none absolute -right-0.5 -top-0.5 z-10 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--ui-bg-raised)] bg-[var(--ui-brand)] px-0.5 text-micro font-extrabold leading-none tabular-nums text-[var(--ui-brand-ink)]">
          {pending > 9 ? '9+' : pending}
        </span>
      ) : null}
    </Button>
  );
}


/** The challenges of an event with their progress. */
function ObjectiveList({ objectives, color }: { objectives: EventObjectiveState[]; color: string }) {
  return (
    // PC: com 1 ou 2 desafios a grade usa só as colunas necessárias, em vez de deixar uma terceira coluna vazia e estreitar os cartões.
    <ol className={cn('grid grid-cols-1 gap-2 md:grid-cols-3', objectives.length === 1 && 'xl:grid-cols-1', objectives.length === 2 && 'xl:grid-cols-2')}>
      {objectives.map(objective => {
        const ratio = Math.min(1, objective.progress / Math.max(1, objective.target));
        return (
          <li key={objective.id} className="flex flex-col rounded-xl border bg-[var(--ui-surface-1)] p-3" style={{ borderColor: objective.done ? `color-mix(in srgb, ${color} 50%, var(--ui-line-subtle))` : 'var(--ui-line-subtle)' }}>
            <div className="flex items-start gap-2.5">
              <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border', objective.done ? 'border-transparent text-[var(--ui-brand-ink)]' : 'border-[var(--ui-line-strong)]')} style={objective.done ? { background: color } : undefined}>
                {objective.done ? <Check size={12} aria-hidden="true" /> : null}
              </span>
              <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-[var(--ui-text)]">{objective.label}</span>
              <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: objective.done ? color : 'var(--ui-text-soft)' }}>{Math.min(objective.progress, objective.target)}/{objective.target}</span>
            </div>
            <div className="mt-auto pt-2.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ui-surface-3)]" role="progressbar" aria-valuemin={0} aria-valuemax={objective.target} aria-valuenow={Math.min(objective.progress, objective.target)}>
                <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: color }} />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The reward on the left of every event header: the same width for all events, so their titles line up. */
function RewardSlot({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex w-24 shrink-0 justify-center sm:w-28', className)}>{children}</div>;
}

/** The reward card, centred in the reward column. */
function RewardCard({ player, dimmed }: { player: Player; dimmed?: boolean }) {
  return (
    <RewardSlot className={dimmed ? 'grayscale' : undefined}>
      <PlayerCard player={player} scale={0.42} />
    </RewardSlot>
  );
}

/** A regular event whose permanent reward is its event-exclusive coach. */
/** PC: os dois cartões de uma mesma linha abrem e fecham juntos (EventPair). No celular e fora de um par cada cartão abre sozinho. */
const EventPairContext = createContext<{ open: boolean; set: (open: boolean) => void } | null>(null);
export function EventPair({ children }: { children: ReactNode }) {
  const [open, set] = useState(false);
  return <EventPairContext.Provider value={{ open, set }}>{children}</EventPairContext.Provider>;
}
function useEventExpanded(initial = false): [boolean, (value: boolean | ((current: boolean) => boolean)) => void] {
  const pair = useContext(EventPairContext);
  const wide = useMediaQuery('(min-width: 1280px)');
  const [local, setLocal] = useState(initial);
  if (pair && wide) return [pair.open, value => pair.set(typeof value === 'function' ? value(pair.open) : value)];
  return [local, setLocal];
}

export function CoachRewardEventCard({ event }: { event: GameEventState }) {
  const [expanded, setExpanded] = useEventExpanded();
  const detailsId = useId();
  const coach = COACHES.find(item => item.id === event.rewardCoachId);
  const color = coach?.id === 'tele_santana' ? '#F0C674' : coach?.id === 'arsene_wenger' ? '#E879F9' : '#E45A61';
  const done = event.objectives.filter(objective => objective.done).length;
  const unlocked = !!event.coachUnlocked;
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !unlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      <div className="flex items-center gap-4 p-4" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${color} 15%, transparent), transparent 70%)` }}>
        <RewardSlot>
          {coach?.photoUrl ? <img src={coach.photoUrl} alt={coach.name} className={cn('size-20 rounded-2xl border border-[var(--ui-line-subtle)] object-cover object-top', event.status === 'ended' && !unlocked && 'grayscale')} /> : <Lock size={30} aria-hidden="true" className="text-[var(--ui-text-faint)]" />}
        </RewardSlot>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
            {unlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            Recompensa: técnico {coach?.name ?? 'exclusivo'}{unlocked ? ' · conquistado' : ''}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length} desafios concluídos</p>
        </div>
      </div>
      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {coach ? <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
          <p className="font-display text-lg text-[var(--ui-text)]">{coach.specialAbilityName}</p>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">{coachBaseDescription(coach).join(' ')}</p>
          <p className="mt-1 text-sm text-[var(--ui-text-soft)]">{coachPrimeDefinition(coach).normal}</p>
        </div> : null}
        {unlocked ? <StatusBanner tone="success" silent title={`${coach?.name ?? 'Técnico'} desbloqueado`}>O técnico está disponível para escolha e também pode ser selecionado na troca de treinador da Loja.</StatusBanner> : null}
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafios</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={color} />
        {!unlocked && event.status !== 'ended' ? <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Contam competições solo e online concluídas com a conta durante o evento. O técnico conquistado fica disponível permanentemente.</p> : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}

const cardById = (id: string) => ALL_UNIQUE_CARDS.find(card => card.id === id) ?? null;
const CHOICE_COLOR = 'var(--ui-brand-strong)';
/** Mini-eventos de Única com identidade própria: cor de destaque e fundo do cartão (a textura da própria Única). */
const CARD_EVENT_THEME: Record<string, { accent: string; backdrop: string }> = {
  'sosa-libertadores-2026': { accent: '#3FD07F', backdrop: '/cards/sosa_libertadores_bg.webp' },
};

/** One option of a choice event: the card it unlocks, its club and its challenges. */
function ChoiceOption({ choice, selectable, onPick }: { choice: EventChoiceState; selectable: boolean; onPick?: () => void }) {
  const card = choice.cardId ? cardById(choice.cardId) : null;
  const crest = getCrest(choice.crestId);
  return (
    <li className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-2">
      {card ? <PlayerCard player={card} scale={0.46} /> : choice.rewardClashSkinKey ? <ClashSkinThumb skinKey={choice.rewardClashSkinKey} className="w-12 shrink-0" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          {crest ? <img src={crest.url} alt="" className="size-5 shrink-0 object-contain" /> : null}
          <span className="truncate font-display text-lg leading-none text-[var(--ui-text)]">{choice.label}</span>
        </div>
        <ul className="space-y-1 text-[11px] leading-snug text-[var(--ui-text-muted)]">
          {choice.objectives.map(label => <li key={label}>{label}</li>)}
        </ul>
        {selectable ? <Button type="button" intent="primary" onClick={onPick} className="w-full">ESCOLHER {choice.label.toUpperCase()}</Button> : null}
      </div>
    </li>
  );
}

/**
 * A choice event: the account picks one option (for good), then completes its
 * challenges to unlock its reward.
 */
export function ChoiceEventCard({ event, onChoose }: { event: GameEventState; onChoose: (choice: string) => Promise<void> }) {
  const choices = event.choices ?? [];
  const choiceSkinEvent = choices.some(choice => choice.rewardClashSkinKey);
  const [expanded, setExpanded] = useEventExpanded();
  const [confirming, setConfirming] = useState<EventChoiceState | null>(null);
  const [previewChoice, setPreviewChoice] = useState<EventChoiceState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const detailsId = useId();
  const chosen = choices.find(choice => choice.key === event.chosenKey) ?? null;
  const chosenCard = chosen?.cardId ? cardById(chosen.cardId) : null;
  const chosenSkin = chosen?.rewardClashSkinKey ? CLASH_SKIN_BY_KEY.get(chosen.rewardClashSkinKey) : null;
  const rewardUnlocked = chosenCard ? event.cardUnlocked : chosenSkin ? !!event.clashSkinUnlocked : false;
  const done = event.objectives.filter(objective => objective.done).length;
  const pick = async (choice: EventChoiceState) => {
    setBusy(true);
    setError('');
    try {
      await onChoose(choice.key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar a escolha agora.');
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !rewardUnlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${CHOICE_COLOR} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      <div className="flex items-center gap-4 p-4" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${CHOICE_COLOR} 16%, transparent), transparent 70%)` }}>
        {chosenCard ? (
          <RewardCard player={chosenCard} />
        ) : chosenSkin ? (
          <RewardSlot><ClashSkinThumb skinKey={chosenSkin.key} className="w-20" /></RewardSlot>
        ) : (
          <RewardSlot>
            <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
              {choices.map(choice => { const crest = getCrest(choice.crestId); return crest ? <img key={choice.key} src={crest.url} alt="" className="size-10 object-contain" /> : null; })}
            </div>
          </RewardSlot>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color: CHOICE_COLOR }}>
            {rewardUnlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            {chosenCard ? `Recompensa: Carta Única ${chosenCard.shortName}${rewardUnlocked ? ' · conquistada' : ''}`
              : chosenSkin ? `Recompensa: skin ${chosenSkin.name}${rewardUnlocked ? ' · conquistada' : ''}`
                : chosen ? 'Recompensa da opção escolhida' : choiceSkinEvent ? 'Escolha uma skin de Confronto' : 'Recompensa: a Carta Única do clube que você escolher'}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">
            {chosen ? `${chosen.label} · ${done}/${event.objectives.length} desafios concluídos` : event.status === 'active' ? 'Escolha o seu clube' : event.status === 'upcoming' ? '4 clubes para escolher' : 'Nenhum clube escolhido'}
          </p>
        </div>
      </div>

      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {error ? <StatusBanner tone="danger" title="Não foi possível escolher">{error}</StatusBanner> : null}
        {rewardUnlocked && chosenCard ? (
          <StatusBanner tone="success" silent title={`${chosenCard.shortName} liberado`}>A carta agora pode ser escolhida em Escolher Única, na loja das suas competições.</StatusBanner>
        ) : null}
        {rewardUnlocked && chosenSkin ? (
          <StatusBanner tone="success" silent title={`${chosenSkin.name} liberada`}>A skin está disponível no Inventário, em Cosméticos → Aberturas.</StatusBanner>
        ) : null}
        {chosen ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="ui-kicker">Desafios · {chosen.label}</span>
              <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
            </div>
            <ObjectiveList objectives={event.objectives} color={CHOICE_COLOR} />
            {!rewardUnlocked && event.status !== 'ended' ? (
              <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Valem competições solo e online concluídas com a conta durante o evento. Nas missões de escudo, escolha o escudo do clube ao montar o time.</p>
            ) : null}
          </>
        ) : (
          <>
            <span className="ui-kicker">{event.status === 'active' ? 'Escolha o seu clube · a escolha é definitiva' : 'Clubes do evento'}</span>
            {choiceSkinEvent ? <Button type="button" intent="secondary" onClick={() => setPreviewChoice(choices[0])} className="w-full">VER PRÉVIA</Button> : null}
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {choices.map(choice => <ChoiceOption key={choice.key} choice={choice} selectable={event.status === 'active'} onPick={() => setConfirming(choice)} />)}
            </ul>
          </>
        )}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
      {previewChoice?.rewardClashSkinKey ? (
        <GameModal
          open
          size="full"
          title={(CLASH_SKIN_BY_KEY.get(previewChoice.rewardClashSkinKey)?.name ?? previewChoice.label).toUpperCase()}
          subtitle={<span>{COSMETIC_KIND_LABEL['clash-skin']} · {event.name}</span>}
          className="clash-choice-preview"
          closeLabel="Fechar visualização"
          onOpenChange={open => { if (!open) setPreviewChoice(null); }}
          footer={event.status === 'active' ? <ModalActions>
            <Button type="button" intent="primary" onClick={() => { setPreviewChoice(null); setConfirming(previewChoice); }}>Escolher {previewChoice.label}</Button>
          </ModalActions> : undefined}
        >
          {/* Same stage as the pass and the Pantheon previews (PassRewardPreview), with the options on top to compare the skins. */}
          <div className="mx-auto grid min-h-[calc(100dvh-170px)] w-full max-w-[720px] content-center place-items-center gap-6 pb-10 pt-6">
            <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Opções de skin">
              {choices.map(choice => choice.rewardClashSkinKey ? (
                <Button key={choice.key} type="button" intent={choice.key === previewChoice.key ? 'primary' : 'secondary'} aria-pressed={choice.key === previewChoice.key} onClick={() => setPreviewChoice(choice)} className="w-full">
                  {choice.label}
                </Button>
              ) : null)}
            </div>
            <ClashSkinShowcase skinKey={previewChoice.rewardClashSkinKey} allowUpscale maxViewportHeightRatio={0.78} />
          </div>
        </GameModal>
      ) : null}
      <ConfirmDialog
        open={!!confirming}
        onOpenChange={open => { if (!open && !busy) setConfirming(null); }}
        title={confirming ? `Escolher ${confirming.label}?` : ''}
        description={confirming ? `Você vai escolher ${confirming.rewardClashSkinKey ? `a skin ${CLASH_SKIN_BY_KEY.get(confirming.rewardClashSkinKey)?.name ?? ''}` : `a Carta Única ${cardById(confirming.cardId ?? '')?.shortName ?? ''}`} deste clube. A escolha é definitiva: não dá para trocar neste evento.` : ''}
        confirmLabel="Escolher"
        intent="primary"
        onConfirm={() => { if (confirming) void pick(confirming); }}
      />
    </article>
  );
}

/** A regular event whose reward is an event Única: the card, the challenges, and the card once won. */
export function CardRewardEventCard({ event }: { event: GameEventState }) {
  // Collapsed by default, like the other events: the header says what it is.
  const [expanded, setExpanded] = useEventExpanded();
  const detailsId = useId();
  const card = event.rewardCardId ? cardById(event.rewardCardId) : null;
  const theme = CARD_EVENT_THEME[event.id];
  const accent = theme?.accent ?? CHOICE_COLOR;
  const done = event.objectives.filter(objective => objective.done).length;
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !event.cardUnlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${accent} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      <div className="flex items-center gap-4 p-4" style={{ background: theme ? `linear-gradient(110deg, rgba(4,16,10,0.94) 30%, rgba(4,16,10,0.55)), url(${theme.backdrop}) center 30% / cover` : `linear-gradient(120deg, color-mix(in srgb, ${accent} 16%, transparent), transparent 70%)` }}>
        {card ? <RewardCard player={card} dimmed={!event.cardUnlocked && event.status === 'ended'} /> : null}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color: accent }}>
            {event.cardUnlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            Recompensa: Carta Única {card?.shortName ?? ''}{event.cardUnlocked ? ' · conquistada' : ''}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length} desafios concluídos</p>
        </div>
      </div>

      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {event.cardUnlocked && card ? (
          <StatusBanner tone="success" silent title={`${card.shortName} liberado`}>A carta agora pode ser escolhida em Escolher Única, na loja das suas competições.</StatusBanner>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafios</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={accent} />
        {!event.cardUnlocked && event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Valem competições solo e online concluídas com a conta durante o evento.</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}

/** A regular event whose prize is a pitch skin: the stadium itself is shown on the card. */
export function PitchRewardEventCard({ event }: { event: GameEventState }) {
  const [expanded, setExpanded] = useEventExpanded();
  const [busy, setBusy] = useState(false);
  const detailsId = useId();
  const { album, equipPitch } = useAlbum();
  const theme = pitchThemeFor(event.rewardPitchKey);
  const color = '#E8C84A';
  const done = event.objectives.filter(objective => objective.done).length;
  const unlocked = !!event.pitchUnlocked;
  const inUse = unlocked && album?.pitchKey === event.rewardPitchKey;
  const use = async () => {
    if (!event.rewardPitchKey) return;
    setBusy(true);
    try {
      await equipPitch(event.rewardPitchKey);
      toast.success(`Gramado ${theme.name} aplicado aos seus jogos em casa.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível aplicar o gramado.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !unlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      {/* The prize next to the event: the stadium the player will play in. */}
      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:items-center" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${color} 12%, transparent), transparent 70%)` }}>
        <div className="relative overflow-hidden rounded-lg border border-[var(--ui-line-subtle)]">
          <PitchPreview theme={theme} className={cn(!unlocked && event.status === 'ended' && 'grayscale')} />
        </div>
        <div className="flex min-w-0 items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
              {unlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
              Recompensa: gramado {theme.name}{unlocked ? ' · conquistado' : ''}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-2xl leading-none tabular-nums text-[var(--ui-text)]">{event.objectives[0]?.progress ?? 0}<span className="text-base text-[var(--ui-text-muted)]">/{event.objectives[0]?.target ?? 0}</span></div>
            <div className="mt-1 text-label text-[var(--ui-text-muted)]">vitórias</div>
          </div>
        </div>
      </div>
      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafio</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={color} />
        {unlocked ? (
          <Button type="button" intent="primary" disabled={inUse} loading={busy} onClick={() => void use()} className="w-full sm:w-auto">
            {inUse ? <><Check size={15} aria-hidden="true" /> EM USO NAS PARTIDAS</> : 'USAR NAS PARTIDAS'}
          </Button>
        ) : event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Contam as partidas das competições solo e online concluídas com a conta durante o evento. O gramado fica com você para sempre e pode ser trocado em Inventário › Cosméticos › Gramados.</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}

/** A regular event whose prize is a skin of the match opening ("Confronto"): the skin itself is shown on the card. */
export function ClashSkinRewardEventCard({ event }: { event: GameEventState }) {
  const [expanded, setExpanded] = useEventExpanded();
  const [busy, setBusy] = useState(false);
  const detailsId = useId();
  const { account, updateProfile } = useAccount();
  const skinKey = event.rewardClashSkinKey ?? null;
  const skinName = skinKey ? CLASH_SKIN_BY_KEY.get(skinKey)?.name ?? '' : '';
  const color = '#E8C84A';
  const done = event.objectives.filter(objective => objective.done).length;
  const unlocked = !!event.clashSkinUnlocked;
  const inUse = unlocked && account?.clashSkinKey === skinKey;
  const use = async () => {
    if (!skinKey) return;
    setBusy(true);
    try {
      await updateProfile({ clashSkinKey: skinKey });
      toast.success(`Abertura ${skinName} aplicada às suas partidas.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível aplicar a abertura.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !unlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      {/* O prêmio ao lado do evento: a abertura que a pessoa vai ver nas partidas. */}
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 p-4 sm:grid-cols-[8rem_minmax(0,1fr)]" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${color} 12%, transparent), transparent 70%)` }}>
        <ClashSkinThumb skinKey={skinKey} className={cn('w-full', !unlocked && event.status === 'ended' && 'grayscale')} />
        <div className="flex min-w-0 items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
              {unlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
              Recompensa: abertura {skinName}{unlocked ? ' · conquistada' : ''}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-2xl leading-none tabular-nums text-[var(--ui-text)]">{done}<span className="text-base text-[var(--ui-text-muted)]">/{event.objectives.length}</span></div>
            <div className="mt-1 text-label text-[var(--ui-text-muted)]">desafios</div>
          </div>
        </div>
      </div>
      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafios</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={color} />
        {unlocked ? (
          <Button type="button" intent="primary" disabled={inUse} loading={busy} onClick={() => void use()} className="w-full sm:w-auto">
            {inUse ? <><Check size={15} aria-hidden="true" /> EM USO NAS PARTIDAS</> : 'USAR NAS PARTIDAS'}
          </Button>
        ) : event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Contam as competições solo e online concluídas com a conta durante o evento. A abertura fica com você para sempre e pode ser trocada no Inventário, na aba Cosméticos.</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}

/** A regular event that permanently unlocks a national-team crest. */
export function CrestRewardEventCard({ event }: { event: GameEventState }) {
  const [expanded, setExpanded] = useEventExpanded();
  const detailsId = useId();
  const crest = event.rewardCrestId ? getCrest(event.rewardCrestId) : null;
  const color = '#39B86A';
  const done = event.objectives.filter(objective => objective.done).length;
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !event.crestUnlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      <div className="flex items-center gap-4 p-4" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${color} 15%, transparent), transparent 70%)` }}>
        <RewardSlot>
          {crest ? <img src={crest.url} alt="" className="size-16 object-contain" /> : <Lock size={30} aria-hidden="true" className="text-[var(--ui-text-faint)]" />}
        </RewardSlot>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
            {event.crestUnlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            Recompensa: escudo {crest?.name ?? 'da seleção'}{event.crestUnlocked ? ' · conquistado' : ''}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length} desafios concluídos</p>
        </div>
      </div>
      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {event.crestUnlocked ? (
          <StatusBanner tone="success" silent title={`${crest?.name ?? 'Escudo da seleção'} desbloqueado`}>
            O escudo está disponível para sempre na seção Seleções ao criar uma competição.
          </StatusBanner>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafios</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={color} />
        {!event.crestUnlocked && event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">As competições precisam ser concluídas com a conta durante o evento. O escudo conquistado fica disponível permanentemente.</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}

const STYLE_COLOR = '#f472b6';
/** Accent of each name-style event, keyed by its first style option. */
const STYLE_EVENT_ACCENT: Record<string, string> = { grafite: '#ff5ad9', retro: '#fb923c', fogo: '#f97316' };

/** Cover of a name-style event: its own styles fanned out, or the one the player chose. */
function NameStyleCover({ options, chosenKey }: { options: readonly string[]; chosenKey?: string }) {
  if (chosenKey || options.length !== 3) return <StyledName name="Aa" styleKey={chosenKey ?? 'lendario'} />;
  return (
    <div className="relative size-full overflow-hidden rounded-2xl" style={{ background: `radial-gradient(circle at 50% 55%, color-mix(in srgb, ${STYLE_EVENT_ACCENT[options[0]] ?? STYLE_COLOR} 30%, transparent), transparent 70%)` }}>
      <span className="absolute left-2 top-2 -rotate-12 text-xl opacity-80"><StyledName name="Aa" styleKey={options[1]} size="sm" /></span>
      <span className="absolute bottom-2 right-2 rotate-[10deg] text-xl opacity-80"><StyledName name="Aa" styleKey={options[2]} size="sm" /></span>
      <span className="absolute inset-0 grid place-items-center text-4xl"><StyledName name="Aa" styleKey={options[0]} /></span>
    </div>
  );
}

/**
 * A reward-choice event: complete the challenge, then pick one name style (for
 * good). The player then wears it from the pencil next to the name.
 */
export function NameStyleEventCard({ event, playerName, onChoose }: { event: GameEventState; playerName: string; onChoose: (styleKey: string) => Promise<void> }) {
  const [expanded, setExpanded] = useEventExpanded(event.completed && !event.chosenKey);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const detailsId = useId();
  const options = event.rewardNameStyles ?? [];
  const accent = STYLE_EVENT_ACCENT[options[0]] ?? STYLE_COLOR;
  const chosen = event.chosenKey ? NAME_STYLE_BY_KEY.get(event.chosenKey) : undefined;
  const done = event.objectives.filter(objective => objective.done).length;
  const canPick = event.completed && !event.chosenKey;
  const pick = async (styleKey: string) => {
    setBusy(true);
    setError('');
    try {
      await onChoose(styleKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar a escolha agora.');
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !event.chosenKey && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${accent} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      <div className="flex items-center gap-4 p-4" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${accent} 14%, transparent), transparent 70%)` }}>
        <div className="grid size-24 shrink-0 place-items-center rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-4xl sm:size-28" aria-hidden="true">
          <NameStyleCover options={options} chosenKey={chosen?.key} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color: accent }}>
            {chosen ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            {chosen ? `Estilo ${chosen.name} conquistado` : 'Recompensa: um estilo de nome à sua escolha'}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{canPick ? 'Desafio concluído · escolha o seu estilo' : `${done}/${event.objectives.length} desafios concluídos`}</p>
        </div>
      </div>

      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {error ? <StatusBanner tone="danger" title="Não foi possível escolher">{error}</StatusBanner> : null}
        <ObjectiveList objectives={event.objectives} color={accent} />
        <span className="ui-kicker block pt-1">{canPick ? 'Escolha o seu estilo · a escolha é definitiva' : chosen ? 'Seu estilo' : 'Estilos para escolher'}</span>
        {/* PC: tantas colunas quanto estilos (2 a 4), em vez de 5 colunas com cartões estreitos e o nome cortado. */}
        <ul className={cn('grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5', options.length === 2 && 'xl:grid-cols-2', options.length === 3 && 'xl:grid-cols-3', options.length === 4 && 'xl:grid-cols-4')}>
          {options.map(key => {
            const style = NAME_STYLE_BY_KEY.get(key);
            if (!style) return null;
            const isChosen = chosen?.key === key;
            return (
              <li key={key} className={cn('flex flex-col items-center gap-2 rounded-xl border bg-[var(--ui-surface-1)] p-3 text-center', isChosen ? 'border-[var(--ui-brand)]' : 'border-[var(--ui-line-subtle)]', chosen && !isChosen && 'opacity-40')}>
                <span className="block max-w-full font-display text-2xl"><StyledName name={playerName} styleKey={key} /></span>
                <span className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-muted)]">{style.name}</span>
                {canPick ? <Button type="button" intent="primary" onClick={() => setConfirming(key)} className="w-full">ESCOLHER</Button> : null}
              </li>
            );
          })}
        </ul>
        {chosen ? <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Para usar, toque no lápis ao lado do seu nome no perfil.</p> : event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Valem competições solo e online concluídas com a conta durante o evento.</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
      <ConfirmDialog
        open={!!confirming}
        onOpenChange={open => { if (!open && !busy) setConfirming(null); }}
        title={confirming ? `Escolher o estilo ${NAME_STYLE_BY_KEY.get(confirming)?.name ?? ''}?` : ''}
        description="A escolha é definitiva: neste evento você leva só um estilo."
        confirmLabel="Escolher"
        intent="primary"
        onConfirm={() => { if (confirming) void pick(confirming); }}
      />
    </article>
  );
}

/** One event: its rewards, time window, challenges with progress and a shortcut to wear the set. */
export function EventCard({ event, equippedFrame, equippedBackground, equippedCover, onEquip }: {
  event: GameEventState;
  equippedFrame: string | null;
  equippedBackground?: string;
  equippedCover?: string | null;
  onEquip: (frameKey: string, backgroundKey?: string, coverKey?: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Collapsed by default: the header says what the event is; details open on demand.
  const [expanded, setExpanded] = useEventExpanded();
  const detailsId = useId();
  const frameKey = event.frameKey ?? '';
  const coverKey = event.rewardProfileCoverKey ?? null;
  const frame = AVATAR_FRAME_BY_KEY.get(frameKey);
  const cover = coverKey ? getProfileCover(coverKey) : null;
  const card = event.rewardCardId ? cardById(event.rewardCardId) : null;
  const nameStyle = event.rewardNameStyleKey ? NAME_STYLE_BY_KEY.get(event.rewardNameStyleKey) ?? null : null;
  const hasSet = !!coverKey;
  const color = frame?.color ?? 'var(--ui-brand-strong)';
  const done = event.objectives.filter(objective => objective.done).length;
  const rewardUnlocked = event.frameUnlocked && (!coverKey || event.coverUnlocked)
    && (!card || event.cardUnlocked) && (!nameStyle || event.nameStyleUnlocked);
  // A full set (frame, cover, name style, Única) is shown as one cluster in the header, never split below it.
  const fullSet = !!card || !!nameStyle;
  const dimmed = !rewardUnlocked && event.status === 'ended';
  const frameStack = (
    <span className="relative block aspect-square w-full">
      {/* The frame with its own fixed background behind the photo. */}
      <span aria-hidden="true" className="absolute left-1/2 top-1/2 size-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={getFrameAvatarBackgroundStyle(frameKey)} />
      <FrameImage frameKey={frameKey} className={cn('absolute inset-0 aspect-square w-full', dimmed && 'grayscale')} />
    </span>
  );
  const wearing = equippedFrame === frameKey && (!coverKey || equippedCover === coverKey);
  const equip = async () => {
    setBusy(true);
    setError('');
    try {
      await onEquip(frameKey, undefined, coverKey ?? undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Não foi possível usar ${hasSet ? 'o conjunto' : 'a moldura'} agora.`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <article
      className={cn('overflow-hidden rounded-2xl border bg-[var(--ui-surface-inset)]', event.status === 'ended' && !rewardUnlocked && 'opacity-75')}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
      aria-label={`Evento ${event.name}`}
    >
      {/* Header: the reward on the left, what and until when on the right. */}
      <div className="flex items-center gap-4 p-4" style={{ background: `linear-gradient(120deg, color-mix(in srgb, ${color} 16%, transparent), transparent 70%)` }}>
        {fullSet ? (
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <div className={cn('relative shrink-0', dimmed && 'grayscale')} style={{ width: 172, height: 136 }}>
              <span className="absolute left-0 block" style={{ top: 10, width: 108 }}>{frameStack}</span>
              {card ? <span className="absolute right-0 top-0 z-10 block" style={{ width: 84, height: 136 }}><PlayerCard player={card} scale={0.42} /></span> : null}
              {cover ? <img src={cover.src} alt="" loading="lazy" className="absolute bottom-0 left-0 z-20 aspect-[10/7] rounded-md border border-white/50 object-cover shadow-lg" style={{ width: 76 }} /> : null}
            </div>
            {nameStyle ? <span className={cn('text-xl leading-tight', dimmed && 'grayscale')}><StyledName name="Seu nome" styleKey={nameStyle.key} /></span> : null}
          </div>
        ) : (
          <RewardSlot>
            <span className="relative block aspect-square w-full">
              {frameStack}
              {cover ? <img src={cover.src} alt="" loading="lazy" className="absolute -bottom-1 -right-1 z-10 aspect-[10/7] w-14 rounded-md border border-white/50 object-cover shadow-lg" /> : null}
            </span>
          </RewardSlot>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-none text-[var(--ui-text)] sm:text-3xl">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"><Clock size={12} aria-hidden="true" /> {eventTimeLabel(event)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
            {rewardUnlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            {fullSet
              ? `Recompensa: moldura, capa${nameStyle ? ', estilo de nome' : ''}${card ? ' e Única' : ''}${rewardUnlocked ? ' · conquistados' : ''}`
              : cover
                ? `Recompensa: moldura + capa ${cover.name}${rewardUnlocked ? ' · conquistados' : ''}`
                : `Recompensa: moldura ${frame?.name ?? ''}${event.frameUnlocked ? ' · conquistada' : ''}`}
          </p>
          <p className="mt-1 text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length} desafios concluídos</p>
        </div>
      </div>

      {expanded ? <div id={detailsId} className="space-y-3 border-t border-[var(--ui-line-subtle)] p-4">
        <p className="text-pretty text-sm leading-relaxed text-[var(--ui-text-muted)]">{event.description}</p>
        {error ? <StatusBanner tone="danger" title={`Não foi possível usar ${hasSet ? 'o conjunto' : 'a moldura'}`}>{error}</StatusBanner> : null}
        <div className="flex items-center justify-between gap-2">
          <span className="ui-kicker">Desafios</span>
          <span className="text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{done}/{event.objectives.length}</span>
        </div>
        <ObjectiveList objectives={event.objectives} color={color} />
        {rewardUnlocked ? (
          <Button type="button" intent="primary" disabled={wearing} loading={busy} onClick={() => void equip()} className="w-full sm:w-auto">
            {wearing ? <><Check size={15} aria-hidden="true" /> {hasSet ? 'USANDO O CONJUNTO' : 'USANDO A MOLDURA'}</> : <><Sparkles size={15} aria-hidden="true" /> {hasSet ? 'USAR O CONJUNTO' : 'USAR A MOLDURA'}</>}
          </Button>
        ) : event.status !== 'ended' ? (
          <p className="text-xs leading-relaxed text-[var(--ui-text-faint)]">Valem competições solo e online concluídas com a conta durante o evento. {hasSet ? 'Os itens do conjunto ficam com você para sempre.' : 'A moldura fica com você para sempre.'}</p>
        ) : null}
      </div> : null}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded(value => !value)}
        className="flex h-10 w-full items-center justify-center gap-1 border-t border-[var(--ui-line-subtle)] text-label font-black tracking-[0.16em] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]"
        style={{ fontFamily: 'var(--font-game), sans-serif' }}
      >
        <span>{expanded ? 'RECOLHER' : 'VER DETALHES'}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform', expanded && 'rotate-180')} />
      </button>
    </article>
  );
}
