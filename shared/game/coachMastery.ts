// UCL Immortals — Filosofia de Jogo.
//
// Cada técnico pertence a uma ESCOLA (Posse, Pressão, Ferrolho…). A Escola é a árvore que ele
// abre dentro da competição, comprada com os créditos da própria competição:
//  - 3 PILARES temáticos, cada um com 3 PRINCÍPIOS em sequência (80 → 100 → 120 créditos).
//    Um Princípio é a versão melhorada de UMA característica especial que as cartas já têm.
//  - 3 CONEXÕES (200), combos entre as características de dois pilares; cada uma exige o
//    1º Princípio dos dois pilares que liga.
//  - 1 DOUTRINA (320), o ápice da Escola; exige duas Conexões.
// Por cima de tudo, cada técnico tem a própria ASSINATURA, ligada pelo Técnico Prime.
//
// Escala por construção:
//  - técnico novo → escolhe a Escola (campo `school` em COACHES) e escreve a Assinatura;
//  - característica nova → ganha um Princípio em PRINCIPLES e entra no pilar de uma Escola.
// Nenhum nó dá característica: tudo amplifica ou combina o que as cartas já têm.
//
// Equilíbrio sem tetos: cada efeito cresce por TAXA (a cada N gols, a cada 2 titulares…), e os que
// valem para o XI inteiro usam taxas mais lentas. Os efeitos no motor vivem em engine/mastery.ts.
import { COACHES, DECIMO_HOMEM_CHEM_BONUS } from './gameData';
import { COMPETITION_FORMAT_PRESETS, type CompetitionFormat } from './competition';

// ── Características especiais que a Filosofia conhece (chave = campo da carta) ──
export const CHARACTERISTIC_LABELS = {
  goleador: 'Goleador', fominha: 'Fominha', garcom: 'Garçom', padrinho: 'Padrinho', arrogante: 'Arrogante',
  midiatico: 'Midiático', coringa: 'Coringa', fazTudo: 'Faz-Tudo', improvisador: 'Improvisador',
  desenfreado: 'Desenfreado', poliglota: 'Poliglota', forasteiro: 'Forasteiro', idolo: 'Ídolo', noe: 'Noé',
  capitaoNato: 'Capitão Nato', decimoHomem: '12º Homem', colecionador: 'Colecionador', humilde: 'Humilde',
  agregador: 'Agregador', todosPorUm: 'Todos por um', martir: 'Mártir', prodigio: 'Prodígio',
  resiliente: 'Resiliente', fragil: 'Frágil', pipoqueiro: 'Pipoqueiro', lapidador: 'Lapidador', mentor: 'Mentor',
  mercenario: 'Conquistador', apostador: 'Apostador', estribado: 'Estribado', pechincheiro: 'Pechincheiro',
  magnata: 'Magnata',
} as const;
export type CharacteristicKey = keyof typeof CHARACTERISTIC_LABELS;

