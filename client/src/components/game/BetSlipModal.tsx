// UCL Immortals — bilhete de aposta
// Um único fluxo reúne placar, resultado, gols e ambas marcam.
import { useState, type ReactNode } from 'react';
import Crest from './Crest';
import {
  Bet,
  BetBuilderSelection,
  BetMarket,
  BET_BUILDER_MAX_SELECTIONS,
  BET_BUILDER_MIN_SELECTIONS,
  BetPayoutRules,
  DEFAULT_BET_PAYOUT_RULES,
  BET_MAX_GOALS,
  BET_TOTAL_CARDS_LINES,
  BET_TOTAL_GOALS_LINES,
  calculateBuilderMultiplier,
  normalizeBuilderSelections,
} from '@shared/game/bets';
import { Button, GameModal, ModalActions } from '../../design-system';
import { Check, CircleAlert, Target, Trash2 } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { cn } from '../../lib/utils';

function Stepper({ label, value, set, max }: { label: string; value: number; set: (n: number) => void; max: number }) {
  return (
    <div className="min-w-0 text-center">
      <span className="block truncate text-xs font-bold text-[var(--ui-text-soft)] sm:text-sm" title={label}>{label}</span>
      <div className="mt-2 flex items-center justify-center gap-0.5 sm:gap-2">
        <button type="button" onClick={() => set(Math.max(0, value - 1))} className="ui-icon-btn" aria-label={`Diminuir gols de ${label}`}>−</button>
        <output aria-label={`${label}: ${value} gols`} className="w-5 text-center font-display text-2xl font-black tabular-nums text-[var(--ui-text)] sm:w-8">{value}</output>
        <button type="button" onClick={() => set(Math.min(max, value + 1))} className="ui-icon-btn" aria-label={`Aumentar gols de ${label}`}>+</button>
      </div>
    </div>
  );
}

export type BetSlipSubmission = {
  market: BetMarket;
  homeGoals: number;
  awayGoals: number;
  stake: number;
  selections?: BetBuilderSelection[];
};

function sameSelection(a: BetBuilderSelection, b: BetBuilderSelection): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'exact_score' && b.type === 'exact_score') return a.homeGoals === b.homeGoals && a.awayGoals === b.awayGoals;
  if (a.type === 'outcome' && b.type === 'outcome') return a.value === b.value;
  if (a.type === 'total_goals' && b.type === 'total_goals') return a.operator === b.operator && a.line === b.line;
  if (a.type === 'total_cards' && b.type === 'total_cards') return a.operator === b.operator && a.line === b.line;
  return a.type === 'both_score' && b.type === 'both_score' && a.value === b.value;
}

function formatGoalLine(line: number): string {
  return line.toString().replace('.', ',');
}

function selectionLabel(selection: BetBuilderSelection): string {
  if (selection.type === 'exact_score') return `Placar ${selection.homeGoals}-${selection.awayGoals}`;
  if (selection.type === 'outcome') return selection.value === 'home' ? 'Casa vence' : selection.value === 'away' ? 'Fora vence' : 'Empate';
  if (selection.type === 'total_goals') return `${selection.operator === 'over' ? 'Mais de' : 'Menos de'} ${formatGoalLine(selection.line)} gols`;
  if (selection.type === 'total_cards') return `${selection.operator === 'over' ? 'Mais de' : 'Menos de'} ${formatGoalLine(selection.line)} cartões`;
  return selection.value ? 'Ambas marcam: sim' : 'Ambas marcam: não';
}

function Choice({ label, active, onClick, disabled = false }: { label: string; active: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} disabled={disabled}
      className="min-h-11 w-full rounded-lg border px-2 py-2 text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
      style={{
        fontFamily: 'var(--font-game), sans-serif',
        borderColor: active ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
        background: active ? 'var(--ui-brand-soft)' : 'var(--ui-surface-1)',
        color: active ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)',
      }}>
      {label}
    </button>
  );
}

