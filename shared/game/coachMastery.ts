// UCL Immortals — Filosofia de Jogo.
//
// Cada técnico pertence a uma ESCOLA (Posse, Pressão, Ferrolho…). A Escola é a árvore que ele
// abre dentro da competição, comprada com os pontos de filosofia ganhos jogando:
//  - 3 PILARES temáticos, cada um com 3 PRINCÍPIOS em sequência (1 → 2 → 3 pontos de filosofia).
//    Um Princípio é a versão melhorada de UMA característica especial que as cartas já têm.
//  - 3 CONEXÕES (3 pontos), que ligam dois pilares; cada uma exige o 1º Princípio dos dois pilares.
//  - 1 DOUTRINA (5 pontos), o ápice da Escola; exige duas Conexões.
// Conexões e Doutrinas valem pela composição do elenco no apito inicial, nunca por lances da partida,
// e só citam características dos pilares da própria Escola (ver CONNECTION_RULES e DOCTRINES).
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
import { PACIENTE_FREE_STARTS, ENCOSTADO_BOOST_PER_BENCH_GAME, MINIMALISTA_BOOST_PER_EMPTY_SLOT } from './traitBalance';
import { COMPETITION_FORMAT_PRESETS, type CompetitionFormat } from './competition';
import { INJURY_DEBUFF } from './traitBalance';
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
  magnata: 'Magnata', paciente: 'Paciente', encostado: 'Encostado', minimalista: 'Minimalista',
  sintonia: 'Repetidor', linhagem: 'Embaixador',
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
  desenfreadoChemPerBoost: 3,        // Desenfreado: a cada 4 → 3 de química acima de 100
  poliglotaExtraEvery: 3,            // Poliglota: +1 extra a cada 3 nacionalidades
  forasteiroChemRelief: 1,           // Forasteiro: −2 → −1 de química por parceiro
  idoloExtra: 1,                     // Ídolo: +2 → +3 por titular companheiro do mesmo clube
  noeExtra: 1,                       // Noé: +5 → +6 em atributos e química por titular sem característica
  capitaoNatoBaseExtra: 1,           // Capitão Nato: a base do multiplicador sobe de ×2 para ×3
  decimoHomemChemExtra: 2,           // 12º Homem: +4 → +6 de química
  colecionadorExtraEvery: 2,         // Colecionador: +1 extra a cada 2 reservas
  humildeExtraEvery: 3,              // Humilde: +1 extra ao XI a cada 3 titulares Bronze/Prata
  sintoniaExtraEvery: 2,             // Repetidor: +1 extra ao XI a cada 2 titulares da característica mais comum
  linhagemExtraEvery: 2,             // Embaixador: +1 extra ao XI a cada 2 titulares da mesma raridade
  agregadorReserveTypesPerBoost: 2,  // Agregador: +2 a cada 2 tipos que só existem nas reservas
  todosPorUmTen: 22,                 // Todos por um: com 10 titulares, +22 em tudo
  todosPorUmTenChem: 75,             // Todos por um: com 10 titulares, +75 de química geral
  martirReliefEvery: 3,              // Mártir: recupera 1 a cada 3 pontos transferidos
  prodigioExtraEvery: 2,             // Prodígio: +1 extra a cada 2 titularidades
  resilienteExtra: 2,                // Resiliente: +8 → +10 por derrota
  fragilExtra: 2,                    // Frágil: +6 → +8 por recuperação
  fragilInjuryDebuffRelief: 0.05,    // Frágil: o debuff de lesão na partida cai de −20% para −15%
  pipoqueiroKoRelief: 1,             // Pipoqueiro: −2 → −1 por jogo no mata-mata
  lapidadoExtraEvery: 2,             // Lapidador: +1 extra a cada 2 pontos lapidados
  mercenarioExtra: 1,                // Conquistador: +2 → +3 por missão
  apostadorExtra: 1,                 // Apostador: +2 → +3 por aposta
  estribadoCreditsPerBoost: 75,      // Estribado: a cada 100 → 75 créditos
  pechincheiroDiscount: 0.2,         // Pechincheiro: 15% → 20%
  midiaticoCreditsPerGoal: 80,       // Midiático: 60 → 80 créditos por gol
  pacienteFreeStartsRelief: 3,       // Paciente: o bônus começa na 8ª titularidade, não na 11ª
  encostadoExtra: 1,                 // Encostado: +3 → +4 por partida no banco
  minimalistaExtra: 1,               // Minimalista: +1 → +2 por vaga vazia no banco
  magnataCreditPerStart: 7,          // Magnata: bônus de créditos +5% → +7% por partida como titular
  // Conexões e Doutrinas: bônus em "tudo" calculados pela composição do elenco (titulares, reservas,
  // raridade, setor). Nada depende de lances da partida. Calibrados em coachMasteryBalance.test.ts.
  ponteBase: 3,                      // Ponte: todo titular dos dois pilares ganha +3
  ponteExtraPerHolder: 1,            // Ponte: +1 por titular desses pilares além do segundo
  ponteOutOfPosition: 2,             // Terceiro Homem: +2 extra a quem joga fora da posição natural
  herancaPerGiver: 5,                // Herança: cada titular do pilar de origem dá +5 a cada titular do pilar de destino
  setorPerHolder: 1,                 // Setor: cada titular dos dois pilares dá +1 a cada jogador do setor
  setorAttackPerHolder: 2,           // Setor só de ataque (3 jogadores): +2 por titular
  bancoPerReserve: 2,                // Banco: cada reserva com característica especial dá +2 aos titulares dos dois pilares
  eliteTop: 6,                       // Vitrine: Lendários e Imortais dos dois pilares
  eliteGold: 4,                      // Vitrine: Ouro dos dois pilares
  carreiraPerLevel: 2,               // Joia Rara: cartas Bronze e Prata do elenco, por nível de evolução
  fixoBoost: 3,                      // Segunda Chance: titulares Bronze e Prata
  // Doutrinas
  posseTotalHoldersPerBoost: 2,      // Posse Total: +1 ao XI a cada 2 titulares da filosofia
  asfixiaPerHolder: 1,               // Asfixia: +1 a meias e atacantes por titular da filosofia
  ferrolhoPerHolder: 1,              // Ferrolho Total: +1 a goleiro e defensores por titular da filosofia
  constelacaoPerStar: 2,             // Constelação: +2 ao XI por Lendário/Imortal com Ídolo, Capitão Nato ou Arrogante
  constelacaoPerGold: 1,             // Constelação: +1 ao XI por Ouro com uma delas
  vestiarioTypesPerBoost: 3,         // Vestiário Unido: +1 ao XI a cada 3 características da filosofia no elenco
  vestiarioTypesPerChem: 2,          // Vestiário Unido: +1 de química geral a cada 2 delas
  celeiroPerHolder: 1,               // Celeiro de Craques: Bronze e Prata titulares +1 por titular da filosofia
  formacaoGrowersPerPoint: 2,        // Celeiro de Craques: +1 de evolução a cada 2 titulares da filosofia
  dinastiaHoldersPerBoost: 2,        // Dinastia Vencedora: +1 ao XI a cada 2 titulares da filosofia
  dinastiaCaptainPerHolder: 1,       // Dinastia Vencedora: o capitão ganha +1 por titular da filosofia
  verticalAttackPerHolder: 2,        // Ataque Vertical: atacantes +2 por titular da filosofia
  futebolArteHolderPerOther: 1,      // Futebol-Arte: cada titular da filosofia +1 por outro titular da filosofia
  futebolArteRestPerHolders: 3,      // Futebol-Arte: o resto do XI +1 a cada 3 titulares da filosofia
  cholismoHolderPerOther: 1,         // Cholismo: cada titular da filosofia +1 por outro titular da filosofia
  cholismoDefensePerHolders: 3,      // Cholismo: goleiro e defensores +1 a cada 3 titulares da filosofia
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
  desenfreado: { name: 'Sem Freio', effects: [`Desenfreado: +1 em tudo a cada ${MASTERY.desenfreadoChemPerBoost} de química acima de 100, não 4.`] },
  poliglota: { name: 'Mistura de Escolas', effects: [`Poliglota: +1 extra a cada ${MASTERY.poliglotaExtraEvery} nacionalidades diferentes.`] },
  forasteiro: { name: 'Adaptação', effects: [`Forasteiro: −${FORASTEIRO_CHEM_PENALTY_PER_PLAYER - MASTERY.forasteiroChemRelief} de química por parceiro, não −${FORASTEIRO_CHEM_PENALTY_PER_PLAYER}.`] },
  idolo: { name: 'Identidade', effects: [`Ídolo: +${IDOLO_STAT_BOOST + MASTERY.idoloExtra} ao XI por cada outro titular do clube dele, não +${IDOLO_STAT_BOOST}; cada jogador recebe só o melhor bônus de Ídolo elegível.`] },
  noe: { name: 'Arca Cheia', effects: [`Noé: +${5 + MASTERY.noeExtra} em tudo nele e +${5 + MASTERY.noeExtra} de química por titular sem característica, não +5.`] },
  capitaoNato: { name: 'Braçadeira', effects: [`Capitão Nato: o multiplicador do bônus de capitão começa em ×${CAPITAO_NATO_BASE_MULTIPLIER + MASTERY.capitaoNatoBaseExtra}, não ×${CAPITAO_NATO_BASE_MULTIPLIER}. Cada vitória como capitão continua somando ×1.`] },
  decimoHomem: { name: 'Banco Forte', effects: [`12º Homem: +${DECIMO_HOMEM_CHEM_BONUS} → +${DECIMO_HOMEM_CHEM_BONUS + MASTERY.decimoHomemChemExtra} de química geral.`] },
  colecionador: { name: 'Coleção', effects: [`Colecionador: +1 extra a cada ${MASTERY.colecionadorExtraEvery} reservas.`] },
  humilde: { name: 'Pés no Chão', effects: [`Humilde: +1 extra ao time a cada ${MASTERY.humildeExtraEvery} titulares Bronze ou Prata.`] },
  sintonia: { name: 'Repetição Dominante', effects: [`Repetidor: cada portador titular dá +1 extra ao time a cada ${MASTERY.sintoniaExtraEvery} titulares com a característica mais comum, exceto Repetidor.`] },
  linhagem: { name: 'Embaixador da Raridade', effects: [`Embaixador: dá +1 extra ao time a cada ${MASTERY.linhagemExtraEvery} titulares da mesma raridade, uma vez por raridade.`] },
  agregador: { name: 'Mosaico', effects: [`Agregador: +${AGREGADOR_STAT_BOOST_PER_TRAIT} extra a cada ${MASTERY.agregadorReserveTypesPerBoost} tipos que só existem nas reservas.`] },
  todosPorUm: { name: 'Um por Todos', effects: [`Todos por um: com 10 titulares com a característica (não 11), +${MASTERY.todosPorUmTen} em tudo e +${MASTERY.todosPorUmTenChem} de química geral.`] },
  martir: { name: 'Doação', effects: [`Mártir: recupera +1 em tudo a cada ${MASTERY.martirReliefEvery} pontos que transfere.`] },
  prodigio: { name: 'Base de Treino', effects: [`Prodígio: +1 extra em tudo a cada ${MASTERY.prodigioExtraEvery} titularidades.`] },
  resiliente: { name: 'Couro Duro', effects: [`Resiliente: +${RESILIENTE_DEFEAT_BOOST + MASTERY.resilienteExtra} em tudo por derrota, não +${RESILIENTE_DEFEAT_BOOST}.`] },
  fragil: { name: 'Volta por Cima', effects: [`Frágil: +${FRAGIL_STAT_BOOST + MASTERY.fragilExtra} em tudo por recuperação, não +${FRAGIL_STAT_BOOST}. Lesionado na partida, perde ${Math.round((INJURY_DEBUFF - MASTERY.fragilInjuryDebuffRelief) * 100)}% dos atributos, não ${Math.round(INJURY_DEBUFF * 100)}%.`] },
  pipoqueiro: { name: 'Sangue Frio', effects: [`Pipoqueiro: −${PIPOQUEIRO_KO_PENALTY - MASTERY.pipoqueiroKoRelief} por jogo no mata-mata, não −${PIPOQUEIRO_KO_PENALTY}.`] },
  lapidador: { name: 'Lapidação', effects: [`Lapidador: cartas lapidadas ganham +1 extra a cada ${MASTERY.lapidadoExtraEvery} pontos lapidados.`] },
  mentor: { name: 'Escola de Talentos', effects: ['Mentor: conta vitória, empate e derrota, não só vitórias.'] },
  mercenario: { name: 'Conquistas', effects: [`Conquistador: +${2 + MASTERY.mercenarioExtra} em tudo por missão, não +2.`] },
  apostador: { name: 'Mesa Alta', effects: [`Apostador: +${2 + MASTERY.apostadorExtra} em tudo por aposta vencida, não +2.`] },
  estribado: { name: 'Cofre Cheio', effects: [`Estribado: +1 em tudo a cada ${MASTERY.estribadoCreditsPerBoost} créditos, não 100.`] },
  pechincheiro: { name: 'Pechincha', effects: [`Pechincheiro: ${Math.round(MASTERY.pechincheiroDiscount * 100)}% de desconto, não 15%.`] },
  paciente: { name: 'Maturação', effects: [`Paciente: o bônus começa na ${PACIENTE_FREE_STARTS - MASTERY.pacienteFreeStartsRelief + 1}ª titularidade, não na ${PACIENTE_FREE_STARTS + 1}ª.`] },
  encostado: { name: 'Aquecimento', effects: [`Encostado: +${ENCOSTADO_BOOST_PER_BENCH_GAME + MASTERY.encostadoExtra} em tudo por partida no banco, não +${ENCOSTADO_BOOST_PER_BENCH_GAME}.`] },
  minimalista: { name: 'Menos é Mais', effects: [`Minimalista: +${MINIMALISTA_BOOST_PER_EMPTY_SLOT + MASTERY.minimalistaExtra} em tudo por vaga vazia no banco, não +${MINIMALISTA_BOOST_PER_EMPTY_SLOT}.`] },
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
      { name: 'Ocupação', principles: ['coringa', 'improvisador', 'sintonia'] },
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
      { name: 'Mentalidade', principles: ['encostado', 'mercenario', 'apostador'] },
    ],
    connections: ['casa_cheia', 'voz_vestiario', 'elenco_fundo'], doctrine: 'vestiario_unido',
  },
  formacao: {
    id: 'formacao', name: 'Formação', motto: 'A base cresce: cartas modestas viram craques ao longo da campanha.',
    pillars: [
      { name: 'Base', principles: ['prodigio', 'lapidador', 'mentor'] },
      { name: 'Garimpo', principles: ['humilde', 'pechincheiro', 'estribado'] },
      { name: 'Recuperação', principles: ['encostado', 'pipoqueiro', 'linhagem'] },
    ],
    connections: ['joia_rara', 'segunda_chance', 'escola_base'], doctrine: 'celeiro',
  },
  dinastia: {
    id: 'dinastia', name: 'Dinastia Vencedora', motto: 'Liderança, mentalidade e formação constroem vencedores por toda a campanha.',
    pillars: [
      { name: 'Liderança', principles: ['capitaoNato', 'mentor', 'idolo'] },
      { name: 'Mentalidade', principles: ['resiliente', 'mercenario', 'paciente'] },
      { name: 'Legado', principles: ['prodigio', 'lapidador', 'linhagem'] },
    ],
    connections: ['legado_vencedor', 'sucessao_vencedora', 'lideranca_compartilhada'], doctrine: 'dinastia',
  },
  verticalidade: {
    id: 'verticalidade', name: 'Verticalidade', motto: 'Recuperar, acelerar e atacar o espaço com apoio próximo.',
    pillars: [
      { name: 'Profundidade', principles: ['goleador', 'fominha', 'prodigio'] },
      { name: 'Apoio', principles: ['garcom', 'padrinho', 'coringa'] },
      { name: 'Aceleração', principles: ['desenfreado', 'improvisador', 'sintonia'] },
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
      { name: 'Resistência', principles: ['paciente', 'martir', 'fragil'] },
      { name: 'Compromisso', principles: ['humilde', 'todosPorUm', 'noe'] },
      { name: 'Transição', principles: ['forasteiro', 'pipoqueiro', 'minimalista'] },
    ],
    connections: ['compromisso_total', 'contra_ataque', 'bloco_compacto'], doctrine: 'cholismo',
  },
};

