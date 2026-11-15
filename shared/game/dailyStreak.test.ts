import { describe, expect, it } from 'vitest';
import {
  EMPTY_DAILY_STREAK, addDays, daysBetween, saoPauloDate, streakAfterClaim, streakDayIndex, streakMultiplier, streakReward, streakWeek,
  type DailyStreakState,
} from './dailyStreak';

const state = (current: number, lastClaimDate: string | null, freezes = 0, best = current): DailyStreakState => ({ current, best, lastClaimDate, freezes });

describe('data de São Paulo', () => {
  it('vira o dia à meia-noite de Brasília, não à do UTC', () => {
    expect(saoPauloDate(Date.parse('2026-11-14T02:59:59Z'))).toBe('2026-11-13');
    expect(saoPauloDate(Date.parse('2026-11-14T03:00:00Z'))).toBe('2026-11-14');
  });
  it('soma e compara datas pelo calendário', () => {
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02');
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2);
  });
});

describe('semana, dia e multiplicador', () => {
  it('semana 1 a 4 sobe 1, 2, 2 e 3 e fica no platô depois', () => {
    expect([1, 7, 8, 14, 15, 21, 22, 28, 29, 90].map(streakMultiplier)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
    expect(streakWeek(29)).toBe(5);
  });
  it('o dia da semana usa as mesmas casas de hoje', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(streakDayIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
    expect(streakReward(7)).toEqual({ dayIndex: 6, itemKey: 'pack:legendary', quantity: 1 });
    expect(streakReward(10)).toEqual({ dayIndex: 2, itemKey: 'pack:silver', quantity: 2 });
    expect(streakReward(35)).toEqual({ dayIndex: 6, itemKey: 'pack:legendary', quantity: 3 });
  });
});

describe('streakAfterClaim', () => {
  it('a primeira vez começa no dia 1', () => {
    const result = streakAfterClaim(EMPTY_DAILY_STREAK, '2026-11-14')!;
    expect(result.state).toEqual({ current: 1, best: 1, lastClaimDate: '2026-11-14', freezes: 0 });
    expect(result.reward).toMatchObject({ itemKey: 'pack:bronze', quantity: 1 });
  });
  it('não paga de novo no mesmo dia', () => {
    expect(streakAfterClaim(state(3, '2026-11-14'), '2026-11-14')).toBeNull();
    expect(streakAfterClaim(state(3, '2026-11-14'), '2026-11-13')).toBeNull();
  });
  it('dia seguinte soma 1 e vira o mês sem perder a sequência', () => {
    expect(streakAfterClaim(state(4, '2026-11-30'), '2026-12-01')!.state.current).toBe(5);
  });
  it('a cada 7 dias seguidos ganha 1 folga, guardando até 2', () => {
    expect(streakAfterClaim(state(6, '2026-11-13'), '2026-11-14')!.state.freezes).toBe(1);
    expect(streakAfterClaim(state(13, '2026-11-13', 2), '2026-11-14')!.state.freezes).toBe(2);
  });
  it('cada dia perdido gasta 1 folga e mantém a sequência', () => {
    const result = streakAfterClaim(state(10, '2026-11-10', 2), '2026-11-13')!;
    expect(result).toMatchObject({ missedDays: 2, freezesUsed: 2, fell: false });
    expect(result.state).toMatchObject({ current: 11, freezes: 0 });
  });
  it('sem folga suficiente cai uma semana e guarda as folgas', () => {
    const result = streakAfterClaim(state(10, '2026-11-10', 1, 10), '2026-11-13')!;
    expect(result.fell).toBe(true);
    expect(result.state).toMatchObject({ current: 1, best: 10, freezes: 1 });
    // semana 3 (dia 15 a 21) cai para o dia 8, o começo da semana 2
    expect(streakAfterClaim(state(17, '2026-11-01'), '2026-11-14')!.state.current).toBe(8);
    // no platô (dia 40, semana 6) cai para a semana 5 e ainda paga 3 por dia
    const plateau = streakAfterClaim(state(40, '2026-11-01'), '2026-11-14')!;
    expect(plateau.state.current).toBe(29);
    expect(plateau.reward.quantity).toBe(3);
  });
  it('o recorde nunca zera', () => {
    const fell = streakAfterClaim(state(30, '2026-10-01', 0, 30), '2026-11-14')!;
    expect(fell.state.best).toBe(30);
  });
});
