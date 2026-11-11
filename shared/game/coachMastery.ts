// UCL Immortals — Filosofia de Jogo.
//
// Cada técnico pertence a uma ESCOLA (Posse, Pressão, Ferrolho…). A Escola é a árvore que ele
// abre dentro da competição, comprada com os créditos da própria competição:
//  - 3 PILARES temáticos, cada um com 3 PRINCÍPIOS em sequência (1 → 2 → 3 pontos de filosofia).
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
// Equilíbrio: cada efeito é regulado por requisitos, taxas e custo de desbloqueio, sem tetos
// artificiais para os bônus. Os efeitos no motor vivem em engine/mastery.ts.
import { COACHES, DECIMO_HOMEM_CHEM_BONUS } from './gameData';
import { COMPETITION_FORMAT_PRESETS, type CompetitionFormat } from './competition';
import { PADRINHO_AFILHADO_BOOST, PADRINHO_GOALS_PER_BOOST, RESILIENTE_DEFEAT_BOOST, IDOLO_STAT_BOOST, AGREGADOR_STAT_BOOST_PER_TRAIT, MIDIATICO_CREDITS_PER_GOAL, FRAGIL_STAT_BOOST, PIPOQUEIRO_KO_PENALTY, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, FOMINHA_CHEM_PENALTY_PER_GOAL, ARROGANTE_GOALS_PER_PENALTY, TODOS_POR_UM_STAT_BOOST, TODOS_POR_UM_CHEM_BONUS, CAPITAO_NATO_BASE_MULTIPLIER, GARCOM_ASSISTS_PER_BOOST } from './traitBalance';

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
  fominhaChemRelief: 1,              // Fominha: −2 → −1 de química por gol
  garcomExtraEvery: 1,               // Garçom: +1 extra por assistência (+1 → +2 por assistência)
  padrinhoGodchildExtra: 1,          // Padrinho: afilhado +3 → +4 com o Princípio
  padrinhoSelfExtraEvery: PADRINHO_GOALS_PER_BOOST, // Padrinho: mais +1 a cada marco de gols do afilhado
  arroganteGoalsPerPenalty: 3,       // Arrogante: o castigo de −1 nos outros titulares vem a cada 3 gols, não 2
  coringaExtra: 1,                   // Coringa: +1/+2 → +2/+3
  fazTudoStartsToLearn: 1,           // Faz-Tudo: 2 → 1 titularidade em cada etapa (aprender e dominar a posição)
  improvisadorSecondaryExtra: 2,     // Improvisador: +8 → +10 de química
  improvisadorOopExtra: 3,           // Improvisador: +12 → +15 de química
  desenfreadoChemPerBoost: 2,        // Desenfreado: a cada 3 → 2 de química acima de 100
  poliglotaExtraEvery: 3,            // Poliglota: +1 extra a cada 3 nacionalidades
  forasteiroChemRelief: 1,           // Forasteiro: −2 → −1 de química por parceiro
  idoloExtra: 1,                     // Ídolo: +2 → +3 por titular companheiro do mesmo clube
  noeExtra: 1,                       // Noé: +2 → +3 por titular sem característica
  capitaoNatoBaseExtra: 1,           // Capitão Nato: a base do multiplicador sobe de ×2 para ×3
  decimoHomemChemExtra: 2,           // 12º Homem: +4 → +6 de química
  colecionadorExtraEvery: 2,         // Colecionador: +1 extra a cada 2 reservas
  humildeExtraEvery: 3,              // Humilde: +1 extra ao XI a cada 3 titulares Bronze/Prata
  agregadorReserveTypesPerBoost: 2,  // Agregador: +2 a cada 2 tipos que só existem nas reservas
  todosPorUmTen: 22,                 // Todos por um: com 10 titulares, +22 em tudo
  todosPorUmTenChem: 75,             // Todos por um: com 10 titulares, +75 de química geral
  martirReliefEvery: 3,              // Mártir: recupera 1 a cada 3 pontos transferidos
  prodigioExtraEvery: 2,             // Prodígio: +1 extra a cada 2 titularidades
  resilienteExtra: 2,                // Resiliente: +8 → +10 por derrota
  fragilExtra: 2,                    // Frágil: +6 → +8 por recuperação
  pipoqueiroKoRelief: 1,             // Pipoqueiro: −2 → −1 por jogo no mata-mata
  lapidadoExtraEvery: 2,             // Lapidador: +1 extra a cada 2 pontos lapidados
  mercenarioExtra: 1,                // Conquistador: +2 → +3 por missão
  apostadorExtra: 1,                 // Apostador: +2 → +3 por aposta
  estribadoCreditsPerBoost: 75,      // Estribado: a cada 100 → 75 créditos
  pechincheiroDiscount: 0.2,         // Pechincheiro: 15% → 20%
  midiaticoCreditsPerGoal: 80,       // Midiático: 60 → 80 créditos por gol
  magnataCreditPerStart: 7,          // Magnata: bônus de créditos +5% → +7% por partida como titular
  // Conexões da árvore: bônus gerais ativados por sinergias de características.
  terceiroHomemBoost: 1,
  rotacaoMisplacedPerType: 3,
  redePassesChemPerCreator: 2,
  tabelaBoost: 1,
  fomeColetivaBoost: 1,
  reacaoImediataBoost: 1,
  muroMartirPointsPerBoost: 3,
  muroResilientesPerBoost: 2,
  familiaPlainPerBoost: 3,
  catimbaPerForasteiro: 1,
  catimbaPerMartirOrFragil: 1,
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
  asfixiaGoalsPerBoost: 3,           // Asfixia: +1 em tudo a cada 3 gols de titulares especiais
  ferrolhoPerBoost: 2,               // Ferrolho: +1 à linha a cada 2 titulares da Escola
  constelacaoPerStar: 1,             // Constelação: +1 ao XI por titular Lendário/Imortal com característica elegível
  vestiarioTypesPerChem: 2,          // Vestiário Unido: +1 de química a cada 2 características diferentes
  formacaoGrowersPerPoint: 2,        // Celeiro de Craques: +1 de evolução a cada 2 titulares de crescimento
  // Árvores individuais dos técnicos de evento.
  synergyBoost: 1,
  dinastiaWinnersPerBoost: 3,
  dinastiaSuccessPerBoost: 2,
  verticalCreatorsPerBoost: 2,
  verticalDoctrinePlayersPerBoost: 3,
  futebolArtePlayersPerBoost: 3,
  futebolArteDoctrinePlayersPerBoost: 4,
  cholismoWarriorsPerBoost: 3,
  cholismoBlockPerBoost: 2,
  cholismoCommitmentPlayers: 3,
} as const;

