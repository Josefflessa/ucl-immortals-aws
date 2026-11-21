import type { Player } from '../gameData';

/**
 * Famosos das edições FIFA 10 e FIFA 11 (fifaindex.com) que não tinham nenhuma carta no jogo. Atributos e clube da edição,
 * rosto da mesma edição no CDN do futwiz, conferido a olho com a camisa do clube. Frey (Fiorentina) ficou de fora porque a
 * foto da edição mostra outra camisa. Vision e composure ausentes nessas edições usam passe e drible.
 */
export const FIFAINDEX_EARLY_2010S_ADDITIONS: Player[] = [
  { id: 'anelka_chelsea_2009_10', shortName: 'Anelka', fullName: 'Nicolas Anelka', eaId: 5809, position: 'ST', nation: 'França', club: 'Chelsea', season: '2009/10', rarity: 'gold', overall: 85,
    pace: 88, shooting: 87, passing: 38, dribbling: 85, defending: 55, physical: 70, composure: 88, vision: 38, traits: [], photoUrl: '/players/fifaindex-famous/5809_fifa10.webp' },
  { id: 'samuel_inter_milan_2009_10', shortName: 'Samuel', fullName: 'Walter Samuel', eaId: 23461, position: 'CB', nation: 'Argentina', club: 'Inter Milan', season: '2009/10', rarity: 'gold', overall: 85,
    pace: 70, shooting: 63, passing: 50, dribbling: 71, defending: 86, physical: 87, composure: 85, vision: 50, traits: [], photoUrl: '/players/fifaindex-famous/23461_fifa10.webp' },
  { id: 'kolo_toure_manchester_city_2009_10', shortName: 'Kolo Touré', fullName: 'Kolo Touré', eaId: 119152, position: 'CB', nation: 'Costa do Marfim', club: 'Manchester City', season: '2009/10', rarity: 'gold', overall: 85,
    pace: 78, shooting: 73, passing: 46, dribbling: 73, defending: 86, physical: 89, composure: 78, vision: 46, traits: [], photoUrl: '/players/fifaindex-famous/119152_fifa10.webp' },
  { id: 'arshavin_arsenal_2010_11', shortName: 'Arshavin', fullName: 'Andrey Arshavin', eaId: 147777, position: 'LW', nation: 'Rússia', club: 'Arsenal', season: '2010/11', rarity: 'gold', overall: 86,
    pace: 86, shooting: 75, passing: 83, dribbling: 85, defending: 32, physical: 63, composure: 85, vision: 85, traits: [], photoUrl: '/players/fifaindex-famous/147777_fifa11.webp' },
  { id: 'given_manchester_city_2010_11', shortName: 'Given', fullName: 'Shay Given', eaId: 2651, position: 'GK', nation: 'Irlanda', club: 'Manchester City', season: '2010/11', rarity: 'gold', overall: 84,
    pace: 47, shooting: 18, passing: 43, dribbling: 42, defending: 88, physical: 79, composure: 42, vision: 62, traits: [], photoUrl: '/players/fifaindex-famous/2651_fifa11.webp' },
  { id: 'ballack_bayer_leverkusen_2010_11', shortName: 'Ballack', fullName: 'Michael Ballack', eaId: 3647, position: 'CM', nation: 'Alemanha', club: 'Bayer Leverkusen', season: '2010/11', rarity: 'gold', overall: 84,
    pace: 71, shooting: 85, passing: 87, dribbling: 77, defending: 79, physical: 84, composure: 77, vision: 88, traits: [], photoUrl: '/players/fifaindex-famous/3647_fifa11.webp' },
];