// ── Conexões e Doutrinas derivadas dos pilares ──
// Cada Conexão liga dois pilares da própria Escola e cada Doutrina usa as características da própria
// Escola. Os pilares são a única fonte: as características que um nó cita (tags) e o texto dele saem
// deles, então um nó nunca fala de uma característica que a árvore não ensina.
/** Pares de pilares, na ordem das três Conexões de uma Escola. */
export const PILLAR_PAIRS = [[0, 1], [1, 2], [0, 2]] as const;

export type ConnectionSector = 'defense' | 'midAttack' | 'attack';
/**
 * A forma de uma Conexão. Todas exigem pelo menos um titular em cada um dos dois pilares.
 *  - ponte: todo titular dos dois pilares ganha um bônus que cresce com o número deles.
 *  - heranca: cada titular do pilar de origem (`giver` 0 = primeiro do par) dá bônus a cada titular do outro.
 *  - setor: cada titular dos dois pilares dá bônus a cada jogador de um setor.
 *  - banco: cada reserva com característica especial dá bônus aos titulares dos dois pilares.
 *  - elite: titulares Lendários, Imortais e Ouro dos dois pilares.
 *  - carreira: cartas Bronze e Prata do elenco, por nível de evolução.
 *  - fixo: titulares Bronze e Prata.
 */
