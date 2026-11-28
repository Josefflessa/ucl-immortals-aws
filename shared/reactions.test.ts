import { describe, expect, it } from 'vitest';
import { DEFAULT_REACTION_SET, isEarnedReactionId, isReactionId, ownedReactionIds, isReactionSet, normalizeReactionSet, REACTIONS, REACTION_BURST, REACTION_REFILL_MS, takeReactionToken, type ReactionBucket } from './reactions';

describe('reações', () => {
  it('aceita só ids da lista e todos têm rótulo', () => {
    REACTIONS.forEach(reaction => {
      expect(isReactionId(reaction.id)).toBe(true);
      expect(reaction.label.length).toBeGreaterThan(0);
    });
    expect(REACTIONS).toHaveLength(14);
    expect(DEFAULT_REACTION_SET).toHaveLength(8);
    expect(isReactionId('xingamento')).toBe(false);
    expect(isReactionId(undefined)).toBe(false);
  });

  it('limita a rajada e repõe uma ficha a cada 2 segundos', () => {
    const bucket: ReactionBucket = { tokens: REACTION_BURST, at: 0 };
    expect([1, 2, 3].map(() => takeReactionToken(bucket, 0))).toEqual([true, true, true]);
    expect(takeReactionToken(bucket, 100)).toBe(false);
    expect(takeReactionToken(bucket, REACTION_REFILL_MS)).toBe(true);
    expect(takeReactionToken(bucket, REACTION_REFILL_MS + 10)).toBe(false);
    expect(takeReactionToken(bucket, REACTION_REFILL_MS * 100)).toBe(true);
    expect(bucket.tokens).toBeLessThanOrEqual(REACTION_BURST);
  });

  it('normaliza o conjunto salvo e só aceita 8 distintos para gravar', () => {
    expect(normalizeReactionSet(undefined)).toEqual([...DEFAULT_REACTION_SET]);
    expect(normalizeReactionSet(['gg', 'gg', 'xx', 'rindo'])).toEqual(['gg', 'rindo', 'comemorando', 'chorando', 'provocando', 'assustado', 'bravo', 'palmas']);
    const reversed = [...DEFAULT_REACTION_SET].reverse();
    expect(isReactionSet(reversed)).toBe(true);
    expect(isReactionSet(reversed.slice(1))).toBe(false);
    expect(isReactionSet([...reversed.slice(1), reversed[1]])).toBe(false);
    expect(isReactionSet('rindo')).toBe(false);
  });

  it('as reações ganhas só entram no conjunto de quem as tem', () => {
    expect(isEarnedReactionId('skal')).toBe(true);
    expect(isEarnedReactionId('rindo')).toBe(false);
    expect(ownedReactionIds()).toEqual([...DEFAULT_REACTION_SET]);
    expect(ownedReactionIds(['skal', 'xx', 'rindo'])).toEqual([...DEFAULT_REACTION_SET, 'skal']);
    const withSkal = [...DEFAULT_REACTION_SET.slice(0, 7), 'skal'] as const;
    expect(isReactionSet(withSkal)).toBe(false);
    expect(isReactionSet(withSkal, ownedReactionIds(['skal']))).toBe(true);
    expect(normalizeReactionSet(withSkal)).toEqual([...DEFAULT_REACTION_SET]);
    expect(normalizeReactionSet(withSkal, ownedReactionIds(['skal']))).toEqual([...withSkal]);
  });
});