// ── Valores. O motor lê estas constantes e os textos abaixo também, para nunca divergirem. ──
// Princípio: melhora o número da característica entre ~25% e ~50%.
export const MASTERY = {
  goleadorGoalsPerBoost: 2,          // Goleador: 3 → 2 gols por marco
  fominhaBoostPerGoal: 2,            // Fominha: +1 → +2 por gol
  garcomExtraEvery: 4,               // Garçom: +1 extra a cada 4 assistências
  padrinhoGodchildExtra: 1,          // Padrinho: afilhado +3 → +4
  padrinhoSelfExtraEvery: 2,         // Padrinho: +1 extra a cada 2 gols do afilhado
  arroganteBoostPerGoal: 3,          // Arrogante: +2 → +3 por gol
  coringaExtra: 1,                   // Coringa: +1/+2 → +2/+3
  fazTudoStartsToLearn: 1,           // Faz-Tudo: 2 → 1 titularidade
  improvisadorSecondaryExtra: 2,     // Improvisador: +8 → +10 de química
  improvisadorOopExtra: 3,           // Improvisador: +12 → +15 de química
  desenfreadoChemPerBoost: 2,        // Desenfreado: a cada 3 → 2 de química acima de 100
  poliglotaExtraEvery: 3,            // Poliglota: +1 extra a cada 3 nacionalidades
  forasteiroChemRelief: 1,           // Forasteiro: −4 → −3 de química por parceiro
  idoloExtra: 1,                     // Ídolo: +3 → +4
  noeExtra: 1,                       // Noé: +2 → +3 por titular sem característica
  capitaoNatoMultiplier: 4,          // Capitão Nato: ×3 → ×4
  decimoHomemChemExtra: 2,           // 12º Homem: +4 → +6 de química
  colecionadorExtraEvery: 2,         // Colecionador: +1 extra a cada 2 reservas
  humildeExtraEvery: 3,              // Humilde: +1 extra ao XI a cada 3 titulares Bronze/Prata
  agregadorReserveTypesPerBoost: 2,  // Agregador: +1 a cada 2 características que só existem nas reservas
  todosPorUmTen: 15,                 // Todos por um: com 10 titulares, +15
  martirReliefEvery: 3,              // Mártir: recupera 1 a cada 3 pontos transferidos
  prodigioExtraEvery: 4,             // Prodígio: +1 extra a cada 4 titularidades
  resilienteExtra: 1,                // Resiliente: +2 → +3 por derrota
  fragilExtra: 1,                    // Frágil: +3 → +4 por recuperação
  pipoqueiroKoRelief: 1,             // Pipoqueiro: −2 → −1 por jogo no mata-mata
  lapidadoExtraEvery: 2,             // Lapidador: +1 extra a cada 2 pontos lapidados
  mercenarioExtra: 1,                // Conquistador: +2 → +3 por missão
  apostadorExtra: 1,                 // Apostador: +2 → +3 por aposta
  estribadoCreditsPerBoost: 75,      // Estribado: a cada 100 → 75 créditos
  pechincheiroDiscount: 0.2,         // Pechincheiro: 15% → 20%
  midiaticoCreditsPerGoal: 30,       // Midiático: 20 → 30 créditos por gol
  magnataRelief: 3,                  // Magnata: −7 → −4
  // Conexões
  terceiroHomemBoost: 1,             // Posse · Terceiro Homem: +1 aos dois por passe para titular deslocado
  rotacaoMisplacedPerType: 3,        // Posse · Rotação: +1 característica ao Agregador a cada 3 titulares deslocados
  redePassesChemPerAssist: 3,        // Posse · Rede de Passes: cada assistência vale +3 de química para o Desenfreado
  tabelaBoost: 1,                    // Pressão · Tabela: +1 aos dois por gol combinado
  fomeColetivaBoost: 1,              // Pressão · Fome Coletiva: +1 por gol de finalizador
  reacaoImediataBoost: 1,            // Pressão · Reação Imediata: +1 por gol sofrido
  muroMartirPointsPerDef: 3,         // Ferrolho · Muro: +1 DEF à linha a cada 3 pontos do Mártir
  muroResilientesPerDef: 2,          // Ferrolho · Muro: +1 DEF à linha a cada 2 Resilientes titulares
  familiaPlainPerBoost: 3,           // Ferrolho · Família: +1 ao XI a cada 3 titulares sem característica
  catimbaDefPerForasteiro: 1,        // Ferrolho · Catimba: +1 DEF à linha por Forasteiro titular
  catimbaPhyPerSacrifice: 1,         // Ferrolho · Catimba: +1 FÍS à linha por Mártir ou Frágil titular
  vitrineAssistExtra: 1,             // Galáctica · Vitrine: a assistência ao Arrogante/Midiático vale 2 no marco do Garçom
  patrocinioPerEvent: 1,             // Galáctica · Patrocínio: +1 ao Conquistador por aposta e ao Apostador por missão
  patrocinioCreditsPerEvent: 25,     // Galáctica · Patrocínio: missão/aposta vale +25 créditos para o Estribado
  camisa10Boost: 3,                  // Galáctica · Camisa 10: +3 aos craques Lendários e Imortais
  vozVestiarioBoost: 1,              // Gestão · Voz do Vestiário: +1 por Capitão Nato ou Mentor titular
  elencoFundoPerReserve: 1,          // Gestão · Elenco Fundo: +1 por reserva com característica
  joiaRaraPerLevel: 1,               // Formação · Joia Rara: +1 por nível de evolução
  segundaChanceBoost: 2,             // Formação · Segunda Chance: +2
  // Doutrinas
  posseTotalPerBoost: 4,             // Posse Total: +1 ao XI a cada 4 titulares da Escola
  asfixiaGoalsPerBoost: 2,           // Asfixia: +1 a cada 2 gols de outros finalizadores
  ferrolhoPerBoost: 2,               // Ferrolho: +1 à linha a cada 2 titulares da Escola
  constelacaoPerStar: 1,             // Constelação: +1 ao XI por titular Lendário ou Imortal
  vestiarioTypesPerChem: 2,          // Vestiário Unido: +1 de química a cada 2 características diferentes
  formacaoGrowersPerPoint: 2,        // Celeiro de Craques: +1 de evolução a cada 2 titulares de crescimento
} as const;

