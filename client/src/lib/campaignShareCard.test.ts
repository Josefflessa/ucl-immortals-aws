import { describe, expect, it } from 'vitest';
import { campaignShareFilename } from './campaignShareCard';

describe('campaignShareFilename', () => {
  it('gera nomes limpos sem acentos e destaca campeão', () => {
    expect(campaignShareFilename('São Paulo FC!', true)).toBe('ucl-immortals-campeao-sao-paulo-fc.png');
    expect(campaignShareFilename('Atlético Real', false)).toBe('ucl-immortals-atletico-real.png');
    expect(campaignShareFilename('   ', false)).toBe('ucl-immortals-clube.png');
  });
});
