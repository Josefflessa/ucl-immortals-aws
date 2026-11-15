import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getCrest } from '../crests';
import { rarityForBaseOverall } from '../rarity';
import { EXPANSION_1000_ADDITIONS } from './catalogExpansion1000';
import { PLAYERS } from './index';

const publicFile = (url: string) => resolve(__dirname, '../../../client/public', url.replace(/^\//, ''));
const ATTRIBUTES = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'composure', 'vision'] as const;

const IDS = new Set(EXPANSION_1000_ADDITIONS.map(card => card.id));
// PLAYERS acrescenta o clubId canônico, que as cartas cruas não têm.
const CARDS = PLAYERS.filter(card => IDS.has(card.id));

describe('expansão do catálogo de 2026-11-14', () => {
  it('entra no pool geral e tem mais de mil cartas', () => {
    expect(EXPANSION_1000_ADDITIONS.length).toBeGreaterThan(1000);
    expect(CARDS).toHaveLength(EXPANSION_1000_ADDITIONS.length);
  });

  it('cada carta tem retrato local, escudo do clube e EA ID', () => {
    const problems: string[] = [];
    for (const card of CARDS) {
      if (!card.photoUrl || !existsSync(publicFile(card.photoUrl))) problems.push(`${card.id}: sem retrato`);
      if (!card.eaId) problems.push(`${card.id}: sem EA ID`);
      const crest = getCrest(card.clubId);
      if (!crest || !existsSync(publicFile(crest.url))) problems.push(`${card.id}: sem escudo de ${card.club}`);
    }
    expect(problems).toEqual([]);
  });

  it('não repete a mesma pessoa no mesmo clube e mantém raridade e atributos coerentes', () => {
    const seen = new Set<string>();
    const problems: string[] = [];
    for (const card of CARDS) {
      const key = `${card.eaId}@${card.clubId}`;
      if (seen.has(key)) problems.push(`${card.id}: repetida (${key})`);
      seen.add(key);
      if (card.rarity !== rarityForBaseOverall(card.overall)) problems.push(`${card.id}: raridade ≠ nota`);
      for (const attribute of ATTRIBUTES) if (!(card[attribute] >= 0 && card[attribute] <= 99)) problems.push(`${card.id}: ${attribute} fora da faixa`);
    }
    expect(problems).toEqual([]);
  });

  it('as lendas em preto e branco têm nota mínima 88', () => {
    const legends = CARDS.filter(card => card.rarity === 'legendary' || card.rarity === 'immortal');
    expect(legends.length).toBeGreaterThanOrEqual(30);
    expect(legends.every(card => card.overall >= 88)).toBe(true);
  });
});