// ── Princípios: um por característica, definido uma única vez ──
export interface Principle { name: string; effects: readonly string[] }
export const PRINCIPLES: Readonly<Record<CharacteristicKey, Principle>> = {
  goleador: { name: 'Faro de Gol', effects: [`Goleador: o marco de +1 em tudo vem a cada ${MASTERY.goleadorGoalsPerBoost} gols, não 3.`] },
  fominha: { name: 'Fome de Bola', effects: [`Fominha: +${MASTERY.fominhaBoostPerGoal} em tudo por gol, não +1. A perda de química não muda.`] },
  garcom: { name: 'Passe Decisivo', effects: [`Garçom: além do +1 a cada 2 assistências, +1 extra a cada ${MASTERY.garcomExtraEvery}.`] },
  padrinho: { name: 'Padrinho Presente', effects: [
    `Padrinho: o afilhado recebe +${3 + MASTERY.padrinhoGodchildExtra} em tudo, não +3.`,
    `Padrinho: +1 extra nele a cada ${MASTERY.padrinhoSelfExtraEvery} gols do afilhado.`,
  ] },
  arrogante: { name: 'Holofote', effects: [`Arrogante: +${MASTERY.arroganteBoostPerGoal} em tudo por gol, não +2.`] },
  midiatico: { name: 'Negócio da Bola', effects: [`Midiático: ${MASTERY.midiaticoCreditsPerGoal} créditos por gol, não 20.`] },
  coringa: { name: 'Curinga Tático', effects: ['Coringa: +2 por titular na secundária e +3 por titular fora de posição, não +1/+2.'] },
  fazTudo: { name: 'Polivalência', effects: [`Faz-Tudo: aprende a posição com ${MASTERY.fazTudoStartsToLearn} titularidade, não 2.`] },
  improvisador: { name: 'Improviso', effects: [`Improvisador: +${8 + MASTERY.improvisadorSecondaryExtra} de química por titular na secundária e +${12 + MASTERY.improvisadorOopExtra} fora de posição.`] },
  desenfreado: { name: 'Sem Freio', effects: [`Desenfreado: +1 em tudo a cada ${MASTERY.desenfreadoChemPerBoost} de química acima de 100, não 3.`] },
  poliglota: { name: 'Mistura de Escolas', effects: [`Poliglota: +1 extra a cada ${MASTERY.poliglotaExtraEvery} nacionalidades diferentes.`] },
  forasteiro: { name: 'Adaptação', effects: [`Forasteiro: −${4 - MASTERY.forasteiroChemRelief} de química por parceiro, não −4.`] },
  idolo: { name: 'Identidade', effects: [`Ídolo: +${3 + MASTERY.idoloExtra} aos colegas do mesmo clube, não +3.`] },
  noe: { name: 'Arca Cheia', effects: [`Noé: +${2 + MASTERY.noeExtra} em tudo nele por titular sem característica, não +2.`] },
  capitaoNato: { name: 'Braçadeira', effects: [`Capitão Nato: o bônus de capitão é multiplicado por ${MASTERY.capitaoNatoMultiplier}, não por 3.`] },
  decimoHomem: { name: 'Banco Forte', effects: [`12º Homem: +${DECIMO_HOMEM_CHEM_BONUS} → +${DECIMO_HOMEM_CHEM_BONUS + MASTERY.decimoHomemChemExtra} de química geral.`] },
  colecionador: { name: 'Coleção', effects: [`Colecionador: +1 extra a cada ${MASTERY.colecionadorExtraEvery} reservas.`] },
  humilde: { name: 'Pés no Chão', effects: [`Humilde: +1 extra ao time a cada ${MASTERY.humildeExtraEvery} titulares Bronze ou Prata.`] },
  agregador: { name: 'Mosaico', effects: [`Agregador: +1 a cada ${MASTERY.agregadorReserveTypesPerBoost} características que só existem nas reservas.`] },
  todosPorUm: { name: 'Um por Todos', effects: [`Todos por um: com 10 titulares com a característica, +${MASTERY.todosPorUmTen}.`] },
  martir: { name: 'Doação', effects: [`Mártir: recupera +1 em tudo a cada ${MASTERY.martirReliefEvery} pontos que transfere.`] },
  prodigio: { name: 'Base de Treino', effects: [`Prodígio: +1 extra a cada ${MASTERY.prodigioExtraEvery} titularidades.`] },
  resiliente: { name: 'Couro Duro', effects: [`Resiliente: +${2 + MASTERY.resilienteExtra} em tudo por derrota, não +2.`] },
  fragil: { name: 'Volta por Cima', effects: [`Frágil: +${3 + MASTERY.fragilExtra} em tudo por recuperação, não +3.`] },
  pipoqueiro: { name: 'Sangue Frio', effects: [`Pipoqueiro: −${2 - MASTERY.pipoqueiroKoRelief} por jogo no mata-mata, não −2.`] },
  lapidador: { name: 'Lapidação', effects: [`Lapidador: cartas lapidadas ganham +1 extra a cada ${MASTERY.lapidadoExtraEvery} pontos lapidados.`] },
  mentor: { name: 'Escola de Talentos', effects: ['Mentor: também conta empates, não só vitórias.'] },
  mercenario: { name: 'Conquistas', effects: [`Conquistador: +${2 + MASTERY.mercenarioExtra} em tudo por missão, não +2.`] },
  apostador: { name: 'Mesa Alta', effects: [`Apostador: +${2 + MASTERY.apostadorExtra} em tudo por aposta vencida, não +2.`] },
  estribado: { name: 'Cofre Cheio', effects: [`Estribado: +1 em tudo a cada ${MASTERY.estribadoCreditsPerBoost} créditos, não 100.`] },
  pechincheiro: { name: 'Pechincha', effects: [`Pechincheiro: ${Math.round(MASTERY.pechincheiroDiscount * 100)}% de desconto, não 15%.`] },
  magnata: { name: 'Herdeiro', effects: [`Magnata: −${7 - MASTERY.magnataRelief} em tudo nele, não −7.`] },
};

// ── Conexões e Doutrinas (cada Escola escolhe as suas) ──
export type ConnectionId =
  | 'terceiro_homem' | 'rotacao' | 'rede_passes'
  | 'tabela' | 'fome_coletiva' | 'reacao_imediata'
  | 'muro' | 'familia' | 'catimba'
  | 'vitrine' | 'patrocinio' | 'camisa_10'
  | 'casa_cheia' | 'voz_vestiario' | 'elenco_fundo'
  | 'escola_base' | 'joia_rara' | 'segunda_chance';
export type DoctrineId = 'posse_total' | 'asfixia' | 'ferrolho' | 'constelacao' | 'vestiario_unido' | 'celeiro';

export interface Combo { name: string; tags: readonly CharacteristicKey[]; effects: readonly string[] }

