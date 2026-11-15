import type { AlbumItemKey } from './album';
import { WEEKLY_PACK_REWARDS } from './dailyRewards';

/** Pacotes por dia da sequência: semanas 1, 2, 3 e 4 em diante. Sem reset: a semana 4 é o platô. */
export const DAILY_STREAK_WEEK_MULTIPLIERS = [1, 2, 2, 3] as const;
export const DAILY_STREAK_MAX_FREEZES = 2;
const DAY_MS = 86_400_000;

export interface DailyStreakState {
  current: number;
  best: number;
  /** Data de São Paulo (AAAA-MM-DD) do último resgate, ou null se a conta nunca resgatou. */
  lastClaimDate: string | null;
  freezes: number;
}

export const EMPTY_DAILY_STREAK: DailyStreakState = { current: 0, best: 0, lastClaimDate: null, freezes: 0 };

const SAO_PAULO_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** O dia do jogo termina à meia-noite de São Paulo (sem horário de verão desde 2019). */
export function saoPauloDate(now: number): string {
  const parts = Object.fromEntries(SAO_PAULO_DATE.formatToParts(new Date(now)).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const dateToDay = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

export function daysBetween(from: string, to: string): number {
  return Math.round(dateToDay(to) - dateToDay(from));
}

export function addDays(date: string, days: number): string {
  return new Date((dateToDay(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Semana da sequência (1 para os dias 1 a 7), sem teto. */
export function streakWeek(streak: number): number {
  return Math.max(1, Math.ceil(streak / 7));
}

/** Posição na semana (0 a 6) do dia da sequência, igual ao `dayIndex` de `WEEKLY_PACK_REWARDS`. */
export function streakDayIndex(streak: number): number {
  return (Math.max(1, streak) - 1) % 7;
}

export function streakMultiplier(streak: number): number {
  return DAILY_STREAK_WEEK_MULTIPLIERS[Math.min(DAILY_STREAK_WEEK_MULTIPLIERS.length, streakWeek(streak)) - 1];
}

export interface DailyStreakReward { dayIndex: number; itemKey: AlbumItemKey; quantity: number }

export function streakReward(streak: number): DailyStreakReward {
  const dayIndex = streakDayIndex(streak);
  return { dayIndex, itemKey: WEEKLY_PACK_REWARDS[dayIndex].itemKey, quantity: streakMultiplier(streak) };
}

export interface StreakClaimResult {
  state: DailyStreakState;
  reward: DailyStreakReward;
  /** Dias sem resgate entre o último e hoje. */
  missedDays: number;
  freezesUsed: number;
  /** Sem folga para cobrir os dias perdidos: a sequência caiu uma semana. */
  fell: boolean;
}

/** O que acontece se a conta resgatar em `today`. Devolve null quando hoje já foi resgatado (ou a data é anterior ao último resgate). */
export function streakAfterClaim(state: DailyStreakState, today: string): StreakClaimResult | null {
  let next = 1;
  let missedDays = 0;
  let freezes = state.freezes;
  let freezesUsed = 0;
  let fell = false;
  if (state.lastClaimDate !== null) {
    const gap = daysBetween(state.lastClaimDate, today);
    if (gap <= 0) return null;
    missedDays = gap - 1;
    if (missedDays === 0) next = state.current + 1;
    else if (freezes >= missedDays) {
      freezes -= missedDays;
      freezesUsed = missedDays;
      next = state.current + 1;
    } else {
      // Sem folga suficiente: volta ao dia 1 da semana anterior (ou da primeira). As folgas ficam guardadas.
      fell = true;
      next = (Math.max(streakWeek(state.current) - 1, 1) - 1) * 7 + 1;
    }
  }
  if (next % 7 === 0) freezes = Math.min(DAILY_STREAK_MAX_FREEZES, freezes + 1);
  return {
    state: { current: next, best: Math.max(state.best, next), lastClaimDate: today, freezes },
    reward: streakReward(next),
    missedDays,
    freezesUsed,
    fell,
  };
}