/** One market: its name on the left (checked when it is in the ticket), its control on the right. No box around it, rows are told apart by a line. */
function MarketRow({ title, active = false, children }: { title: string; active?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-[var(--ui-line-subtle)] py-3.5 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <h4 className="flex items-center gap-1.5 text-sm font-black leading-tight" style={{ color: active ? 'var(--ui-brand-strong)' : 'var(--ui-text)' }}>
        {active ? <Check size={15} className="shrink-0" aria-hidden="true" /> : null}{title}
      </h4>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export default function BetSlipModal({ homeName, awayName, homeCrestId, awayCrestId, existing, remainingCap, points, payoutRules, onConfirm, onCancelBet, onClose }: {
  homeName: string;
  awayName: string;
  homeCrestId?: string;
  awayCrestId?: string;
  existing?: Bet;
  remainingCap: number;
  points: number;
  payoutRules?: BetPayoutRules;
  onConfirm: (submission: BetSlipSubmission) => void;
  onCancelBet?: () => void;
  onClose: () => void;
}) {
  const effectivePayoutRules = payoutRules ?? existing?.payoutRules ?? DEFAULT_BET_PAYOUT_RULES;
  const initialSelections = existing?.market === 'builder'
    ? (normalizeBuilderSelections(existing.selections) ?? [])
    : existing
      ? [{ type: 'exact_score' as const, homeGoals: existing.homeGoals, awayGoals: existing.awayGoals }]
      : [];
  const initialExact = initialSelections.find((selection): selection is Extract<BetBuilderSelection, { type: 'exact_score' }> => selection.type === 'exact_score');
  const [homeGoals, setHomeGoals] = useState(initialExact?.homeGoals ?? 1);
  const [awayGoals, setAwayGoals] = useState(initialExact?.awayGoals ?? 0);
  const [selections, setSelections] = useState<BetBuilderSelection[]>(initialSelections);
  // Editing keeps the current stake in escrow, so it must count as available
  // funds while changing this ticket. placeBet charges only the difference.
  const availablePoints = Math.max(0, points + (existing?.stake ?? 0));
  const maxStake = Math.max(0, Math.min(remainingCap, availablePoints));
  const [stake, setStake] = useState(Math.min(existing?.stake ?? Math.min(50, maxStake), maxStake));
  const exactSelection = selections.find((selection): selection is Extract<BetBuilderSelection, { type: 'exact_score' }> => selection.type === 'exact_score');
  const exactOnly = selections.length === 1 && !!exactSelection;
  const totalGoalsSelection = selections.find((selection): selection is Extract<BetBuilderSelection, { type: 'total_goals' }> => selection.type === 'total_goals');
  const totalCardsSelection = selections.find((selection): selection is Extract<BetBuilderSelection, { type: 'total_cards' }> => selection.type === 'total_cards');
  const builderMultiplier = calculateBuilderMultiplier(selections, effectivePayoutRules.builderMaxMultiplier, effectivePayoutRules);
  const stakeOk = stake > 0 && stake <= maxStake && selections.length >= BET_BUILDER_MIN_SELECTIONS && builderMultiplier != null;
  const canAddMarket = (type: BetBuilderSelection['type']) => selections.some(selection => selection.type === type) || selections.length < BET_BUILDER_MAX_SELECTIONS;
  const previewMultiplier = exactOnly
    ? effectivePayoutRules.exactMultiplier + (effectivePayoutRules.finalMultiplierBonus ?? 0)
    : builderMultiplier;
  const potentialReturn = previewMultiplier == null ? null : Math.round(stake * previewMultiplier);

  const choose = (selection: BetBuilderSelection) => {
    setSelections(previous => {
      const same = previous.some(current => sameSelection(current, selection));
      const withoutMarket = previous.filter(current => current.type !== selection.type);
      if (same) return withoutMarket;
      // Trocar uma opção do mesmo mercado não aumenta a quantidade de
      // condições; a substituição continua permitida mesmo no limite.
      if (previous.length >= BET_BUILDER_MAX_SELECTIONS && withoutMarket.length === previous.length) return previous;
      return [...withoutMarket, selection];
    });
  };

  const updateExactScore = (side: 'home' | 'away', value: number) => {
    if (side === 'home') setHomeGoals(value);
    else setAwayGoals(value);
    setSelections(previous => previous.map(selection => selection.type === 'exact_score'
      ? { ...selection, homeGoals: side === 'home' ? value : selection.homeGoals, awayGoals: side === 'away' ? value : selection.awayGoals }
      : selection));
  };

  const toggleExactScore = () => {
    if (exactSelection) {
      setSelections(previous => previous.filter(selection => selection.type !== 'exact_score'));
    } else if (selections.length < BET_BUILDER_MAX_SELECTIONS) {
      setSelections(previous => [...previous, { type: 'exact_score', homeGoals, awayGoals }]);
    }
  };

  const updateTotalGoals = (value: string) => {
    if (!value) {
      setSelections(previous => previous.filter(selection => selection.type !== 'total_goals'));
      return;
    }
    const [operator, rawLine] = value.split(':');
    const line = Number(rawLine);
    if ((operator !== 'over' && operator !== 'under') || !BET_TOTAL_GOALS_LINES.includes(line as typeof BET_TOTAL_GOALS_LINES[number])) return;
    choose({ type: 'total_goals', operator, line: line as typeof BET_TOTAL_GOALS_LINES[number] });
  };

  const updateTotalCards = (value: string) => {
    if (!value) {
      setSelections(previous => previous.filter(selection => selection.type !== 'total_cards'));
      return;
    }
    const [operator, rawLine] = value.split(':');
    const line = Number(rawLine);
    if ((operator !== 'over' && operator !== 'under') || !BET_TOTAL_CARDS_LINES.includes(line as typeof BET_TOTAL_CARDS_LINES[number])) return;
    choose({ type: 'total_cards', operator, line: line as typeof BET_TOTAL_CARDS_LINES[number] });
  };

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      title="Bilhete de aposta"
      icon={<Target />}
      subtitle={<><b>{selections.length} de {BET_BUILDER_MAX_SELECTIONS}</b> palpites</>}
      bodyClassName="ui-stack"
      footer={(
        <ModalActions>
          {existing && onCancelBet && (
            <Button intent="danger" onClick={onCancelBet}>
              <Trash2 size={16} aria-hidden="true" />Remover aposta
            </Button>
          )}
          <Button intent="ghost" onClick={onClose}>Cancelar</Button>
          <Button intent="primary" disabled={!stakeOk} onClick={() => {
            if (!stakeOk) return;
            onConfirm({
              market: 'builder',
              homeGoals: exactSelection?.homeGoals ?? 0,
              awayGoals: exactSelection?.awayGoals ?? 0,
              stake,
              selections,
            });
          }}>
            {existing ? 'Salvar aposta' : 'Apostar'}
          </Button>
        </ModalActions>
      )}
    >
      <div role="group" className="flex shrink-0 items-center justify-center gap-3 text-center" aria-label="Partida da aposta">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <Crest crestId={homeCrestId} name={homeName} size={44} />
          <div title={homeName} className="line-clamp-2 break-words text-sm font-black leading-tight text-[var(--ui-text)]">{homeName}</div>
        </div>
        <span aria-hidden="true" className="font-display text-lg font-black text-[var(--ui-text-faint)]">×</span>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <Crest crestId={awayCrestId} name={awayName} size={44} />
          <div title={awayName} className="line-clamp-2 break-words text-sm font-black leading-tight text-[var(--ui-text)]">{awayName}</div>
        </div>
      </div>

      <section className="shrink-0" aria-labelledby="bet-markets-title">
        <h3 id="bet-markets-title" className="ui-section-label mb-3">Palpites</h3>
        <MarketRow title="Placar exato" active={!!exactSelection}>
          <div className="flex items-center justify-center gap-2 sm:justify-between">
            <Stepper label={homeName} value={homeGoals} set={value => updateExactScore('home', value)} max={BET_MAX_GOALS} />
            <span aria-hidden="true" className="mt-6 font-display text-sm font-black text-[var(--ui-text-faint)]">×</span>
            <Stepper label={awayName} value={awayGoals} set={value => updateExactScore('away', value)} max={BET_MAX_GOALS} />
          </div>
          <div className="mt-2.5">
            <Choice label={exactSelection ? 'Incluído no bilhete' : 'Incluir no bilhete'} active={!!exactSelection} disabled={!exactSelection && selections.length >= BET_BUILDER_MAX_SELECTIONS} onClick={toggleExactScore} />
          </div>
        </MarketRow>

        <MarketRow title="Resultado" active={selections.some(selection => selection.type === 'outcome')}>
          <div className="grid grid-cols-3 gap-1.5">
            <Choice label="Casa" active={selections.some(selection => sameSelection(selection, { type: 'outcome', value: 'home' }))} disabled={!canAddMarket('outcome')} onClick={() => choose({ type: 'outcome', value: 'home' })} />
            <Choice label="Empate" active={selections.some(selection => sameSelection(selection, { type: 'outcome', value: 'draw' }))} disabled={!canAddMarket('outcome')} onClick={() => choose({ type: 'outcome', value: 'draw' })} />
            <Choice label="Fora" active={selections.some(selection => sameSelection(selection, { type: 'outcome', value: 'away' }))} disabled={!canAddMarket('outcome')} onClick={() => choose({ type: 'outcome', value: 'away' })} />
          </div>
        </MarketRow>

        <MarketRow title="Ambas marcam" active={selections.some(selection => selection.type === 'both_score')}>
          <div className="grid grid-cols-2 gap-1.5">
            <Choice label="Sim" active={selections.some(selection => sameSelection(selection, { type: 'both_score', value: true }))} disabled={!canAddMarket('both_score')} onClick={() => choose({ type: 'both_score', value: true })} />
            <Choice label="Não" active={selections.some(selection => sameSelection(selection, { type: 'both_score', value: false }))} disabled={!canAddMarket('both_score')} onClick={() => choose({ type: 'both_score', value: false })} />
          </div>
        </MarketRow>

        <MarketRow title="Total de gols" active={!!totalGoalsSelection}>
          <select
            aria-label="Total de gols"
            value={totalGoalsSelection ? `${totalGoalsSelection.operator}:${totalGoalsSelection.line}` : ''}
            onChange={event => updateTotalGoals(event.target.value)}
            disabled={!canAddMarket('total_goals')}
            className="ui-input min-h-11 w-full cursor-pointer text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            style={{ fontFamily: 'var(--font-game), sans-serif' }}
          >
            <option value="">Escolha uma linha</option>
            <optgroup label="Mais de">
              {BET_TOTAL_GOALS_LINES.map(line => <option key={`over-${line}`} value={`over:${line}`}>Mais de {formatGoalLine(line)} gols</option>)}
            </optgroup>
            <optgroup label="Menos de">
              {BET_TOTAL_GOALS_LINES.map(line => <option key={`under-${line}`} value={`under:${line}`}>Menos de {formatGoalLine(line)} gols</option>)}
            </optgroup>
          </select>
        </MarketRow>

        <MarketRow title="Total de cartões" active={!!totalCardsSelection}>
          <select
            aria-label="Total de cartões"
            value={totalCardsSelection ? `${totalCardsSelection.operator}:${totalCardsSelection.line}` : ''}
            onChange={event => updateTotalCards(event.target.value)}
            disabled={!canAddMarket('total_cards')}
            className="ui-input min-h-11 w-full cursor-pointer text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            style={{ fontFamily: 'var(--font-game), sans-serif' }}
          >
            <option value="">Escolha uma linha</option>
            <optgroup label="Mais de">
              {BET_TOTAL_CARDS_LINES.map(line => <option key={`over-${line}`} value={`over:${line}`}>Mais de {formatGoalLine(line)} cartões</option>)}
            </optgroup>
            <optgroup label="Menos de">
              {BET_TOTAL_CARDS_LINES.map(line => <option key={`under-${line}`} value={`under:${line}`}>Menos de {formatGoalLine(line)} cartões</option>)}
            </optgroup>
          </select>
        </MarketRow>
        {selections.length >= BET_BUILDER_MAX_SELECTIONS && (
          <p className="mt-2 text-xs text-[var(--ui-text-faint)]" role="status">Limite de palpites atingido. Remova um para escolher outro.</p>
        )}
      </section>

      <section className="shrink-0" aria-labelledby="bet-stake-title">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h3 id="bet-stake-title" className="ui-section-label">Valor</h3>
          <span className="text-xs tabular-nums text-[var(--ui-text-muted)]">
            {existing ? 'Saldo + aposta atual' : 'Saldo'} <b className="text-[var(--ui-text)]">{availablePoints}</b> · Limite <b className="text-[var(--ui-text)]">{remainingCap}</b>
          </span>
        </div>
        <div className="relative">
          <input
            id="bet-stake"
            type="number"
            min={1}
            max={maxStake}
            value={stake}
            disabled={maxStake < 1}
            onChange={event => setStake(Math.max(0, Math.min(maxStake, Math.floor(Number(event.target.value) || 0))))}
            className={cn('ui-input min-h-12 pr-14 text-lg font-display font-black tabular-nums', stake < 1 && maxStake > 0 && 'border-[var(--ui-danger)]')}
            aria-label="Valor da aposta em pontos"
            aria-describedby="bet-stake-help"
          />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm font-bold text-[var(--ui-text-faint)]">pts</span>
        </div>
        <p id="bet-stake-help" className="mt-1.5 text-xs leading-relaxed text-[var(--ui-text-muted)]">
          {maxStake > 0
            ? `Máximo ${maxStake} pontos${existing ? `, incluindo os ${existing.stake} já apostados` : ''}.`
            : points < 1 && !existing
              ? 'Você está sem pontos para apostar.'
              : points < 1
                ? 'Não há saldo para aumentar esta aposta.'
                : 'O limite de apostas desta rodada foi atingido.'}
        </p>
      </section>

      {selections.length > 0 && builderMultiplier == null && (
        <div className="flex shrink-0 items-start gap-2 rounded-lg border border-[var(--ui-danger)]/30 bg-[var(--ui-danger)]/10 p-2.5 text-sm font-semibold text-[var(--ui-danger)]" role="alert">
          <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Esses palpites não podem acontecer juntos. Remova um para ajustar o bilhete.</span>
        </div>
      )}

      <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-[var(--ui-success)]/30 bg-[var(--ui-success)]/10 px-4 py-3" aria-label="Retorno potencial da aposta" aria-live="polite">
        {builderMultiplier != null ? (
          <>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--ui-text-muted)]">Retorno se acertar</div>
              <div className="flex items-baseline gap-1.5 text-[var(--ui-success)]">
                <span className="font-display text-2xl font-black leading-none tabular-nums">{potentialReturn?.toLocaleString('pt-BR') ?? '—'}</span>
                <span className="text-xs font-bold">pts</span>
              </div>
            </div>
            <div className="shrink-0 font-display text-lg font-black tabular-nums text-[var(--ui-text)]">{previewMultiplier?.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×</div>
          </>
        ) : (
          <span className="text-sm font-semibold text-[var(--ui-text-muted)]">Escolha ao menos um palpite</span>
        )}
      </div>
    </GameModal>
  );
}