export const CONNECTIONS: Readonly<Record<ConnectionId, Combo>> = {
  terceiro_homem: { name: 'Terceiro Homem', tags: ['garcom', 'padrinho', 'coringa', 'improvisador', 'fazTudo'], effects: [
    `Assistência de Garçom ou Padrinho para gol de um titular em posição secundária ou fora de posição: +${MASTERY.terceiroHomemBoost} em tudo aos dois até o fim do jogo, a cada gol assim.`,
  ] },
  rotacao: { name: 'Rotação', tags: ['coringa', 'improvisador', 'fazTudo', 'poliglota', 'agregador'], effects: [
    'Poliglota: cada titular em posição secundária ou fora de posição conta como mais uma nacionalidade.',
    `Agregador: conta +1 característica diferente a cada ${MASTERY.rotacaoMisplacedPerType} titulares em posição secundária ou fora de posição.`,
  ] },
  rede_passes: { name: 'Rede de Passes', tags: ['garcom', 'padrinho', 'mentor', 'desenfreado'], effects: [
    `Desenfreado: cada assistência do time na partida conta como +${MASTERY.redePassesChemPerAssist} de química para o bônus dele.`,
  ] },
  tabela: { name: 'Tabela', tags: ['goleador', 'fominha', 'garcom', 'padrinho'], effects: [
    `Gol de Goleador ou Fominha com assistência de Garçom ou Padrinho: +${MASTERY.tabelaBoost} em tudo aos dois até o fim do jogo, a cada gol assim.`,
  ] },
  fome_coletiva: { name: 'Fome Coletiva', tags: ['goleador', 'fominha', 'arrogante', 'resiliente', 'fragil', 'pipoqueiro'], effects: [
    `Cada gol de Goleador, Fominha ou Arrogante dá +${MASTERY.fomeColetivaBoost} em tudo aos Resilientes, Frágeis e Pipoqueiros titulares até o fim do jogo.`,
  ] },
  reacao_imediata: { name: 'Reação Imediata', tags: ['resiliente', 'garcom', 'padrinho', 'prodigio'], effects: [
    `Cada gol sofrido dá +${MASTERY.reacaoImediataBoost} em tudo aos titulares com Garçom, Padrinho ou Prodígio até o fim do jogo.`,
  ] },
  muro: { name: 'Muro', tags: ['martir', 'resiliente', 'humilde', 'noe', 'todosPorUm'], effects: [
    `Goleiro e defensores ganham +1 em Defesa a cada ${MASTERY.muroMartirPointsPerDef} pontos que o Mártir transfere.`,
    `Goleiro e defensores ganham +1 em Defesa a cada ${MASTERY.muroResilientesPerDef} Resilientes titulares.`,
  ] },
  familia: { name: 'Família', tags: ['humilde', 'noe', 'decimoHomem'], effects: [
    `Com Humilde e Noé titulares, o time ganha +1 em tudo a cada ${MASTERY.familiaPlainPerBoost} titulares sem característica. O 12º Homem no banco conta como mais um.`,
  ] },
  catimba: { name: 'Catimba', tags: ['forasteiro', 'martir', 'fragil'], effects: [
    `Goleiro e defensores ganham +${MASTERY.catimbaDefPerForasteiro} em Defesa por Forasteiro titular.`,
    `Goleiro e defensores ganham +${MASTERY.catimbaPhyPerSacrifice} em Físico por Mártir ou Frágil titular.`,
  ] },
  vitrine: { name: 'Vitrine', tags: ['garcom', 'padrinho', 'arrogante', 'midiatico'], effects: [
    'Arrogante: gol dele com assistência de Garçom ou Padrinho conta só metade para a penalidade nos colegas.',
    'Midiático: gol dele com assistência de Garçom ou Padrinho rende o dobro de créditos.',
    `Garçom: assistência para gol de Arrogante ou Midiático vale ${1 + MASTERY.vitrineAssistExtra} no marco dele.`,
  ] },
  patrocinio: { name: 'Patrocínio', tags: ['mercenario', 'apostador', 'estribado'], effects: [
    `Conquistador: +${MASTERY.patrocinioPerEvent} em tudo por aposta vencida na competição.`,
    `Apostador: +${MASTERY.patrocinioPerEvent} em tudo por missão concluída na competição.`,
    `Estribado: cada missão concluída e aposta vencida conta como +${MASTERY.patrocinioCreditsPerEvent} créditos no saldo que ele lê.`,
  ] },
  camisa_10: { name: 'Camisa 10', tags: ['idolo', 'capitaoNato', 'arrogante'], effects: [
    `Titulares Lendários e Imortais com Ídolo, Capitão Nato ou Arrogante ganham +${MASTERY.camisa10Boost} em tudo.`,
  ] },
  casa_cheia: { name: 'Casa Cheia', tags: ['idolo', 'colecionador'], effects: [
    'Colecionador: reservas do mesmo clube de um Ídolo titular contam em dobro.',
  ] },
  voz_vestiario: { name: 'Voz do Vestiário', tags: ['capitaoNato', 'mentor', 'resiliente', 'mercenario', 'apostador'], effects: [
    `Cada Capitão Nato ou Mentor titular dá +${MASTERY.vozVestiarioBoost} em tudo aos Resilientes, Conquistadores e Apostadores titulares.`,
  ] },
  elenco_fundo: { name: 'Elenco Fundo', tags: ['decimoHomem', 'colecionador', 'resiliente', 'mercenario', 'apostador'], effects: [
    `Cada reserva com característica dá +${MASTERY.elencoFundoPerReserve} em tudo aos Resilientes, Conquistadores e Apostadores titulares.`,
  ] },
  escola_base: { name: 'Escola de Base', tags: ['mentor', 'prodigio', 'lapidador', 'fragil'], effects: [
    'Mentor: a vitória com ele titular também conta como titularidade para todos os Prodígios.',
    'Lapidador: também lapida os titulares com Prodígio ou Frágil, não só as reservas.',
  ] },
  joia_rara: { name: 'Joia Rara', tags: ['prodigio', 'lapidador', 'fragil'], effects: [
    `Cartas Bronze e Prata com Prodígio, Lapidador ou Frágil ganham +${MASTERY.joiaRaraPerLevel} em tudo por nível de evolução.`,
  ] },
  segunda_chance: { name: 'Segunda Chance', tags: ['fragil', 'pipoqueiro', 'fazTudo', 'humilde'], effects: [
    `Frágil, Pipoqueiro e Faz-Tudo titulares Bronze ou Prata ganham +${MASTERY.segundaChanceBoost} em tudo.`,
  ] },
};

