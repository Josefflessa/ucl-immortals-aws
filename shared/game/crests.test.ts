import { describe, expect, it } from 'vitest';
import { CREST_CATALOG, countryIdForClub, sameCountry } from './crests';

describe('país do clube (vínculo de química)', () => {
  it('resolve o país pelo grupo do catálogo', () => {
    expect(countryIdForClub('Barcelona')).toBe('espanha');
    expect(countryIdForClub('Manchester City')).toBe('inglaterra');
    expect(sameCountry('Barcelona', 'Girona FC')).toBe(true);
    expect(sameCountry('Barcelona', 'Manchester City')).toBe(false);
  });

  it('resolve o país de todo clube do grupo "Outros" (sem país, o vínculo some em silêncio)', () => {
    const outros = CREST_CATALOG.find(group => group.league.startsWith('Outros'))!;
    const missing = outros.crests.filter(crest => !countryIdForClub(crest.name)).map(crest => crest.id);
    expect(missing).toEqual([]);
  });

  it('clube fora do catálogo não tem país', () => {
    expect(countryIdForClub('Clube Inexistente')).toBeNull();
    expect(sameCountry('Clube Inexistente', 'Clube Inexistente')).toBe(false);
  });
});