export type ConnectionSpec = { name: string } & (
  | { form: 'ponte'; outOfPosition?: boolean }
  | { form: 'heranca'; giver: 0 | 1 }
  | { form: 'setor'; sector: ConnectionSector }
  | { form: 'banco' }
  | { form: 'elite' }
  | { form: 'carreira' }
  | { form: 'fixo' }
);

const CONNECTION_SPECS: Readonly<Record<ConnectionId, ConnectionSpec>> = {
  terceiro_homem: { name: 'Terceiro Homem', form: 'ponte', outOfPosition: true },
  rotacao: { name: 'Rotação', form: 'setor', sector: 'midAttack' },
  rede_passes: { name: 'Rede de Passes', form: 'ponte' },
  fome_coletiva: { name: 'Fome Coletiva', form: 'ponte' },
  reacao_imediata: { name: 'Reação Imediata', form: 'banco' },
  tabela: { name: 'Tabela', form: 'heranca', giver: 1 },
  muro: { name: 'Muro', form: 'setor', sector: 'defense' },
  familia: { name: 'Família', form: 'ponte' },
  catimba: { name: 'Catimba', form: 'banco' },
  vitrine: { name: 'Vitrine', form: 'elite' },
  patrocinio: { name: 'Patrocínio', form: 'ponte' },
  camisa_10: { name: 'Camisa 10', form: 'setor', sector: 'attack' },
  casa_cheia: { name: 'Casa Cheia', form: 'ponte' },
  voz_vestiario: { name: 'Voz do Vestiário', form: 'heranca', giver: 0 },
  elenco_fundo: { name: 'Elenco Fundo', form: 'banco' },
  joia_rara: { name: 'Joia Rara', form: 'carreira' },
  segunda_chance: { name: 'Segunda Chance', form: 'fixo' },
  escola_base: { name: 'Escola de Base', form: 'ponte' },
  legado_vencedor: { name: 'Legado Vencedor', form: 'ponte' },
  sucessao_vencedora: { name: 'Sucessão Vencedora', form: 'heranca', giver: 0 },
  lideranca_compartilhada: { name: 'Liderança Compartilhada', form: 'banco' },
  apoio_em_profundidade: { name: 'Apoio em Profundidade', form: 'heranca', giver: 1 },
  corredor_vertical: { name: 'Corredor Vertical', form: 'setor', sector: 'attack' },
  ruptura_vertical: { name: 'Ruptura Vertical', form: 'ponte' },
  toque_curto: { name: 'Toque Curto', form: 'ponte' },
  liberdade_criativa: { name: 'Liberdade Criativa', form: 'heranca', giver: 0 },
  arte_coletiva: { name: 'Arte Coletiva', form: 'setor', sector: 'midAttack' },
  compromisso_total: { name: 'Compromisso Total', form: 'ponte' },
  contra_ataque: { name: 'Contra-Ataque', form: 'heranca', giver: 0 },
  bloco_compacto: { name: 'Bloco Compacto', form: 'setor', sector: 'defense' },
};

