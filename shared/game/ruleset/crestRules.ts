// Escudos que o time pode usar numa competição personalizada: todos, os que seguem os países e clubes do pool, ou uma lista escolhida.
// O escudo é só visual, então nada aqui mexe em força, mas as regras valem na tela de escolha, no solo e na sala.
import { PLAYABLE_CRESTS, countryIdForClub, crestIdForClub } from '../crests';
import { ALL_CREST_IDS, type RuleSet } from './types';

const foldId = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Os países do catálogo de escudos usam o mesmo nome dos países das cartas, menos um.
const COUNTRY_ALIAS: Record<string, string> = { 'estados-unidos': 'eua' };

/** Os escudos de clubes que combinam com o pool: dos clubes escolhidos e dos países escolhidos (valem juntos). Sem filtro, todos. */
export function poolCrestIds(rules: Pick<RuleSet, 'pool'>): string[] {
  const countries = new Set(rules.pool.nations.map(nation => { const id = foldId(nation); return COUNTRY_ALIAS[id] ?? id; }));
  const clubs = new Set(rules.pool.clubs.map(club => crestIdForClub(club)).filter((id): id is string => !!id));
  return PLAYABLE_CRESTS
    .filter(crest => (clubs.size === 0 || clubs.has(crest.id)) && (countries.size === 0 || countries.has(countryIdForClub(crest.name) ?? '')))
    .map(crest => crest.id);
}

/** Os escudos que o time pode escolher, ou null quando são todos (jogo oficial, "Todos" ou um filtro que não restringe nada). */
export function crestChoicesFor(rules: Pick<RuleSet, 'build' | 'pool'> | null | undefined): string[] | null {
  if (!rules) return null;
  if (rules.build.crestMode === 'chosen') return rules.build.crests;
  if (rules.build.crestMode === 'pool') {
    const ids = poolCrestIds(rules);
    // Sem nenhum escudo combinando, o filtro não vale (o editor avisa) para ninguém ficar sem opção.
    return ids.length > 0 && ids.length < ALL_CREST_IDS.length ? ids : null;
  }
  return null;
}

/** Sem escudo (null) sempre vale: o time usa as iniciais. */
export function crestAllowed(rules: Pick<RuleSet, 'build' | 'pool'> | null | undefined, crestId: string | null | undefined): boolean {
  if (!crestId) return true;
  const choices = crestChoicesFor(rules);
  return !choices || choices.includes(crestId);
}