export const DOCTRINES: Readonly<Record<DoctrineId, Combo>> = {
  posse_total: { name: 'Posse Total', tags: ['garcom', 'padrinho', 'mentor', 'coringa', 'improvisador', 'fazTudo', 'desenfreado', 'poliglota', 'agregador'], effects: [
    `O time ganha +1 em tudo a cada ${MASTERY.posseTotalPerBoost} titulares com característica da filosofia Posse.`,
  ] },
  asfixia: { name: 'Asfixia', tags: ['goleador', 'fominha', 'arrogante', 'garcom', 'padrinho', 'midiatico'], effects: [
    `A cada ${MASTERY.asfixiaGoalsPerBoost} gols de titulares com característica de ataque, os outros titulares com característica de ataque ganham +1 em tudo até o fim do jogo.`,
  ] },
  ferrolho: { name: 'Ferrolho Total', tags: ['martir', 'resiliente', 'fragil', 'humilde', 'noe', 'todosPorUm', 'forasteiro', 'decimoHomem', 'capitaoNato'], effects: [
    `Goleiro e defensores ganham +1 em tudo a cada ${MASTERY.ferrolhoPerBoost} titulares com característica da filosofia Ferrolho.`,
  ] },
  constelacao: { name: 'Constelação', tags: ['idolo', 'capitaoNato', 'arrogante'], effects: [
    `O time ganha +${MASTERY.constelacaoPerStar} em tudo por titular Lendário ou Imortal.`,
  ] },
  vestiario_unido: { name: 'Vestiário Unido', tags: ['agregador', 'colecionador', 'decimoHomem'], effects: [
    `+1 de química geral a cada ${MASTERY.vestiarioTypesPerChem} características diferentes no elenco, entre titulares e reservas.`,
  ] },
  celeiro: { name: 'Celeiro de Craques', tags: ['prodigio', 'lapidador', 'mentor', 'fragil', 'pipoqueiro'], effects: [
    `Em vitória, o titular de menor overall ganha +1 no contador de evolução a cada ${MASTERY.formacaoGrowersPerPoint} titulares com Prodígio, Resiliente, Frágil, Pipoqueiro, Lapidador, Mentor, Conquistador ou Apostador.`,
  ] },
};

// ── Escolas ──
export type SchoolId = 'posse' | 'pressao' | 'ferrolho' | 'galactica' | 'gestao' | 'formacao';
export interface School {
  id: SchoolId;
  name: string;
  /** Uma frase: a ideia de jogo que a Escola premia. */
  motto: string;
  pillars: readonly [Pillar, Pillar, Pillar];
  /** Conexões em ordem: pilares 0–1, 1–2 e 0–2. */
  connections: readonly [ConnectionId, ConnectionId, ConnectionId];
  doctrine: DoctrineId;
}
export interface Pillar { name: string; principles: readonly [CharacteristicKey, CharacteristicKey, CharacteristicKey] }

export const SCHOOLS: Readonly<Record<SchoolId, School>> = {
  posse: {
    id: 'posse', name: 'Posse', motto: 'A bola trabalha: criadores e jogadores versáteis fazem o time girar.',
    pillars: [
      { name: 'Criação', principles: ['garcom', 'padrinho', 'mentor'] },
      { name: 'Ocupação', principles: ['coringa', 'improvisador', 'fazTudo'] },
      { name: 'Circulação', principles: ['desenfreado', 'poliglota', 'agregador'] },
    ],
    connections: ['terceiro_homem', 'rotacao', 'rede_passes'], doctrine: 'posse_total',
  },
  pressao: {
    id: 'pressao', name: 'Pressão', motto: 'Gol puxa gol: finalizadores famintos e um time que não para.',
    pillars: [
      { name: 'Finalização', principles: ['goleador', 'fominha', 'arrogante'] },
      { name: 'Intensidade', principles: ['resiliente', 'fragil', 'pipoqueiro'] },
      { name: 'Transição', principles: ['garcom', 'padrinho', 'prodigio'] },
    ],
    connections: ['fome_coletiva', 'reacao_imediata', 'tabela'], doctrine: 'asfixia',
  },
  ferrolho: {
    id: 'ferrolho', name: 'Ferrolho', motto: 'Ninguém passa: sacrifício, união e malandragem na defesa.',
    pillars: [
      { name: 'Sacrifício', principles: ['martir', 'resiliente', 'fragil'] },
      { name: 'Coesão', principles: ['humilde', 'noe', 'todosPorUm'] },
      { name: 'Malandragem', principles: ['forasteiro', 'decimoHomem', 'capitaoNato'] },
    ],
    connections: ['muro', 'familia', 'catimba'], doctrine: 'ferrolho',
  },
  galactica: {
    id: 'galactica', name: 'Galáctica', motto: 'O craque decide: estrelas, holofote e ambição.',
    pillars: [
      { name: 'Craques', principles: ['idolo', 'capitaoNato', 'arrogante'] },
      { name: 'Holofote', principles: ['midiatico', 'magnata', 'estribado'] },
      { name: 'Ambição', principles: ['mercenario', 'apostador', 'goleador'] },
    ],
    connections: ['vitrine', 'patrocinio', 'camisa_10'], doctrine: 'constelacao',
  },
  gestao: {
    id: 'gestao', name: 'Gestão', motto: 'O elenco inteiro joga: banco forte, vestiário unido e cabeça fria.',
    pillars: [
      { name: 'Banco', principles: ['decimoHomem', 'colecionador', 'agregador'] },
      { name: 'Vestiário', principles: ['idolo', 'capitaoNato', 'mentor'] },
      { name: 'Mentalidade', principles: ['resiliente', 'mercenario', 'apostador'] },
    ],
    connections: ['casa_cheia', 'voz_vestiario', 'elenco_fundo'], doctrine: 'vestiario_unido',
  },
  formacao: {
    id: 'formacao', name: 'Formação', motto: 'A base cresce: cartas modestas viram craques ao longo da campanha.',
    pillars: [
      { name: 'Base', principles: ['prodigio', 'lapidador', 'mentor'] },
      { name: 'Garimpo', principles: ['humilde', 'pechincheiro', 'estribado'] },
      { name: 'Recuperação', principles: ['fragil', 'pipoqueiro', 'fazTudo'] },
    ],
    connections: ['joia_rara', 'segunda_chance', 'escola_base'], doctrine: 'celeiro',
  },
};

