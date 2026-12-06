import type { Player } from '../gameData';

// ════════════════════════════════════════════════════════════════════════════
// CARTAS ÚNICAS — pool geral de raridade "Única", com uma carta de cada posição.
// Estas 12, junto das 19 de banner2UniqueCards.ts, formam o pool geral de Únicas (UNIQUE_CARDS): saem nos pacotes e envelopes do Álbum e no Banner 2. As demais Únicas são exclusivas e vêm de: evento principal, mini-eventos, temporada ou banner sazonal (Banner 3).
// (ver UNIQUE_STYLE em PlayerCard). NÃO entram no draft nem nos bots (pool separado).
// Posição/nação/clube normalmente acompanham a carta-base para a química funcionar
// normalmente; versões de épocas diferentes podem ter clube próprio.
// ════════════════════════════════════════════════════════════════════════════
export const UNIQUE_CARD_LIST: Player[] = [
  { id: 'kaka_unico', basePlayerId: 'kaka', shortName: 'Kaká', fullName: 'Ricardo Izecson dos Santos Leite', position: 'CAM', secondaryPositions: ['CM', 'ST'], nation: 'Brasil', club: 'Milan', season: 'Única', rarity: 'unique', overall: 99,
    pace: 92, shooting: 93, passing: 94, dribbling: 95, defending: 60, physical: 82, vision: 96, composure: 95, traits: [] },
  { id: 'henry_unico', basePlayerId: 'henry', shortName: 'Henry', fullName: 'Thierry Daniel Henry', position: 'ST', secondaryPositions: ['LW'], nation: 'França', club: 'Arsenal', season: 'Única', rarity: 'unique', overall: 99,
    pace: 98, shooting: 98, passing: 86, dribbling: 96, defending: 52, physical: 90, vision: 90, composure: 97, traits: [] },
  { id: 'neymar_unico', basePlayerId: 'neymar', shortName: 'Neymar', fullName: 'Neymar da Silva Santos Júnior', position: 'LW', secondaryPositions: ['ST', 'CAM'], nation: 'Brasil', club: 'PSG', season: 'Única', rarity: 'unique', overall: 99,
    pace: 96, shooting: 93, passing: 89, dribbling: 99, defending: 40, physical: 68, vision: 94, composure: 95, traits: [] },
  { id: 'buffon_unico', basePlayerId: 'buffon', shortName: 'Buffon', fullName: 'Gianluigi Buffon', position: 'GK', nation: 'Itália', club: 'Juventus', season: 'Única', rarity: 'unique', overall: 99,
    pace: 60, shooting: 45, passing: 75, dribbling: 68, defending: 96, physical: 88, vision: 86, composure: 96, traits: [] },
  { id: 'beckenbauer_unico', basePlayerId: 'beckenbauer', shortName: 'Beckenbauer', fullName: 'Franz Anton Beckenbauer', position: 'CB', secondaryPositions: ['CDM', 'CM'], nation: 'Alemanha', club: 'Bayern Munich', season: 'Única', rarity: 'unique', overall: 99,
    pace: 84, shooting: 74, passing: 91, dribbling: 85, defending: 96, physical: 88, vision: 94, composure: 97, traits: [] },
  { id: 'maldini_unico', basePlayerId: 'maldini', shortName: 'Maldini', fullName: 'Paolo Cesare Maldini', position: 'LB', secondaryPositions: ['CB', 'LWB'], nation: 'Itália', club: 'Milan', season: 'Única', rarity: 'unique', overall: 99,
    pace: 84, shooting: 52, passing: 82, dribbling: 80, defending: 97, physical: 88, vision: 84, composure: 96, traits: [] },
  { id: 'messi_unico', basePlayerId: 'messi', shortName: 'Messi', fullName: 'Lionel Andrés Messi', position: 'RW', secondaryPositions: ['CAM', 'ST'], nation: 'Argentina', club: 'Barcelona', season: 'Única', rarity: 'unique', overall: 99,
    pace: 91, shooting: 95, passing: 94, dribbling: 99, defending: 38, physical: 68, vision: 96, composure: 98, traits: [] },
  { id: 'cafu_unico', basePlayerId: 'cafu', shortName: 'Cafu', fullName: 'Marcos Evangelista de Morais', position: 'RB', secondaryPositions: ['RWB', 'RM'], nation: 'Brasil', club: 'Milan', season: 'Única', rarity: 'unique', overall: 99,
    pace: 92, shooting: 66, passing: 82, dribbling: 85, defending: 90, physical: 87, vision: 82, composure: 88, traits: [] },
  { id: 'modric_unico', basePlayerId: 'modric', shortName: 'Modric', fullName: 'Luka Modrić', position: 'CM', secondaryPositions: ['CAM', 'CDM'], nation: 'Croácia', club: 'Real Madrid', season: 'Única', rarity: 'unique', overall: 99,
    pace: 90, shooting: 88, passing: 99, dribbling: 98, defending: 75, physical: 80, vision: 99, composure: 99, traits: [] },
  { id: 'garrincha_unico', basePlayerId: 'garrincha', shortName: 'Garrincha', fullName: 'Manuel Francisco dos Santos', position: 'RM', secondaryPositions: ['RW'], nation: 'Brasil', club: 'Botafogo', season: 'Única', rarity: 'unique', overall: 99,
    pace: 99, shooting: 94, passing: 92, dribbling: 99, defending: 38, physical: 78, vision: 96, composure: 98, traits: ['Dribblador Nato', 'Velocista'] },
  { id: 'ronaldinho_unico', basePlayerId: 'ronaldinho', shortName: 'Ronaldinho', fullName: 'Ronaldo de Assis Moreira', position: 'LM', secondaryPositions: ['LW', 'CAM'], nation: 'Brasil', club: 'Barcelona', season: 'Única', rarity: 'unique', overall: 99,
    pace: 94, shooting: 93, passing: 98, dribbling: 99, defending: 35, physical: 76, vision: 99, composure: 97, traits: ['Dribblador Nato', 'Visão de Jogo'] },
  { id: 'casemiro_unico', basePlayerId: 'casemiro', shortName: 'Casemiro', fullName: 'Carlos Henrique Casimiro', position: 'CDM', secondaryPositions: ['CM'], nation: 'Brasil', club: 'Real Madrid', season: 'Única', rarity: 'unique', overall: 99,
    pace: 82, shooting: 78, passing: 88, dribbling: 76, defending: 99, physical: 99, vision: 86, composure: 98, traits: ['Muralha', 'Força Bruta'] },
];

