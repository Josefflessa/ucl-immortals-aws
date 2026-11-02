import type { Player } from '../gameData';

/**
 * Ícones do FUT que ainda não estavam no jogo (futwiz, carta "Icon" do FC 27; FC 26 quando o FC 27 não tem).
 * Nota e atributos da carta Ícone, com a regra das lendas: piso lendário (88) e imortal (94) a partir de
 * Ícone 91. Goleiro no padrão do catálogo (defesa = geral + 4, físico = impulsão). Foto: só o rosto
 * recortado em sépia (faces/<eaId>), nunca a arte de corpo inteiro. Clube: passagem com mais jogos no
 * Wikidata (P54/P1350), temporada no meio dela; John Barnes sem dado no Wikidata (Liverpool, 1987-97).
 */
export const FUTWIZ_ICON_ADDITIONS: Player[] = [
  { id: 'bobby_moore', shortName: 'Moore', fullName: 'Bobby Moore', eaId: 190044, position: 'CB', nation: 'Inglaterra', club: 'West Ham', season: '1966/67', rarity: 'legendary', overall: 90,
    pace: 74, shooting: 62, passing: 81, dribbling: 76, defending: 92, physical: 74, composure: 93, vision: 79, traits: [], photoUrl: '/players/euro-legends/futwiz_bobby_moore.webp' },
  { id: 'petit', shortName: 'Petit', fullName: 'Emmanuel Petit', eaId: 1620, position: 'CDM', nation: 'França', club: 'Monaco', season: '1992/93', rarity: 'legendary', overall: 88,
    pace: 77, shooting: 77, passing: 79, dribbling: 77, defending: 85, physical: 77, composure: 85, vision: 75, traits: [], photoUrl: '/players/euro-legends/futwiz_petit.webp' },
  { id: 'lineker', shortName: 'Lineker', fullName: 'Gary Lineker', eaId: 214267, position: 'ST', nation: 'Inglaterra', club: 'Leicester City', season: '1980/81', rarity: 'legendary', overall: 89,
    pace: 86, shooting: 89, passing: 71, dribbling: 84, defending: 40, physical: 86, composure: 85, vision: 70, traits: [], photoUrl: '/players/euro-legends/futwiz_lineker.webp' },
  { id: 'zambrotta', shortName: 'Zambrotta', fullName: 'Gianluca Zambrotta', eaId: 250890, position: 'RB', nation: 'Itália', club: 'Juventus', season: '2002/03', rarity: 'legendary', overall: 88,
    pace: 88, shooting: 69, passing: 81, dribbling: 82, defending: 84, physical: 88, composure: 83, vision: 77, traits: [], photoUrl: '/players/euro-legends/futwiz_zambrotta.webp' },
  { id: 'ian_rush', shortName: 'Rush', fullName: 'Ian Rush', eaId: 247703, position: 'ST', nation: 'País de Gales', club: 'Liverpool', season: '1988/89', rarity: 'legendary', overall: 88,
    pace: 85, shooting: 90, passing: 69, dribbling: 85, defending: 43, physical: 85, composure: 89, vision: 75, traits: [], photoUrl: '/players/euro-legends/futwiz_ian_rush.webp' },
  { id: 'john_barnes', shortName: 'Barnes', fullName: 'John Barnes', eaId: 247515, position: 'LW', nation: 'Inglaterra', club: 'Liverpool', season: '1992/93', rarity: 'legendary', overall: 88,
    pace: 89, shooting: 85, passing: 83, dribbling: 90, defending: 44, physical: 89, composure: 88, vision: 84, traits: [], photoUrl: '/players/euro-legends/futwiz_john_barnes.webp' },
  { id: 'desailly', shortName: 'Desailly', fullName: 'Marcel Desailly', eaId: 1116, position: 'CB', secondaryPositions: ['CDM'], nation: 'França', club: 'Nantes', season: '1989/90', rarity: 'legendary', overall: 89,
    pace: 82, shooting: 51, passing: 65, dribbling: 67, defending: 89, physical: 82, composure: 90, vision: 71, traits: [], photoUrl: '/players/euro-legends/futwiz_desailly.webp' },
  { id: 'essien', shortName: 'Essien', fullName: 'Michael Essien', eaId: 45674, position: 'CDM', secondaryPositions: ['CM'], nation: 'Gana', club: 'Chelsea', season: '2009/10', rarity: 'legendary', overall: 88,
    pace: 82, shooting: 73, passing: 77, dribbling: 79, defending: 86, physical: 82, composure: 83, vision: 72, traits: [], photoUrl: '/players/euro-legends/futwiz_essien.webp' },
  { id: 'peter_schmeichel', shortName: 'Schmeichel', fullName: 'Peter Schmeichel', eaId: 238428, position: 'GK', nation: 'Dinamarca', club: 'Manchester United', season: '1995/96', rarity: 'legendary', overall: 89,
    pace: 46, shooting: 38, passing: 40, dribbling: 39, defending: 93, physical: 73, composure: 71, vision: 71, traits: [], photoUrl: '/players/euro-legends/futwiz_peter_schmeichel.webp' },
  { id: 'suker', shortName: 'Šuker', fullName: 'Davor Šuker', eaId: 214649, position: 'ST', nation: 'Croácia', club: 'Sevilla', season: '1993/94', rarity: 'legendary', overall: 88,
    pace: 84, shooting: 90, passing: 79, dribbling: 89, defending: 43, physical: 83, composure: 91, vision: 80, traits: [], photoUrl: '/players/euro-legends/futwiz_suker.webp' },
  { id: 'luis_hernandez', shortName: 'Hernández', fullName: 'Luis Hernández', eaId: 156353, position: 'ST', nation: 'México', club: 'Necaxa', season: '1996/97', rarity: 'legendary', overall: 88,
    pace: 91, shooting: 87, passing: 71, dribbling: 88, defending: 45, physical: 89, composure: 85, vision: 70, traits: [], photoUrl: '/players/euro-legends/futwiz_luis_hernandez.webp' },
  { id: 'patrick_kluivert', shortName: 'Kluivert', fullName: 'Patrick Kluivert', eaId: 238424, position: 'ST', nation: 'Holanda', club: 'Barcelona', season: '2001/02', rarity: 'legendary', overall: 88,
    pace: 85, shooting: 87, passing: 76, dribbling: 82, defending: 40, physical: 84, composure: 81, vision: 81, traits: [], photoUrl: '/players/euro-legends/futwiz_patrick_kluivert.webp' },
];
