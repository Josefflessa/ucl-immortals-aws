import { describe, expect, it } from 'vitest';
import { generateBotTeam } from './engine/bots';
import type { MatchEvent, Team } from './engine/teamModel';
import { injuryKindOf, INJURY_KINDS, INJURY_VARIANTS, type InjuryVariant } from './injuries';
import { injurySeed, narrateInjury } from './injuryNarration';
import { injuryPlay } from './matchNarrative';
import { seededRandom, withRandomSource } from './random';

function teams(): [Team, Team] {
  return withRandomSource(seededRandom(11), () => [generateBotTeam('Casa FC', 0.8), generateBotTeam('Fora FC', 0.8)]) as [Team, Team];
}

function injuryEvent(home: Team, extra: Partial<MatchEvent> = {}): MatchEvent {
  return { minute: 41, type: 'injury', teamId: home.id, playerId: home.players[5].id, description: '🩹 Lesão!', ...extra };
}

describe('lesão — a narração', () => {
  const [home, away] = teams();

  it('todo tipo e variação tem as três falas, com os nomes certos e sem buracos', () => {
    for (const kind of INJURY_KINDS) {
      for (const variant of INJURY_VARIANTS[kind] as readonly InjuryVariant[]) {
        const event = injuryEvent(home, { injuryKind: kind, injuryVariant: variant });
        const n = narrateInjury({ event, eventIndex: 3, homeTeam: home, awayTeam: away, opponentId: away.players[6].id });
        const tag = `${kind}/${variant}`;
        expect(n.kind, tag).toBe(kind);
        expect(n.variant, tag).toBe(variant);
        for (const line of [n.buildUp, n.attempt]) {
          expect(line.length, tag).toBeGreaterThan(20);
          expect(line, tag).not.toMatch(/undefined|null|\$\{|NaN/);
        }
        expect(n.attempt, tag).toContain(home.players[5].shortName);
        expect(n.reveal).toBe(event.description);
      }
    }
  });

  it('o goleiro lesionado tem a jogada própria, sem rival', () => {
    const keeper = home.players.find(p => p.position === 'GK')!;
    const event = injuryEvent(home, { playerId: keeper.id, injuryKind: 'contact', injuryVariant: 'slide' });
    const n = narrateInjury({ event, eventIndex: 1, homeTeam: home, awayTeam: away });
    expect(n.kind).toBe('muscle');
    expect(n.buildUp + n.attempt).toContain(keeper.shortName);
  });

  it('é determinístico, e o replay antigo lê o tipo da frase do feed', () => {
    const event = injuryEvent(home, { injuryKind: 'aerial', injuryVariant: 'heads' });
    const a = narrateInjury({ event, eventIndex: 7, homeTeam: home, awayTeam: away });
    const b = narrateInjury({ event, eventIndex: 7, homeTeam: home, awayTeam: away });
    expect(a).toEqual(b);
    expect(injurySeed(event, 7)).toBe(injurySeed(event, 7));
    expect(injuryKindOf({ description: '🩹 Choque de cabeças! Fulano fica atordoado!' })).toBe('aerial');
    expect(injuryKindOf({ description: '🩹 Fulano se machuca sozinho numa arrancada!' })).toBe('muscle');
    expect(injuryKindOf({ description: '🩹 Entrada dura deixa Fulano caído!' })).toBe('contact');
  });

  it('o motor marca cada frase com o tipo e a variação da própria frase', () => {
    const seen = new Set<string>();
    withRandomSource(seededRandom(5), () => {
      for (let i = 0; i < 200; i++) {
        const play = injuryPlay('Fulano');
        expect((INJURY_VARIANTS[play.kind] as readonly string[])).toContain(play.variant);
        expect(play.text).toContain('Fulano');
        seen.add(`${play.kind}/${play.variant}`);
      }
    });
    // Every variant of every kind is told by at least one line.
    expect(seen.size).toBe(INJURY_KINDS.reduce((n, k) => n + INJURY_VARIANTS[k].length, 0));
  });
});