/** Uma Conexão ligada aos dois pilares que ela une. */
export interface ConnectionRule {
  id: ConnectionId;
  schoolId: SchoolId;
  spec: ConnectionSpec;
  a: Pillar;
  b: Pillar;
  /** Características dos dois pilares. */
  traits: readonly CharacteristicKey[];
}

const SECTOR_LABELS: Record<ConnectionSector, string> = {
  defense: 'goleiro e defensores', midAttack: 'meias e atacantes', attack: 'atacantes',
};
const traitList = (keys: readonly CharacteristicKey[]) => {
  const names = keys.map(key => CHARACTERISTIC_LABELS[key]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ou ${names[names.length - 1]}` : names.join('');
};
const pillarLabel = (pillar: Pillar) => `${pillar.name} (${pillar.principles.map(key => CHARACTERISTIC_LABELS[key]).join(', ')})`;

function connectionEffects(spec: ConnectionSpec, a: Pillar, b: Pillar): readonly string[] {
  const link = `Liga ${pillarLabel(a)} e ${pillarLabel(b)}, e exige pelo menos um titular em cada pilar.`;
  switch (spec.form) {
    case 'ponte':
      return [link, `Todo titular desses pilares ganha +${MASTERY.ponteBase} em tudo, mais +${MASTERY.ponteExtraPerHolder} por titular desses pilares além do segundo.${
        spec.outOfPosition ? ` Quem joga fora da posição natural recebe +${MASTERY.ponteOutOfPosition} extra.` : ''}`];
    case 'heranca': {
      const [giver, receiver] = spec.giver === 0 ? [a, b] : [b, a];
      return [link, `Cada titular de ${giver.name} dá +${MASTERY.herancaPerGiver} em tudo a cada titular de ${receiver.name}.`];
    }
    case 'setor': {
      const rate = spec.sector === 'attack' ? MASTERY.setorAttackPerHolder : MASTERY.setorPerHolder;
      return [link, `Cada titular desses pilares dá +${rate} em tudo a cada titular do setor (${SECTOR_LABELS[spec.sector]}).`];
    }
    case 'banco':
      return [link, `Cada reserva com característica especial dá +${MASTERY.bancoPerReserve} em tudo a cada titular desses pilares.`];
    case 'elite':
      return [link, `Os titulares Lendários e Imortais desses pilares ganham +${MASTERY.eliteTop} em tudo e os Ouro, +${MASTERY.eliteGold}.`];
    case 'carreira':
      return [link, `As cartas Bronze e Prata do elenco, titulares e reservas, ganham +${MASTERY.carreiraPerLevel} em tudo por nível de evolução.`];
    case 'fixo':
      return [link, `Os titulares Bronze e Prata ganham +${MASTERY.fixoBoost} em tudo.`];
  }
}

export const CONNECTION_RULES: Readonly<Record<ConnectionId, ConnectionRule>> = Object.fromEntries(
  Object.values(SCHOOLS).flatMap(school => school.connections.map((id, index) => {
    const [first, second] = PILLAR_PAIRS[index];
    const a = school.pillars[first];
    const b = school.pillars[second];
    const rule: ConnectionRule = { id, schoolId: school.id, spec: CONNECTION_SPECS[id], a, b, traits: [...a.principles, ...b.principles] };
    return [id, rule] as const;
  })),
) as Record<ConnectionId, ConnectionRule>;

export const CONNECTIONS: Readonly<Record<ConnectionId, Combo>> = Object.fromEntries(
  Object.values(CONNECTION_RULES).map(rule => [rule.id, {
    name: rule.spec.name, tags: rule.traits, effects: connectionEffects(rule.spec, rule.a, rule.b),
  } satisfies Combo] as const),
) as Record<ConnectionId, Combo>;

/** As nove características que a Escola ensina (sem repetição). */
export function schoolTraits(school: School): CharacteristicKey[] {
  return Array.from(new Set(school.pillars.flatMap(pillar => pillar.principles)));
}

interface DoctrineSpec {
  name: string;
  /** `school`: as 9 características da Escola. `firstPillar`: só as do primeiro pilar. */
  scope: 'school' | 'firstPillar';
  effects: (school: School) => readonly string[];
}
const holders = (school: School) => `titulares com característica especial da filosofia ${school.name}`;
const DOCTRINE_SPECS: Readonly<Record<DoctrineId, DoctrineSpec>> = {
  posse_total: { name: 'Posse Total', scope: 'school', effects: school => [
    `O time ganha +1 em tudo a cada ${MASTERY.posseTotalHoldersPerBoost} ${holders(school)}.`] },
  asfixia: { name: 'Asfixia', scope: 'school', effects: school => [
    `Meias e atacantes titulares ganham +${MASTERY.asfixiaPerHolder} em tudo por titular com característica especial da filosofia ${school.name}.`] },
  ferrolho: { name: 'Ferrolho Total', scope: 'school', effects: school => [
    `Goleiro e defensores titulares ganham +${MASTERY.ferrolhoPerHolder} em tudo por titular com característica especial da filosofia ${school.name}. O 12º Homem no banco conta como mais um.`] },
  constelacao: { name: 'Constelação', scope: 'firstPillar', effects: school => [
    `O time ganha +${MASTERY.constelacaoPerStar} em tudo por titular Lendário ou Imortal com ${traitList(school.pillars[0].principles)}, e +${MASTERY.constelacaoPerGold} por titular Ouro com uma delas.`] },
  vestiario_unido: { name: 'Vestiário Unido', scope: 'school', effects: school => [
    `O time ganha +1 em tudo a cada ${MASTERY.vestiarioTypesPerBoost} características especiais diferentes da filosofia ${school.name} no elenco, entre titulares e reservas.`,
    `E +1 de química geral a cada ${MASTERY.vestiarioTypesPerChem} delas.`] },
  celeiro: { name: 'Celeiro de Craques', scope: 'school', effects: school => [
    `Titulares Bronze e Prata ganham +${MASTERY.celeiroPerHolder} em tudo por titular com característica especial da filosofia ${school.name}.`,
    `Em vitória, o titular de menor overall ganha +1 no contador de evolução a cada ${MASTERY.formacaoGrowersPerPoint} ${holders(school)}.`] },
  dinastia: { name: 'Dinastia Vencedora', scope: 'school', effects: school => [
    `O time ganha +1 em tudo a cada ${MASTERY.dinastiaHoldersPerBoost} ${holders(school)}, e o capitão ganha +${MASTERY.dinastiaCaptainPerHolder} por titular assim.`] },
  ataque_vertical: { name: 'Ataque Vertical', scope: 'school', effects: school => [
    `Atacantes titulares ganham +${MASTERY.verticalAttackPerHolder} em tudo por titular com característica especial da filosofia ${school.name}.`] },
  futebol_arte: { name: 'Futebol-Arte', scope: 'school', effects: school => [
    `Cada titular com característica especial da filosofia ${school.name} ganha +${MASTERY.futebolArteHolderPerOther} em tudo por outro titular assim, e o resto do XI ganha +1 a cada ${MASTERY.futebolArteRestPerHolders} deles.`] },
  cholismo: { name: 'Cholismo', scope: 'school', effects: school => [
    `Cada titular com característica especial da filosofia ${school.name} ganha +${MASTERY.cholismoHolderPerOther} em tudo por outro titular assim, e goleiro e defensores ganham +1 a cada ${MASTERY.cholismoDefensePerHolders} deles.`] },
};

export const DOCTRINES: Readonly<Record<DoctrineId, Combo>> = Object.fromEntries(
  Object.values(SCHOOLS).map(school => {
    const spec = DOCTRINE_SPECS[school.doctrine];
    const tags = spec.scope === 'firstPillar' ? [...school.pillars[0].principles] : schoolTraits(school);
    return [school.doctrine, { name: spec.name, tags, effects: spec.effects(school) } satisfies Combo] as const;
  }),
) as unknown as Record<DoctrineId, Combo>;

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
  school.connections.forEach((id, index) => {
    const combo = CONNECTIONS[id];
    nodes.push({ id, kind: 'connection', name: combo.name, cost: CONNECTION_COST, pillars: PILLAR_PAIRS[index], tags: combo.tags, effects: combo.effects });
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
  guardiolaOutOfPositionBoost: 5,    // em tudo, por titular fora da posição natural
  guardiolaTeamPerOutOfPosition: 1,  // Passe e Visão ao XI por titular fora da posição natural
  kloppTeamPerStriker: 4,            // Ritmo e Físico ao XI por Goleador, Fominha ou Arrogante titular
  kloppStrikerBoost: 3,              // em tudo, nesses titulares
  mourinhoBacklinePerSoldier: 5,     // Defesa e Físico à defesa por Resiliente, Mártir ou Forasteiro titular
  mourinhoSoldierBoost: 3,           // em tudo, nesses titulares
  ancelottiBenchPush: 5,             // em tudo, a um titular do setor por reserva com característica especial
  ancelottiBenchPerTeamPoint: 3,     // +1 em tudo ao XI a cada 3 reservas com característica especial
  zidaneStarBoost: 3,                // em tudo, a titulares Ouro, Lendários e Imortais
  zidanePerStar: 2,                  // por Lendário ou Imortal titular além do próprio
  fergusonWinnerBoost: 3,            // em tudo, a Resiliente, Conquistador e Apostador titulares
  fergusonPerWinner: 1,              // em tudo ao XI inteiro, por carta com uma dessas características no elenco
  luisEnriquePerCreator: 6,          // Ritmo e Finalização a meias e atacantes por Garçom ou Padrinho titular
  luisEnriqueCreatorBoost: 4,        // em tudo, nesses titulares
  telePerMidfieldTrait: 3,           // em tudo aos meias por característica diferente entre os meias titulares
  teleAttackPerMidfieldTrait: 1,     // em tudo aos atacantes pela mesma contagem
  wengerHumbleBoost: 2,              // em tudo, a titulares Bronze e Prata
  wengerPerLevel: 2,                 // por nível de evolução deles
  simeonePerWarrior: 4,              // Defesa e Físico ao XI por Mártir, Forasteiro ou Frágil titular
  simeoneWarriorBoost: 3,            // em tudo, nesses titulares
} as const;
const S = COACH_SIGNATURE_VALUES;
export const COACH_SIGNATURES: readonly CoachSignature[] = [
  { coachId: 'guardiola', name: 'Jogo de Posição', tags: ['coringa', 'improvisador'], effect: `Titulares fora da posição natural (secundária ou deslocados) ganham +${S.guardiolaOutOfPositionBoost} em tudo, e o time inteiro ganha +${S.guardiolaTeamPerOutOfPosition} em Passe e Visão por titular assim.` },
  { coachId: 'klopp', name: 'Heavy Metal', tags: ['goleador', 'fominha', 'arrogante'], effect: `Cada Goleador, Fominha ou Arrogante titular dá +${S.kloppTeamPerStriker} em Ritmo e Físico ao time inteiro e ganha +${S.kloppStrikerBoost} em tudo.` },
  { coachId: 'mourinho', name: 'Nós Contra Eles', tags: ['resiliente', 'martir', 'forasteiro'], effect: `Cada Resiliente, Mártir ou Forasteiro titular dá +${S.mourinhoBacklinePerSoldier} em Defesa e Físico a goleiro e defensores e ganha +${S.mourinhoSoldierBoost} em tudo.` },
  { coachId: 'ancelotti', name: 'Concorrência Interna', tags: ['decimoHomem', 'colecionador'], effect: `Cada reserva com característica especial dá +${S.ancelottiBenchPush} em tudo a um titular do setor dela (Goleiro, Defesa, Meio ou Ataque), começando pelo de menor overall e passando ao seguinte, e recomeça quando todos já receberam. O time ganha ainda +1 em tudo a cada ${S.ancelottiBenchPerTeamPoint} reservas com característica especial.` },
  { coachId: 'zidane', name: 'Galácticos', tags: ['idolo', 'capitaoNato', 'arrogante'], effect: `Titulares Ouro, Lendários e Imortais ganham +${S.zidaneStarBoost} em tudo, mais +${S.zidanePerStar} por titular Lendário ou Imortal além deles.` },
  { coachId: 'ferguson', name: 'Cultura Vencedora', tags: ['resiliente', 'mercenario', 'apostador'], effect: `Cada Resiliente, Conquistador ou Apostador no elenco, contando os reservas, dá +${S.fergusonPerWinner} em tudo ao time inteiro. Os titulares com uma dessas características ganham ainda +${S.fergusonWinnerBoost} em tudo.` },
  { coachId: 'luis_enrique', name: 'Tridente', tags: ['garcom', 'padrinho'], effect: `Cada Garçom ou Padrinho titular dá +${S.luisEnriquePerCreator} em Ritmo e Finalização a meias e atacantes titulares e ganha +${S.luisEnriqueCreatorBoost} em tudo.` },
  { coachId: 'tele_santana', name: 'Futebol-Arte', tags: ['garcom', 'padrinho', 'mentor', 'coringa'], effect: `Os meias titulares ganham +${S.telePerMidfieldTrait} em tudo por característica especial diferente entre os meias titulares, e os atacantes titulares ganham +${S.teleAttackPerMidfieldTrait} por característica diferente.` },
  { coachId: 'arsene_wenger', name: 'Le Professeur', tags: ['prodigio', 'lapidador', 'humilde'], effect: `Titulares Bronze e Prata ganham +${S.wengerHumbleBoost} em tudo, mais +${S.wengerPerLevel} por nível de evolução que já alcançaram.` },
  { coachId: 'diego_simeone', name: 'Partido a Partido', tags: ['martir', 'forasteiro', 'fragil'], effect: `O time inteiro ganha +${S.simeonePerWarrior} em Defesa e Físico por Mártir, Forasteiro ou Frágil titular, e eles ganham +${S.simeoneWarriorBoost} em tudo.` },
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
    const replacement = currentSchool === 'formacao' ? 'p_linhagem' : currentSchool === 'posse' || currentSchool === 'verticalidade' ? 'p_sintonia' : undefined;
    // Princípio que a árvore deixou de ensinar (ex.: Humilde na Dinastia) sai sozinho, sem zerar o resto.
    const nodes = (replacement ? rawNodes.map(id => id === 'p_fazTudo' ? replacement : id) : rawNodes)
      .filter(id => typeof id !== 'string' || !principleKey(id) || !!schoolNode(currentSchool, id));
    const checked = validateMasteryAllocation(currentSchool, nodes);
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
  const retiredNode = Array.isArray(progress.nodes) && (progress.nodes.includes('p_fazTudo') && ['posse', 'formacao', 'verticalidade'].includes(currentSchool)
    || progress.nodes.some(id => typeof id === 'string' && !!principleKey(id) && !schoolNode(currentSchool, id)));
  if (progress.schoolId === currentSchool && !retiredNode) return progress;
  const legacySchool = LEGACY_COACH_SCHOOLS[coachId] ?? currentSchool;
  if (!retiredNode && !isSchoolId(progress.schoolId) && legacySchool === currentSchool && Array.isArray(progress.nodes)) {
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

/** Os pontos por partida e por vitória de uma competição personalizada (o jogo oficial usa PHILOSOPHY_POINTS). */
export interface PhilosophyRule { match: number; win: number }

/**
 * Points this match is worth before the format scale (draws and losses also count). `rule` só existe em competição
 * personalizada: a vitória vale `win` no total (não soma com a partida), como no padrão (1 por partida, 2 por vitória).
 */
export function philosophyMatchPoints(won: boolean, rule?: PhilosophyRule): number {
  const points = rule ?? PHILOSOPHY_POINTS;
  return won ? points.win : points.match;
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