// ── Princípios: um por característica, definido uma única vez ──
export interface Principle { name: string; effects: readonly string[] }
export const PRINCIPLES: Readonly<Record<CharacteristicKey, Principle>> = {
  goleador: { name: 'Faro de Gol', effects: [`Goleador: o marco de +1 em tudo vem a cada ${MASTERY.goleadorGoalsPerBoost} gols, não 3.`] },
  fominha: { name: 'Fome de Bola', effects: [`Fominha: a perda de química cai para −${FOMINHA_CHEM_PENALTY_PER_GOAL - MASTERY.fominhaChemRelief} por gol, não −${FOMINHA_CHEM_PENALTY_PER_GOAL}. O bônus em tudo não muda.`] },
  garcom: { name: 'Passe Decisivo', effects: [`Garçom: +${(1 / GARCOM_ASSISTS_PER_BOOST) + (1 / MASTERY.garcomExtraEvery)} em tudo por assistência, não +${1 / GARCOM_ASSISTS_PER_BOOST}.`] },
  padrinho: { name: 'Padrinho Presente', effects: [
    `Padrinho: o afilhado recebe +${PADRINHO_AFILHADO_BOOST + MASTERY.padrinhoGodchildExtra} em tudo, não +${PADRINHO_AFILHADO_BOOST}.`,
    `Padrinho: o bônus permanente próprio sobe de +1 para +2 a cada ${MASTERY.padrinhoSelfExtraEvery} gols elegíveis do afilhado.`,
  ] },
  arrogante: { name: 'Holofote', effects: [`Arrogante: o castigo de −1 nos outros titulares vem a cada ${MASTERY.arroganteGoalsPerPenalty} gols, não ${ARROGANTE_GOALS_PER_PENALTY}. O bônus em tudo por gol não muda.`] },
  midiatico: { name: 'Negócio da Bola', effects: [`Midiático: ${MASTERY.midiaticoCreditsPerGoal} créditos por gol, não ${MIDIATICO_CREDITS_PER_GOAL}.`] },
  coringa: { name: 'Curinga Tático', effects: ['Coringa: +2 por titular na secundária e +3 por titular fora de posição, não +1/+2.'] },
  fazTudo: { name: 'Polivalência', effects: [`Faz-Tudo: cada etapa (aprender a posição como secundária e depois dominá-la) pede ${MASTERY.fazTudoStartsToLearn} titularidade, não 2.`] },
  improvisador: { name: 'Improviso', effects: [`Improvisador: +${8 + MASTERY.improvisadorSecondaryExtra} de química por titular na secundária e +${12 + MASTERY.improvisadorOopExtra} fora de posição.`] },
  desenfreado: { name: 'Sem Freio', effects: [`Desenfreado: +1 em tudo a cada ${MASTERY.desenfreadoChemPerBoost} de química acima de 100, não 3.`] },
  poliglota: { name: 'Mistura de Escolas', effects: [`Poliglota: +1 extra a cada ${MASTERY.poliglotaExtraEvery} nacionalidades diferentes.`] },
  forasteiro: { name: 'Adaptação', effects: [`Forasteiro: −${FORASTEIRO_CHEM_PENALTY_PER_PLAYER - MASTERY.forasteiroChemRelief} de química por parceiro, não −${FORASTEIRO_CHEM_PENALTY_PER_PLAYER}.`] },
  idolo: { name: 'Identidade', effects: [`Ídolo: +${IDOLO_STAT_BOOST + MASTERY.idoloExtra} ao XI por cada outro titular do clube dele, não +${IDOLO_STAT_BOOST}; cada jogador recebe só o melhor bônus de Ídolo elegível.`] },
  noe: { name: 'Arca Cheia', effects: [`Noé: +${2 + MASTERY.noeExtra} em tudo nele por titular sem característica, não +2.`] },
  capitaoNato: { name: 'Braçadeira', effects: [`Capitão Nato: o multiplicador do bônus de capitão começa em ×${CAPITAO_NATO_BASE_MULTIPLIER + MASTERY.capitaoNatoBaseExtra}, não ×${CAPITAO_NATO_BASE_MULTIPLIER}. Cada vitória como capitão continua somando ×1.`] },
  decimoHomem: { name: 'Banco Forte', effects: [`12º Homem: +${DECIMO_HOMEM_CHEM_BONUS} → +${DECIMO_HOMEM_CHEM_BONUS + MASTERY.decimoHomemChemExtra} de química geral.`] },
  colecionador: { name: 'Coleção', effects: [`Colecionador: +1 extra a cada ${MASTERY.colecionadorExtraEvery} reservas.`] },
  humilde: { name: 'Pés no Chão', effects: [`Humilde: +1 extra ao time a cada ${MASTERY.humildeExtraEvery} titulares Bronze ou Prata.`] },
  agregador: { name: 'Mosaico', effects: [`Agregador: +${AGREGADOR_STAT_BOOST_PER_TRAIT} extra a cada ${MASTERY.agregadorReserveTypesPerBoost} tipos que só existem nas reservas.`] },
  todosPorUm: { name: 'Um por Todos', effects: [`Todos por um: com 10 titulares com a característica (não 11), +${MASTERY.todosPorUmTen} em tudo e +${MASTERY.todosPorUmTenChem} de química geral.`] },
  martir: { name: 'Doação', effects: [`Mártir: recupera +1 em tudo a cada ${MASTERY.martirReliefEvery} pontos que transfere.`] },
  prodigio: { name: 'Base de Treino', effects: [`Prodígio: +1 extra em tudo a cada ${MASTERY.prodigioExtraEvery} titularidades.`] },
  resiliente: { name: 'Couro Duro', effects: [`Resiliente: +${RESILIENTE_DEFEAT_BOOST + MASTERY.resilienteExtra} em tudo por derrota, não +${RESILIENTE_DEFEAT_BOOST}.`] },
  fragil: { name: 'Volta por Cima', effects: [`Frágil: +${FRAGIL_STAT_BOOST + MASTERY.fragilExtra} em tudo por recuperação, não +${FRAGIL_STAT_BOOST}.`] },
  pipoqueiro: { name: 'Sangue Frio', effects: [`Pipoqueiro: −${PIPOQUEIRO_KO_PENALTY - MASTERY.pipoqueiroKoRelief} por jogo no mata-mata, não −${PIPOQUEIRO_KO_PENALTY}.`] },
  lapidador: { name: 'Lapidação', effects: [`Lapidador: cartas lapidadas ganham +1 extra a cada ${MASTERY.lapidadoExtraEvery} pontos lapidados.`] },
  mentor: { name: 'Escola de Talentos', effects: ['Mentor: também conta empates, não só vitórias.'] },
  mercenario: { name: 'Conquistas', effects: [`Conquistador: +${2 + MASTERY.mercenarioExtra} em tudo por missão, não +2.`] },
  apostador: { name: 'Mesa Alta', effects: [`Apostador: +${2 + MASTERY.apostadorExtra} em tudo por aposta vencida, não +2.`] },
  estribado: { name: 'Cofre Cheio', effects: [`Estribado: +1 em tudo a cada ${MASTERY.estribadoCreditsPerBoost} créditos, não 100.`] },
  pechincheiro: { name: 'Pechincha', effects: [`Pechincheiro: ${Math.round(MASTERY.pechincheiroDiscount * 100)}% de desconto, não 15%.`] },
  magnata: { name: 'Herdeiro', effects: [`Magnata: o bônus de créditos cresce ${MASTERY.magnataCreditPerStart}% por partida como titular, não 5%.`] },
};