/**
 * Cartas Únicas de evento. Ficam fora do pool geral do Pacote Único: cada uma
 * entra só no pool de quem a conquistou no evento (shared/game/events.ts).
 */
export const EVENT_UNIQUE_CARD_LIST: Player[] = [
  { id: 'emerson_sheik_unico', shortName: 'Emerson Sheik', fullName: 'Márcio Passos de Albuquerque', position: 'ST', secondaryPositions: ['LW', 'RW'], nation: 'Brasil', club: 'Corinthians', season: 'Única', rarity: 'unique', overall: 99,
    pace: 92, shooting: 95, passing: 84, dribbling: 93, defending: 40, physical: 84, vision: 86, composure: 97, traits: ['Finalizador', 'Especialista em Decisões', 'Frio na Final'] },
  { id: 'gustavo_gomez_unico', basePlayerId: 'brasileirao_79010306', shortName: 'Gustavo Gómez', fullName: 'Gustavo Raúl Gómez Portillo', position: 'CB', nation: 'Paraguai', club: 'Palmeiras', season: 'Única', rarity: 'unique', overall: 99,
    pace: 78, shooting: 62, passing: 76, dribbling: 70, defending: 99, physical: 98, vision: 74, composure: 96, traits: ['Líder da Defesa', 'Muralha', 'Cabeceador'] },
  { id: 'luis_fabiano_unico', shortName: 'Luís Fabiano', fullName: 'Luís Fabiano Clemente', position: 'ST', nation: 'Brasil', club: 'São Paulo', season: 'Única', rarity: 'unique', overall: 99,
    pace: 86, shooting: 99, passing: 80, dribbling: 88, defending: 42, physical: 95, vision: 82, composure: 96, traits: ['Finalizador', 'Cabeceador', 'Força Bruta'] },
  { id: 'ganso_unico', basePlayerId: 'ganso', shortName: 'Ganso', fullName: 'Paulo Henrique Chagas de Lima', position: 'CAM', secondaryPositions: ['CM'], nation: 'Brasil', club: 'Santos', season: 'Única', rarity: 'unique', overall: 99,
    pace: 72, shooting: 86, passing: 99, dribbling: 94, defending: 45, physical: 70, vision: 99, composure: 96, traits: ['Maestro do Passe', 'Visão de Jogo', 'Armador'] },
  // Evento O Príncipe: o Neymar do Barça (MSN).
  { id: 'neymar_barca_unico', basePlayerId: 'neymar', shortName: 'Neymar', fullName: 'Neymar da Silva Santos Júnior', position: 'LW', secondaryPositions: ['ST', 'CAM'], nation: 'Brasil', club: 'Barcelona', season: 'Única', rarity: 'unique', overall: 99,
    pace: 97, shooting: 92, passing: 88, dribbling: 99, defending: 38, physical: 66, vision: 92, composure: 96, traits: [] },
  // Evento A Aranha Negra: a Única de Lev Yashin, liberada apenas pela recompensa do evento.
  { id: 'yashin_unico', basePlayerId: 'yashin', shortName: 'Yashin', fullName: 'Lev Ivanovich Yashin', position: 'GK', nation: 'União Soviética', club: 'Dynamo Moscow', season: 'Única', rarity: 'unique', overall: 99,
    pace: 72, shooting: 42, passing: 78, dribbling: 70, defending: 99, physical: 95, vision: 96, composure: 99, traits: [] },
  // Temporada 0: prêmio exclusivo do 1º lugar do ranking de pontos (shared/game/seasons.ts).
  // Eventos Ídolos do Brasileirão: uma Única por evento, cada uma do clube em que o jogador virou ídolo.
  { id: 'rai_unico', shortName: 'Raí', fullName: 'Raí Souza Vieira de Oliveira', position: 'CAM', secondaryPositions: ['CM', 'ST'], nation: 'Brasil', club: 'São Paulo', season: 'Única', rarity: 'unique', overall: 99,
    pace: 84, shooting: 94, passing: 95, dribbling: 92, defending: 52, physical: 91, vision: 97, composure: 98, traits: [] },
  { id: 'romario_unico', basePlayerId: 'romario', shortName: 'Romário', fullName: 'Romário de Souza Faria', position: 'ST', nation: 'Brasil', club: 'Flamengo', season: 'Única', rarity: 'unique', overall: 99,
    pace: 95, shooting: 99, passing: 84, dribbling: 97, defending: 30, physical: 72, vision: 90, composure: 99, traits: [] },
  { id: 'cassio_unico', basePlayerId: 'brasileirao_8833553', shortName: 'Cássio', fullName: 'Cássio Roberto Ramos', position: 'GK', nation: 'Brasil', club: 'Corinthians', season: 'Única', rarity: 'unique', overall: 99,
    pace: 58, shooting: 40, passing: 74, dribbling: 62, defending: 98, physical: 97, vision: 84, composure: 98, traits: [] },
  { id: 'djalminha_unico', shortName: 'Djalminha', fullName: 'Djalma Feitosa Dias', position: 'CAM', secondaryPositions: ['ST', 'LW'], nation: 'Brasil', club: 'Palmeiras', season: 'Única', rarity: 'unique', overall: 99,
    pace: 86, shooting: 92, passing: 96, dribbling: 99, defending: 40, physical: 68, vision: 98, composure: 95, traits: [] },
  { id: 'roberto_dinamite_unico', shortName: 'Roberto Dinamite', fullName: 'Carlos Roberto de Oliveira', position: 'ST', nation: 'Brasil', club: 'Vasco', season: 'Única', rarity: 'unique', overall: 99,
    pace: 88, shooting: 99, passing: 82, dribbling: 90, defending: 38, physical: 89, vision: 86, composure: 98, traits: [] },
  { id: 'lampard_unico', basePlayerId: 'lampard', shortName: 'Lampard', fullName: 'Frank James Lampard', position: 'CM', secondaryPositions: ['CAM', 'CDM'], nation: 'Inglaterra', club: 'Chelsea', season: 'Única', rarity: 'unique', overall: 99,
    pace: 82, shooting: 97, passing: 95, dribbling: 88, defending: 84, physical: 93, vision: 95, composure: 99, traits: ['Chegada pelo Meio', 'Chute de Longe', 'Box-to-Box'] },
  // Temporada 1 (Valhalla): exclusiva do campeão do ranking (shared/game/seasons.ts).
  { id: 'haaland_valhalla_unico', basePlayerId: 'haaland', shortName: 'Haaland', fullName: 'Erling Braut Haaland', position: 'ST', nation: 'Noruega', club: 'Manchester City', season: 'Única', rarity: 'unique', overall: 99,
    pace: 95, shooting: 99, passing: 80, dribbling: 87, defending: 52, physical: 98, vision: 80, composure: 97, traits: ['Finalizador', 'Pivô Implacável', 'Força Bruta'] },
  // Mini-evento Noites de Neon (shared/game/events.ts): o Messi do Inter Miami.
  { id: 'messi_miami_unico', basePlayerId: 'messi_miami', shortName: 'Messi', fullName: 'Lionel Andrés Messi', position: 'RW', secondaryPositions: ['CAM', 'ST'], nation: 'Argentina', club: 'Inter Miami', season: 'Única', rarity: 'unique', overall: 99,
    pace: 82, shooting: 94, passing: 98, dribbling: 96, defending: 40, physical: 66, vision: 99, composure: 99, traits: ['Maestro do Passe', 'Visão de Jogo', 'Dribblador Nato'] },
  // Mini-evento O Grande Dinamarquês (shared/game/events.ts): o goleiro do Manchester United de 1998/99.
  { id: 'schmeichel_valhalla_unico', basePlayerId: 'peter_schmeichel', shortName: 'Schmeichel', fullName: 'Peter Boleslaw Schmeichel', position: 'GK', nation: 'Dinamarca', club: 'Manchester United', season: 'Única', rarity: 'unique', overall: 99,
    pace: 66, shooting: 44, passing: 72, dribbling: 62, defending: 99, physical: 98, vision: 90, composure: 97, traits: [] },
  // Mini-evento O Herói da Final (shared/game/events.ts): Sosa, melhor da partida na final da Libertadores 2026.
  { id: 'sosa_libertadores_unico', basePlayerId: 'brasileirao_2000017278', shortName: 'Sosa', fullName: 'Ramón Sosa', position: 'LW', secondaryPositions: ['RW'], nation: 'Paraguai', club: 'Palmeiras', season: 'Única', rarity: 'unique', overall: 99,
    pace: 97, shooting: 95, passing: 92, dribbling: 99, defending: 58, physical: 84, vision: 92, composure: 98, traits: ['Dribblador Nato', 'Frio na Final', 'Finalizador'] },
  // Panteão do Olimpo: Única de progresso (24 selos), liberada só pela recompensa do evento. Prometeu, o fogo roubado dos deuses (a Mão de Deus).
  { id: 'maradona_olimpo_unico', basePlayerId: 'maradona', shortName: 'Maradona', fullName: 'Diego Armando Maradona', position: 'CAM', secondaryPositions: ['ST'], nation: 'Argentina', club: 'Napoli', season: 'Única', rarity: 'unique', overall: 99,
    pace: 91, shooting: 94, passing: 97, dribbling: 99, defending: 44, physical: 80, vision: 99, composure: 99, traits: ['Dribblador Nato', 'Maestro do Passe', 'Frio na Final'] },
];