/** The school a coach teaches. New coaches only need `school` in COACHES. */
export function schoolOf(coachId: string): School {
  const school = COACHES.find(coach => coach.id === coachId)?.school as SchoolId | undefined;
  return SCHOOLS[school && school in SCHOOLS ? school : 'posse'];
}

// ── Nós da árvore de uma Escola ──
export type PrincipleNodeId = `p_${CharacteristicKey}`;
export type MasteryNodeId = PrincipleNodeId | ConnectionId | DoctrineId;
export type MasteryNodeKind = 'principle' | 'connection' | 'doctrine';

export interface MasteryNode {
  id: MasteryNodeId;
  kind: MasteryNodeKind;
  name: string;
  cost: number;
  /** principle: [pilar]; connection: os dois pilares que liga. */
  pillars: readonly number[];
  /** principle: profundidade no pilar (1–3). */
  tier?: 1 | 2 | 3;
  /** Características envolvidas (rótulos para a interface). */
  tags: readonly CharacteristicKey[];
  effects: readonly string[];
}

// Custos em pontos de filosofia (ganhos jogando; ver philosophyPoints).
export const PRINCIPLE_COSTS = [1, 2, 3] as const;
export const CONNECTION_COST = 3;
export const DOCTRINE_COST = 5;
/** Conexões necessárias para a Doutrina. */
export const DOCTRINE_CONNECTIONS_REQUIRED = 2;

export const principleNodeId = (key: CharacteristicKey): PrincipleNodeId => `p_${key}`;
export function principleKey(id: string): CharacteristicKey | undefined {
  const key = id.startsWith('p_') ? id.slice(2) : '';
  return key in CHARACTERISTIC_LABELS ? key as CharacteristicKey : undefined;
}

const treeCache = new Map<SchoolId, readonly MasteryNode[]>();
/** Every node of a school's tree, in display order (pillars, connections, doctrine). */
export function schoolTree(schoolId: SchoolId): readonly MasteryNode[] {
  const cached = treeCache.get(schoolId);
  if (cached) return cached;
  const school = SCHOOLS[schoolId];
  const nodes: MasteryNode[] = [];
  school.pillars.forEach((pillar, index) => pillar.principles.forEach((key, depth) => {
    const principle = PRINCIPLES[key];
    nodes.push({ id: principleNodeId(key), kind: 'principle', name: principle.name, cost: PRINCIPLE_COSTS[depth], pillars: [index], tier: (depth + 1) as 1 | 2 | 3, tags: [key], effects: principle.effects });
  }));
  const pairs = [[0, 1], [1, 2], [0, 2]] as const;
  school.connections.forEach((id, index) => {
    const combo = CONNECTIONS[id];
    nodes.push({ id, kind: 'connection', name: combo.name, cost: CONNECTION_COST, pillars: pairs[index], tags: combo.tags, effects: combo.effects });
  });
  const doctrine = DOCTRINES[school.doctrine];
  nodes.push({ id: school.doctrine, kind: 'doctrine', name: doctrine.name, cost: DOCTRINE_COST, pillars: [], tags: doctrine.tags, effects: doctrine.effects });
  treeCache.set(schoolId, nodes);
  return nodes;
}

export function schoolNode(schoolId: SchoolId, id: string): MasteryNode | undefined {
  return schoolTree(schoolId).find(node => node.id === id);
}

/** Credits paid for these nodes in this school. */
export function masterySpentCredits(schoolId: SchoolId, nodes: readonly string[]): number {
  return nodes.reduce((sum, id) => sum + (schoolNode(schoolId, id)?.cost ?? 0), 0);
}

// ── Regras de compra ──
export type MasteryError = 'unknown_node' | 'duplicate_node' | 'missing_prerequisite' | 'not_enough_points';

/** What a node needs: every id in `all`, and at least `anyCount` of `any`. */
export function masteryPrerequisites(schoolId: SchoolId, id: string): { all: MasteryNodeId[]; any: MasteryNodeId[]; anyCount: number } {
  const node = schoolNode(schoolId, id);
  const tree = schoolTree(schoolId);
  if (!node) return { all: [], any: [], anyCount: 0 };
  const tierOf = (pillar: number, tier: number) => tree.find(other => other.kind === 'principle' && other.pillars[0] === pillar && other.tier === tier)!.id;
  if (node.kind === 'principle') return { all: node.tier! > 1 ? [tierOf(node.pillars[0], node.tier! - 1)] : [], any: [], anyCount: 0 };
  if (node.kind === 'connection') return { all: node.pillars.map(pillar => tierOf(pillar, 1)), any: [], anyCount: 0 };
  return { all: [], any: tree.filter(other => other.kind === 'connection').map(other => other.id), anyCount: DOCTRINE_CONNECTIONS_REQUIRED };
}

/** Checks a whole tree against the order rules of the school (prices are checked at purchase). */
export function validateMasteryAllocation(schoolId: SchoolId, nodes: readonly unknown[]): { ok: true; nodes: MasteryNodeId[] } | { ok: false; error: MasteryError } {
  const owned = new Set<string>();
  for (const id of nodes) {
    if (typeof id !== 'string' || !schoolNode(schoolId, id)) return { ok: false, error: 'unknown_node' };
    if (owned.has(id)) return { ok: false, error: 'duplicate_node' };
    owned.add(id);
  }
  for (const id of Array.from(owned)) {
    const req = masteryPrerequisites(schoolId, id);
    if (req.all.some(required => !owned.has(required))) return { ok: false, error: 'missing_prerequisite' };
    if (req.anyCount > 0 && req.any.filter(required => owned.has(required)).length < req.anyCount) return { ok: false, error: 'missing_prerequisite' };
  }
  return { ok: true, nodes: schoolTree(schoolId).filter(node => owned.has(node.id)).map(node => node.id) };
}

