// Amuletos aplicados vivem na conta (Inventário), não na partida: o estado do jogo não os guarda.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { initialState } from './game/state';

const source = (path: string) => readFileSync(resolve(__dirname, '..', path), 'utf8');

describe('amuletos aplicados na conta', () => {
  it('a partida não guarda amuletos', () => {
    expect('amulets' in initialState).toBe(false);
    expect(source('contexts/game/reducer.ts')).not.toContain('SET_AMULETS');
    expect(source('contexts/game/provider.tsx')).not.toContain('amulets');
  });

  it('o histórico não leva amuletos no corpo e as titularidades vão sem dobrar (o servidor aplica o amuleto gasto)', () => {
    const report = source('pages/ReportPage.tsx');
    expect(report).not.toContain('amulets: state');
    expect(report).not.toContain('armedAmulets');
    expect(report).toContain('startsBase: true');
  });

  it('o contexto da conta aplica pelo PUT /api/account/amulets', () => {
    expect(source('contexts/AccountContext.tsx')).toContain("'/api/account/amulets', { method: 'PUT'");
  });
});