// ── Conexões e Doutrinas (cada Escola escolhe as suas) ──
export type ConnectionId =
  | 'terceiro_homem' | 'rotacao' | 'rede_passes'
  | 'tabela' | 'fome_coletiva' | 'reacao_imediata'
  | 'muro' | 'familia' | 'catimba'
  | 'vitrine' | 'patrocinio' | 'camisa_10'
  | 'casa_cheia' | 'voz_vestiario' | 'elenco_fundo'
  | 'escola_base' | 'joia_rara' | 'segunda_chance'
  | 'legado_vencedor' | 'lideranca_compartilhada' | 'sucessao_vencedora'
  | 'ruptura_vertical' | 'apoio_em_profundidade' | 'corredor_vertical'
  | 'toque_curto' | 'liberdade_criativa' | 'arte_coletiva'
  | 'bloco_compacto' | 'contra_ataque' | 'compromisso_total';
export type DoctrineId =
  | 'posse_total' | 'asfixia' | 'ferrolho' | 'constelacao' | 'vestiario_unido' | 'celeiro'
  | 'dinastia' | 'ataque_vertical' | 'futebol_arte' | 'cholismo';

export interface Combo { name: string; tags: readonly CharacteristicKey[]; effects: readonly string[] }

export const CONNECTIONS: Readonly<Record<ConnectionId, Combo>> = {
  terceiro_homem: { name: 'Terceiro Homem', tags: ['garcom', 'padrinho', 'coringa', 'improvisador', 'fazTudo'], effects: [
    `Quando Garçom ou Padrinho assiste ao gol de um titular deslocado, os dois recebem +${MASTERY.terceiroHomemBoost} em tudo por gol assim.`,
  ] },
  rotacao: { name: 'Rotação', tags: ['coringa', 'improvisador', 'fazTudo', 'poliglota', 'agregador'], effects: [
    `Poliglota conta cada titular deslocado como uma nacionalidade extra. Agregador ganha uma característica distinta a cada ${MASTERY.rotacaoMisplacedPerType} titulares deslocados.`,
  ] },
  rede_passes: { name: 'Rede de Passes', tags: ['garcom', 'padrinho', 'desenfreado'], effects: [
    `Cada Garçom ou Padrinho titular conta como +${MASTERY.redePassesChemPerCreator} de química para o Desenfreado.`,
  ] },
  tabela: { name: 'Tabela', tags: ['goleador', 'fominha', 'garcom', 'padrinho'], effects: [
    `Gol de Goleador ou Fominha com assistência de Garçom ou Padrinho dá +${MASTERY.tabelaBoost} em tudo aos dois.`,
  ] },
  fome_coletiva: { name: 'Fome Coletiva', tags: ['goleador', 'fominha', 'arrogante', 'resiliente', 'fragil', 'pipoqueiro'], effects: [
    `Cada gol de Goleador, Fominha ou Arrogante dá +${MASTERY.fomeColetivaBoost} em tudo aos Resilientes, Frágeis e Pipoqueiros titulares.`,
  ] },
  reacao_imediata: { name: 'Reação Imediata', tags: ['resiliente', 'fragil', 'pipoqueiro', 'garcom', 'padrinho', 'prodigio'], effects: [
    `Com Resiliente, Frágil ou Pipoqueiro titular, cada gol sofrido dá +${MASTERY.reacaoImediataBoost} em tudo aos titulares com Garçom, Padrinho ou Prodígio.`,
  ] },
  muro: { name: 'Muro', tags: ['martir', 'resiliente'], effects: [
    `Goleiro e defensores ganham +1 em tudo a cada ${MASTERY.muroMartirPointsPerBoost} pontos que Mártir transfere e a cada ${MASTERY.muroResilientesPerBoost} Resilientes titulares.`,
  ] },
  familia: { name: 'Família', tags: ['humilde', 'noe', 'decimoHomem'], effects: [
    `Com Humilde e Noé titulares, o time ganha +1 em tudo a cada ${MASTERY.familiaPlainPerBoost} titulares sem característica. O 12º Homem no banco conta como mais um.`,
  ] },
  catimba: { name: 'Catimba', tags: ['forasteiro', 'martir', 'fragil'], effects: [
    `Goleiro e defensores ganham +${MASTERY.catimbaPerForasteiro} em tudo por Forasteiro titular e +${MASTERY.catimbaPerMartirOrFragil} por Mártir ou Frágil titular.`,
  ] },
  vitrine: { name: 'Vitrine', tags: ['garcom', 'padrinho', 'arrogante', 'midiatico'], effects: [
    'Arrogante: gol dele com assistência de Garçom ou Padrinho conta só metade para a penalidade nos colegas.',
    'Midiático: gol dele com assistência de Garçom ou Padrinho rende o dobro de créditos.',
    `Garçom: assistência para gol de Arrogante ou Midiático vale ${1 + MASTERY.vitrineAssistExtra} no marco dele.`,
  ] },
  patrocinio: { name: 'Patrocínio', tags: ['mercenario', 'apostador', 'estribado'], effects: [
    `Estribado: cada missão concluída e aposta vencida conta como +${MASTERY.patrocinioCreditsPerEvent} créditos no saldo que ele lê.`,
    `Conquistador recebe +${MASTERY.patrocinioPerEvent} em tudo por aposta vencida; Apostador recebe +${MASTERY.patrocinioPerEvent} em tudo por missão concluída.`,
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
  elenco_fundo: { name: 'Elenco Fundo', tags: ['resiliente', 'mercenario', 'apostador'], effects: [
    `Cada reserva com característica dá +${MASTERY.elencoFundoPerReserve} em tudo aos Resilientes, Conquistadores e Apostadores titulares.`,
  ] },
  escola_base: { name: 'Escola de Base', tags: ['mentor', 'prodigio', 'lapidador', 'fragil'], effects: [
    'Mentor: a vitória com ele titular também conta como titularidade para todos os Prodígios.',
    'Lapidador: também lapida os titulares com Prodígio ou Frágil, não só as reservas.',
  ] },
  joia_rara: { name: 'Joia Rara', tags: ['prodigio', 'lapidador', 'fragil'], effects: [
    `Cartas Bronze e Prata com Prodígio, Lapidador ou Frágil ganham +${MASTERY.joiaRaraPerLevel} em tudo por nível de evolução.`,
  ] },
  segunda_chance: { name: 'Segunda Chance', tags: ['fragil', 'pipoqueiro', 'fazTudo'], effects: [
    `Frágil, Pipoqueiro e Faz-Tudo titulares Bronze ou Prata ganham +${MASTERY.segundaChanceBoost} em tudo.`,
  ] },
  legado_vencedor: { name: 'Legado Vencedor', tags: ['capitaoNato', 'mentor', 'resiliente', 'mercenario'], effects: [
    `Cada Capitão Nato ou Mentor titular dá +${MASTERY.synergyBoost} em tudo aos Resilientes e Conquistadores titulares.`,
  ] },
  lideranca_compartilhada: { name: 'Liderança Compartilhada', tags: ['capitaoNato', 'mentor', 'prodigio', 'lapidador'], effects: [
    `Cada Capitão Nato ou Mentor titular dá +${MASTERY.synergyBoost} em tudo aos Prodígios e Lapidadores titulares.`,
  ] },
  sucessao_vencedora: { name: 'Sucessão Vencedora', tags: ['resiliente', 'mercenario', 'prodigio', 'lapidador'], effects: [
    `Cada Resiliente ou Conquistador titular dá +${MASTERY.synergyBoost} em tudo aos Prodígios e Lapidadores titulares.`,
  ] },
  ruptura_vertical: { name: 'Ruptura Vertical', tags: ['goleador', 'fominha', 'desenfreado', 'improvisador', 'fazTudo'], effects: [
    `Goleadores e Fominhas que já marcaram ganham +${MASTERY.synergyBoost} em tudo por Desenfreado, Improvisador ou Faz-Tudo titular.`,
  ] },
  apoio_em_profundidade: { name: 'Apoio em Profundidade', tags: ['goleador', 'fominha', 'prodigio', 'garcom', 'padrinho'], effects: [
    `Cada gol de Goleador, Fominha ou Prodígio assistido por Garçom ou Padrinho dá +${MASTERY.synergyBoost} em tudo aos participantes.`,
  ] },
  corredor_vertical: { name: 'Corredor Vertical', tags: ['garcom', 'padrinho', 'desenfreado', 'improvisador', 'fazTudo'], effects: [
    `Cada Garçom ou Padrinho titular dá +${MASTERY.synergyBoost} em tudo aos Desenfreados, Improvisadores e Faz-Tudo titulares.`,
  ] },
  toque_curto: { name: 'Toque Curto', tags: ['garcom', 'padrinho', 'poliglota'], effects: [
    `Com dois titulares entre Garçom, Padrinho e Poliglota, cada um recebe +${MASTERY.synergyBoost} em tudo.`,
  ] },
  liberdade_criativa: { name: 'Liberdade Criativa', tags: ['coringa', 'improvisador', 'fazTudo', 'garcom', 'padrinho', 'mentor'], effects: [
    `Cada Garçom, Padrinho ou Mentor titular dá +${MASTERY.synergyBoost} em tudo aos Coringas, Improvisadores e Faz-Tudo titulares.`,
  ] },
  arte_coletiva: { name: 'Arte Coletiva', tags: ['garcom', 'padrinho', 'mentor', 'goleador', 'idolo'], effects: [
    `Com pelo menos ${MASTERY.futebolArtePlayersPerBoost} titulares entre Garçom, Padrinho, Mentor, Goleador e Ídolo, eles recebem +${MASTERY.synergyBoost} em tudo.`,
  ] },
  bloco_compacto: { name: 'Bloco Compacto', tags: ['resiliente', 'martir', 'forasteiro'], effects: [
    `Cada Resiliente, Mártir ou Forasteiro titular reforça em +${MASTERY.synergyBoost} todos os titulares com uma dessas características.`,
  ] },
  contra_ataque: { name: 'Contra-Ataque', tags: ['forasteiro', 'pipoqueiro', 'goleador', 'fominha', 'resiliente', 'martir'], effects: [
    `Com Resiliente ou Mártir titular, cada gol de Goleador, Fominha, Pipoqueiro ou Forasteiro dá +${MASTERY.synergyBoost} em tudo ao autor.`,
  ] },
  compromisso_total: { name: 'Compromisso Total', tags: ['resiliente', 'martir', 'todosPorUm', 'noe'], effects: [
    `Com pelo menos ${MASTERY.cholismoCommitmentPlayers} titulares entre Resiliente, Mártir, Todos por Um e Noé, eles recebem +${MASTERY.synergyBoost} em tudo.`,
  ] },
};

export const DOCTRINES: Readonly<Record<DoctrineId, Combo>> = {
  posse_total: { name: 'Posse Total', tags: ['garcom', 'padrinho', 'mentor', 'coringa', 'improvisador', 'fazTudo', 'desenfreado', 'poliglota', 'agregador'], effects: [
    `O time ganha +1 em tudo a cada ${MASTERY.posseTotalPerBoost} titulares com uma característica da filosofia Posse.`,
  ] },
  asfixia: { name: 'Asfixia', tags: ['goleador', 'fominha', 'arrogante', 'garcom', 'padrinho', 'midiatico'], effects: [
    `A cada ${MASTERY.asfixiaGoalsPerBoost} gols de titulares com característica de ataque, os outros titulares de ataque ganham +1 em tudo.`,
  ] },
  ferrolho: { name: 'Ferrolho Total', tags: ['martir', 'resiliente', 'fragil', 'humilde', 'noe', 'todosPorUm', 'forasteiro', 'decimoHomem', 'capitaoNato'], effects: [
    `Goleiro e defensores ganham +1 em tudo a cada ${MASTERY.ferrolhoPerBoost} titulares com característica da filosofia Ferrolho.`,
  ] },
  constelacao: { name: 'Constelação', tags: ['idolo', 'capitaoNato', 'arrogante'], effects: [
    `O time ganha +${MASTERY.constelacaoPerStar} em tudo por titular Lendário ou Imortal com Ídolo, Capitão Nato ou Arrogante.`,
  ] },
  vestiario_unido: { name: 'Vestiário Unido', tags: ['agregador', 'colecionador', 'decimoHomem'], effects: [
    `+1 de química geral a cada ${MASTERY.vestiarioTypesPerChem} características diferentes no elenco, entre titulares e reservas.`,
  ] },
  celeiro: { name: 'Celeiro de Craques', tags: ['prodigio', 'resiliente', 'fragil', 'pipoqueiro', 'lapidador', 'mentor', 'mercenario', 'apostador'], effects: [
    `Em vitória, o titular de menor overall ganha +1 no contador de evolução a cada ${MASTERY.formacaoGrowersPerPoint} titulares com Prodígio, Resiliente, Frágil, Pipoqueiro, Lapidador, Mentor, Conquistador ou Apostador.`,
  ] },
  dinastia: { name: 'Dinastia Vencedora', tags: ['resiliente', 'mercenario', 'prodigio'], effects: [
    `Resilientes, Conquistadores e Prodígios ganham +1 em tudo a cada ${MASTERY.dinastiaWinnersPerBoost} titulares dessas características.`,
  ] },
  ataque_vertical: { name: 'Ataque Vertical', tags: ['goleador', 'fominha', 'prodigio', 'garcom', 'padrinho', 'coringa', 'improvisador', 'fazTudo', 'desenfreado'], effects: [
    `Goleadores, Fominhas e Prodígios ganham +1 em tudo a cada ${MASTERY.verticalDoctrinePlayersPerBoost} titulares da rede vertical.`,
  ] },
  futebol_arte: { name: 'Futebol-Arte', tags: ['garcom', 'padrinho', 'mentor', 'coringa', 'improvisador', 'poliglota', 'goleador', 'idolo'], effects: [
    `Titulares com essas características ganham +1 em tudo a cada ${MASTERY.futebolArteDoctrinePlayersPerBoost} artistas no XI.`,
  ] },
  cholismo: { name: 'Cholismo', tags: ['resiliente', 'martir', 'humilde', 'todosPorUm', 'noe'], effects: [
    `Resilientes, Mártires, Humildes, Todos por Um e Noés ganham +1 em tudo a cada ${MASTERY.cholismoWarriorsPerBoost} titulares dessas características.`,
  ] },
};

// ── Escolas ──
export type SchoolId = 'posse' | 'pressao' | 'ferrolho' | 'galactica' | 'gestao' | 'formacao' | 'dinastia' | 'verticalidade' | 'futebol_arte' | 'cholismo';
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
  dinastia: {
    id: 'dinastia', name: 'Dinastia Vencedora', motto: 'Liderança, mentalidade e formação constroem vencedores por toda a campanha.',
    pillars: [
      { name: 'Liderança', principles: ['capitaoNato', 'mentor', 'idolo'] },
      { name: 'Mentalidade', principles: ['resiliente', 'mercenario', 'goleador'] },
      { name: 'Legado', principles: ['prodigio', 'lapidador', 'humilde'] },
    ],
    connections: ['legado_vencedor', 'sucessao_vencedora', 'lideranca_compartilhada'], doctrine: 'dinastia',
  },
  verticalidade: {
    id: 'verticalidade', name: 'Verticalidade', motto: 'Recuperar, acelerar e atacar o espaço com apoio próximo.',
    pillars: [
      { name: 'Profundidade', principles: ['goleador', 'fominha', 'prodigio'] },
      { name: 'Apoio', principles: ['garcom', 'padrinho', 'coringa'] },
      { name: 'Aceleração', principles: ['desenfreado', 'improvisador', 'fazTudo'] },
    ],
    connections: ['apoio_em_profundidade', 'corredor_vertical', 'ruptura_vertical'], doctrine: 'ataque_vertical',
  },
  futebol_arte: {
    id: 'futebol_arte', name: 'Futebol-Arte', motto: 'Técnica e associação dão liberdade para o talento criar junto.',
    pillars: [
      { name: 'Técnica', principles: ['coringa', 'improvisador', 'poliglota'] },
      { name: 'Associação', principles: ['garcom', 'padrinho', 'mentor'] },
      { name: 'Expressão', principles: ['goleador', 'idolo', 'arrogante'] },
    ],
    connections: ['toque_curto', 'liberdade_criativa', 'arte_coletiva'], doctrine: 'futebol_arte',
  },
  cholismo: {
    id: 'cholismo', name: 'Cholismo', motto: 'Resistência coletiva para proteger o bloco e sair em velocidade.',
    pillars: [
      { name: 'Resistência', principles: ['resiliente', 'martir', 'fragil'] },
      { name: 'Compromisso', principles: ['humilde', 'todosPorUm', 'noe'] },
      { name: 'Transição', principles: ['forasteiro', 'pipoqueiro', 'goleador'] },
    ],
    connections: ['compromisso_total', 'contra_ataque', 'bloco_compacto'], doctrine: 'cholismo',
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
  /** Lets old competition saves migrate allocations when a coach gets a new unique tree. */
  schoolId?: SchoolId;
}
/** Trees per coach for this competition (changing coach keeps each one's tree). */
export type CoachMasteryBook = Partial<Record<string, CoachMasteryProgress>>;

const EMPTY_PROGRESS: CoachMasteryProgress = { nodes: [] };
const EMPTY_NODES: ReadonlySet<MasteryNodeId> = new Set();

/** Coach-to-tree mapping before event coaches received their own schools. */
const LEGACY_COACH_SCHOOLS: Readonly<Record<string, SchoolId>> = {
  guardiola: 'posse', klopp: 'pressao', mourinho: 'ferrolho', ancelotti: 'gestao', zidane: 'galactica',
  ferguson: 'gestao', luis_enrique: 'pressao', tele_santana: 'posse', arsene_wenger: 'formacao', diego_simeone: 'ferrolho',
};
const migratedProgressCache = new WeakMap<object, CoachMasteryProgress>();

function isSchoolId(value: unknown): value is SchoolId {
  return typeof value === 'string' && value in SCHOOLS;
}

/** Migrates legacy allocations to the coach's current tree; removed combo nodes are refunded. */
function normalizeCoachProgress(coachId: string, raw: unknown): CoachMasteryProgress {
  const currentSchool = schoolOf(coachId).id;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { nodes: [], schoolId: currentSchool };
  const value = raw as { nodes?: unknown; schoolId?: unknown };
  const rawNodes = Array.isArray(value.nodes) ? value.nodes : [];
  const sourceSchool = isSchoolId(value.schoolId) ? value.schoolId : (LEGACY_COACH_SCHOOLS[coachId] ?? currentSchool);

  if (sourceSchool === currentSchool) {
    const checked = validateMasteryAllocation(currentSchool, rawNodes);
    return { nodes: checked.ok ? checked.nodes : [], schoolId: currentSchool };
  }

  // Princípios are upgrades to the same characteristic in every tree, so preserve a compatible,
  // prerequisite-valid subset. Old connections/doctrines describe different mechanics and are
  // removed; their cost becomes available again instead of granting a new effect for free.
  const transferable = new Set(rawNodes.filter((id): id is string => typeof id === 'string' && !!principleKey(id)));
  const migrated: MasteryNodeId[] = [];
  for (const node of schoolTree(currentSchool)) {
    if (node.kind !== 'principle' || !transferable.has(node.id)) continue;
    if (canBuyMasteryNode(currentSchool, migrated, node.id, Number.POSITIVE_INFINITY).ok) migrated.push(node.id);
  }
  return { nodes: migrated, schoolId: currentSchool };
}

/** The coach's tree in this competition. */
export function coachMasteryOf(team: { coachId: string; coachMastery?: CoachMasteryBook }, coachId = team.coachId): CoachMasteryProgress {
  const progress = team.coachMastery?.[coachId];
  if (!progress) return EMPTY_PROGRESS;
  const currentSchool = schoolOf(coachId).id;
  if (progress.schoolId === currentSchool) return progress;
  const legacySchool = LEGACY_COACH_SCHOOLS[coachId] ?? currentSchool;
  if (!isSchoolId(progress.schoolId) && legacySchool === currentSchool && Array.isArray(progress.nodes)) {
    return { nodes: progress.nodes, schoolId: currentSchool };
  }
  const cached = migratedProgressCache.get(progress);
  if (cached?.schoolId === currentSchool) return cached;
  const migrated = normalizeCoachProgress(coachId, progress);
  migratedProgressCache.set(progress, migrated);
  return migrated;
}

/** The active coach's nodes in this team (empty for bots and teams without a tree). */
export function activeMasteryNodes(team: { coachId: string; coachMastery?: CoachMasteryBook }): ReadonlySet<MasteryNodeId> {
  const nodes = coachMasteryOf(team).nodes;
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
    .reduce((sum, [coachId]) => sum + masterySpentCredits(schoolOf(coachId).id, coachMasteryOf({ coachId, coachMastery: team.coachMastery }, coachId).nodes), 0);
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
    result[coachId] = normalizeCoachProgress(coachId, raw);
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