/** Whether `id` can be added to `owned` in this school with `points` (pontos de filosofia) in hand. */
export function canBuyMasteryNode(schoolId: SchoolId, owned: readonly string[], id: string, points: number): { ok: true } | { ok: false; error: MasteryError } {
  if (owned.includes(id)) return { ok: false, error: 'duplicate_node' };
  const result = validateMasteryAllocation(schoolId, [...owned, id]);
  if (!result.ok) return result;
  return points >= (schoolNode(schoolId, id)?.cost ?? Infinity) ? { ok: true } : { ok: false, error: 'not_enough_points' };
}

export const MASTERY_ERROR_MESSAGES: Record<MasteryError, string> = {
  unknown_node: 'Esse nó não existe na filosofia deste treinador.',
  duplicate_node: 'Esse nó já foi liberado.',
  missing_prerequisite: 'Libere antes os nós que levam a este.',
  not_enough_points: 'Pontos de filosofia insuficientes.',
};

export function isMasteryNodeId(value: unknown): value is MasteryNodeId {
  if (typeof value !== 'string') return false;
  return !!principleKey(value) || value in CONNECTIONS || value in DOCTRINES;
}

// ── Assinaturas dos técnicos (ligadas pelo Técnico Prime, valem o tempo todo) ──
export interface CoachSignature {
  coachId: string;
  name: string;
  tags: readonly CharacteristicKey[];
  effect: string;
}
export const COACH_SIGNATURE_VALUES = {
  guardiolaSecondaryBoost: 3,        // Passe e Drible a cada titular em posição secundária
  guardiolaVersatilePerMisplaced: 1, // Coringa, Improvisador e Faz-Tudo: por titular deslocado
  kloppIntensityPerStriker: 1,       // Ritmo e Físico ao XI por finalizador titular
  kloppGoalsPerBoost: 3,             // finalizadores: +1 a cada 3 gols na competição
  mourinhoBacklinePerSoldier: 2,     // Defesa e Físico à defesa por Resiliente/Mártir/Forasteiro
  mourinhoSoldierBoost: 2,           // Resiliente e Mártir titulares
  ancelottiBenchPush: 3,             // por reserva com característica, ao titular mais fraco do setor
  zidanePerStar: 2,                  // Ouro+: por outra estrela titular (Ídolo conta 2)
  fergusonPerWinner: 1,              // Resiliente/Conquistador/Apostador titular: por um deles no elenco
  luisEnriquePerCreator: 3,          // atacantes: Ritmo e Finalização por criador titular
  luisEnriqueCreatorBoost: 3,        // Garçom e Padrinho titulares
  telePerMidfieldTrait: 1,           // meias: por característica diferente entre os meias titulares
  wengerPerLevel: 1,                 // Bronze e Prata titulares: por nível de evolução
  simeonePerWarrior: 1,              // XI: Defesa e Físico por Mártir/Forasteiro/Frágil titular
} as const;
const S = COACH_SIGNATURE_VALUES;
export const COACH_SIGNATURES: readonly CoachSignature[] = [
  { coachId: 'guardiola', name: 'Jogo de Posição', tags: ['coringa', 'improvisador', 'fazTudo'], effect: `Titulares em posição secundária ganham +${S.guardiolaSecondaryBoost} em Passe e Drible. Coringa, Improvisador e Faz-Tudo titulares ganham +${S.guardiolaVersatilePerMisplaced} em tudo por titular fora da posição de origem.` },
  { coachId: 'klopp', name: 'Heavy Metal', tags: ['goleador', 'fominha', 'arrogante'], effect: `Cada Goleador, Fominha ou Arrogante titular dá +${S.kloppIntensityPerStriker} em Ritmo e Físico ao time inteiro. Eles ainda ganham +1 em tudo a cada ${S.kloppGoalsPerBoost} gols que marcaram na competição.` },
  { coachId: 'mourinho', name: 'Nós Contra Eles', tags: ['resiliente', 'martir', 'forasteiro'], effect: `Goleiro e defensores ganham +${S.mourinhoBacklinePerSoldier} em Defesa e Físico por Resiliente, Mártir ou Forasteiro titular. Resilientes e Mártires titulares ganham +${S.mourinhoSoldierBoost} em tudo.` },
  { coachId: 'ancelotti', name: 'Concorrência Interna', tags: ['decimoHomem', 'colecionador'], effect: `Cada reserva com característica dá +${S.ancelottiBenchPush} em tudo ao titular de menor overall do mesmo setor.` },
  { coachId: 'zidane', name: 'Galácticos', tags: ['idolo', 'capitaoNato', 'arrogante'], effect: `Titulares Ouro, Lendários e Imortais ganham +${S.zidanePerStar} em tudo por estrela titular (Lendária ou Imortal) além deles. O Ídolo conta como duas estrelas.` },
  { coachId: 'ferguson', name: 'Cultura Vencedora', tags: ['resiliente', 'mercenario', 'apostador'], effect: `Resilientes, Conquistadores e Apostadores titulares ganham +${S.fergusonPerWinner} em tudo por carta com uma dessas características no elenco, contando os reservas.` },
  { coachId: 'luis_enrique', name: 'Tridente', tags: ['garcom', 'padrinho'], effect: `Os atacantes ganham +${S.luisEnriquePerCreator} em Ritmo e Finalização por Garçom ou Padrinho titular, e esses criadores ganham +${S.luisEnriqueCreatorBoost} em tudo.` },
  { coachId: 'tele_santana', name: 'Futebol-Arte', tags: ['garcom', 'padrinho', 'mentor', 'coringa'], effect: `Os meias ganham +${S.telePerMidfieldTrait} em tudo por característica diferente entre os meias titulares.` },
  { coachId: 'arsene_wenger', name: 'Le Professeur', tags: ['prodigio', 'lapidador', 'humilde'], effect: `Titulares Bronze e Prata ganham +${S.wengerPerLevel} em tudo por nível de evolução que já alcançaram.` },
  { coachId: 'diego_simeone', name: 'Partido a Partido', tags: ['martir', 'forasteiro', 'fragil'], effect: `O time inteiro ganha +${S.simeonePerWarrior} em Defesa e Físico por Mártir, Forasteiro ou Frágil titular.` },
];
export const COACH_SIGNATURE_BY_ID: ReadonlyMap<string, CoachSignature> = new Map(COACH_SIGNATURES.map(signature => [signature.coachId, signature]));

// ── Estado da competição ──
/** One coach's tree inside a competition. */
export interface CoachMasteryProgress {
  nodes: MasteryNodeId[];
}
/** Trees per coach for this competition (changing coach keeps each one's tree). */
export type CoachMasteryBook = Partial<Record<string, CoachMasteryProgress>>;

const EMPTY_PROGRESS: CoachMasteryProgress = { nodes: [] };
const EMPTY_NODES: ReadonlySet<MasteryNodeId> = new Set();

/** The coach's tree in this competition. */
export function coachMasteryOf(team: { coachId: string; coachMastery?: CoachMasteryBook }, coachId = team.coachId): CoachMasteryProgress {
  return team.coachMastery?.[coachId] ?? EMPTY_PROGRESS;
}

/** The active coach's nodes in this team (empty for bots and teams without a tree). */
export function activeMasteryNodes(team: { coachId: string; coachMastery?: CoachMasteryBook }): ReadonlySet<MasteryNodeId> {
  const nodes = team.coachMastery?.[team.coachId]?.nodes;
  return nodes && nodes.length > 0 ? new Set(nodes) : EMPTY_NODES;
}

// ── Pontos de filosofia ──
// O técnico trabalha a filosofia jogo a jogo: 1 ponto por partida, 2 por vitória. Formatos longos e
// curtos são ajustados pela escala, para uma campanha completa render o mesmo que em Liga + mata-mata.
export const PHILOSOPHY_POINTS = { match: 1, win: 2 } as const;
/** Créditos para resetar a árvore do técnico atual e recuperar os pontos gastos nela. */
export const MASTERY_RESET_COST = 250;

/** Matches a team plays when it goes all the way in this format (one per round/leg, final single if set). */
export function expectedCampaignGames(format: CompetitionFormat): number {
  const legs = Math.max(1, format.knockoutLegs ?? 1);
  const stages = (count: number) => (count <= 0 ? 0 : (count - 1) * legs + (format.finalSingleLeg ? 1 : legs));
  if (format.id === 'league') return Math.max(1, format.leagueRounds);
  if (format.id === 'knockout') return Math.max(1, stages(Math.round(Math.log2(Math.max(2, format.teamCount)))));
  if (format.id === 'groups_knockout') return Math.max(1, format.groupRounds) + stages(4);
  return Math.max(1, format.leagueRounds) + stages(4) + (format.qualifiedTeams > 16 ? legs : 0);
}

export const PHILOSOPHY_REFERENCE_GAMES = expectedCampaignGames(COMPETITION_FORMAT_PRESETS.league_knockout.format);

/** Multiplier on the points of each match, set once when the competition starts. */
export function philosophyScaleFor(format: CompetitionFormat): number {
  return Math.round((PHILOSOPHY_REFERENCE_GAMES / expectedCampaignGames(format)) * 100) / 100;
}

/** Points this match is worth before the format scale (draws and losses also count). */
export function philosophyMatchPoints(won: boolean): number {
  return won ? PHILOSOPHY_POINTS.win : PHILOSOPHY_POINTS.match;
}

interface PhilosophyTeamLike { coachMastery?: CoachMasteryBook; philosophyRaw?: number; philosophyScale?: number }

/** Earned, spent (every coach's tree of this competition) and available pontos de filosofia. */
export function philosophyPoints(team: PhilosophyTeamLike): { earned: number; spent: number; available: number } {
  const earned = Math.floor(Math.max(0, team.philosophyRaw ?? 0) * (team.philosophyScale ?? 1) + 1e-9);
  const spent = Object.entries(team.coachMastery ?? {})
    .reduce((sum, [coachId, progress]) => sum + masterySpentCredits(schoolOf(coachId).id, progress?.nodes ?? []), 0);
  return { earned, spent, available: Math.max(0, earned - spent) };
}

/** True when the active coach's tree has the Princípio of this characteristic. */
export function hasPrinciple(nodes: ReadonlySet<MasteryNodeId>, key: CharacteristicKey): boolean {
  return nodes.has(principleNodeId(key));
}

/** The coach's own signature, active only after the competition's Técnico Prime. */
export function activeCoachSignature(team: { coachId: string; coachPrime?: boolean }): CoachSignature | undefined {
  return team.coachPrime ? COACH_SIGNATURE_BY_ID.get(team.coachId) : undefined;
}

const VALID_COACH_IDS: ReadonlySet<string> = new Set(COACHES.map(coach => coach.id));

/** Keeps only known coaches and trees valid for their school (used when a save is loaded). */
export function sanitizeCoachMasteryBook(input: unknown): CoachMasteryBook | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const result: CoachMasteryBook = {};
  for (const [coachId, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!VALID_COACH_IDS.has(coachId) || !raw || typeof raw !== 'object') continue;
    const value = raw as { nodes?: unknown };
    const checked = validateMasteryAllocation(schoolOf(coachId).id, Array.isArray(value.nodes) ? value.nodes : []);
    result[coachId] = { nodes: checked.ok ? checked.nodes : [] };
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
