import { describe, expect, it } from 'vitest';
import { generateBotTeam, stripVariant, type PlayerCard, type Team } from './gameEngine';
import { FORMATIONS } from './gameData';
import {
  COACH_SIGNATURES, CONNECTION_RULES, CONNECTIONS, DOCTRINES, SCHOOLS, schoolOf, schoolTraits,
  type CharacteristicKey, type MasteryNodeId, type SchoolId,
} from './coachMastery';
import { applyMasteryBoosts, type MasteryInput } from './engine/mastery';
import { seededRandom, withRandomSource } from './random';

// Calibração das Conexões, Doutrinas e Assinaturas. Mede, num elenco típico de cada filosofia, o
// total de "+N em tudo" que cada nó entrega ao time (um bônus em atributos soltos vale 1/8 de "tudo",
// pois há 8 atributos). As faixas são a hierarquia de projeto: Conexão < Doutrina e Assinatura.
// Elenco típico: 5 titulares com característica especial da filosofia (2, 2 e 1 por pilar), 3 reservas
// com característica especial e uma mistura de raridades com um Lendário no primeiro pilar.

const COACH_OF: Record<SchoolId, string> = {
  posse: 'guardiola', pressao: 'klopp', ferrolho: 'mourinho', galactica: 'zidane', gestao: 'ancelotti', formacao: 'arsene_wenger',
  dinastia: 'ferguson', verticalidade: 'luis_enrique', futebol_arte: 'tele_santana', cholismo: 'diego_simeone',
};
const ATTRIBUTES = 8;
const HOLDER_SLOTS = [1, 3, 5, 7, 9];
/** Titulares fora da posição natural no elenco típico (nenhum deles é titular da filosofia). */
const OUT_OF_POSITION_SLOTS = [2, 4, 6];
const RARITY_BY_SLOT = ['silver', 'legendary', 'gold', 'gold', 'silver', 'silver', 'bronze', 'gold', 'silver', 'bronze', 'gold'] as const;

function typicalSquad(schoolId: SchoolId, roles: readonly string[]): PlayerCard[] {
  const school = SCHOOLS[schoolId];
  const team: Team = withRandomSource(seededRandom(0xBA1A), () => generateBotTeam('Balanço FC', 0.7));
  const holderTraits: CharacteristicKey[] = [
    school.pillars[0].principles[0], school.pillars[0].principles[1],
    school.pillars[1].principles[0], school.pillars[1].principles[1],
    school.pillars[2].principles[0],
  ];
  const benchTraits: CharacteristicKey[] = [school.pillars[1].principles[2], school.pillars[2].principles[1], school.pillars[0].principles[2]];
  return team.players.map((player, index) => {
    const lineup = index < 11 ? { position: OUT_OF_POSITION_SLOTS.includes(index) ? (index === 0 ? roles[1] : roles[0]) : roles[index], secondaryPositions: [] as string[] } : {};
    const card = { ...stripVariant(player), ...lineup, rarity: index < 11 ? RARITY_BY_SLOT[index] : 'silver' } as PlayerCard;
    const holder = HOLDER_SLOTS.indexOf(index);
    if (holder >= 0) return { ...card, [holderTraits[holder]]: true, appearances: 6 } as PlayerCard;
    if (index >= 11 && index < 14) return { ...card, [benchTraits[index - 11]]: true } as PlayerCard;
    return index < 11 ? { ...card, appearances: 6 } as PlayerCard : card;
  });
}

function measure(schoolId: SchoolId, nodes: readonly MasteryNodeId[], signature?: string): number {
  const formation = FORMATIONS.find(item => item.id === '4-3-3')!;
  const roles = formation.positions.map(position => position.role);
  const players = typicalSquad(schoolId, roles);
  const input: MasteryInput = { nodes: new Set(nodes), signature, coachId: COACH_OF[schoolId], formationId: formation.id, credits: 0 };
  let total = 0;
  applyMasteryBoosts(players, roles, 100, input, (_id, source) => {
    total += source.flatAll + Object.values(source.perStat ?? {}).reduce((sum, value) => sum + (value ?? 0), 0) / ATTRIBUTES;
  });
  return total;
}

const schoolIds = Object.keys(SCHOOLS) as SchoolId[];
const connectionTotals = schoolIds.flatMap(id => SCHOOLS[id].connections.map(node => ({ school: id, node, total: measure(id, [node]) })));
const doctrineTotals = schoolIds.map(id => ({ school: id, node: SCHOOLS[id].doctrine, total: measure(id, [SCHOOLS[id].doctrine]) }));
const signatureTotals = COACH_SIGNATURES.map(signature => {
  const school = schoolOf(signature.coachId).id;
  return { school, node: signature.coachId, total: measure(school, [], signature.coachId) };
});

describe('coerência dos nós com os pilares', () => {
  it('toda Conexão cita só características dos dois pilares que ela liga, e todas elas', () => {
    for (const id of schoolIds) {
      const school = SCHOOLS[id];
      school.connections.forEach((connection, index) => {
        const rule = CONNECTION_RULES[connection];
        const pair = new Set([...rule.a.principles, ...rule.b.principles]);
        expect(new Set(CONNECTIONS[connection].tags)).toEqual(pair);
        expect(rule.schoolId).toBe(id);
        expect(index).toBeLessThan(3);
      });
    }
  });

  it('toda Doutrina cita só características ensinadas pela própria filosofia', () => {
    for (const id of schoolIds) {
      const school = SCHOOLS[id];
      const taught = new Set(schoolTraits(school));
      for (const tag of DOCTRINES[school.doctrine].tags) expect(taught.has(tag)).toBe(true);
    }
  });

  it('o texto de cada nó nomeia só características da própria filosofia', () => {
    const allLabels = ['Goleador', 'Fominha', 'Garçom', 'Padrinho', 'Arrogante', 'Midiático', 'Coringa', 'Faz-Tudo', 'Improvisador', 'Desenfreado', 'Poliglota', 'Forasteiro', 'Ídolo', 'Noé', 'Capitão Nato', 'Colecionador', 'Humilde', 'Agregador', 'Todos por um', 'Mártir', 'Prodígio', 'Resiliente', 'Frágil', 'Pipoqueiro', 'Lapidador', 'Mentor', 'Conquistador', 'Apostador', 'Estribado', 'Pechincheiro', 'Magnata'];
    for (const id of schoolIds) {
      const school = SCHOOLS[id];
      const taught = new Set(schoolTraits(school));
      const nodes = [...school.connections.map(node => CONNECTIONS[node]), DOCTRINES[school.doctrine]];
      for (const node of nodes) {
        const text = node.effects.join(' ');
        for (const tag of node.tags) expect(taught.has(tag)).toBe(true);
        for (const label of allLabels) {
          const isTaught = [...taught].some(key => key !== undefined && (CHARACTERISTIC_LABEL_OF[key] === label));
          if (!isTaught) expect(text, `${node.name} cita ${label}, que a filosofia ${school.name} não ensina`).not.toMatch(new RegExp(`\\b${label}\\b`));
        }
      }
    }
  });
});

const CHARACTERISTIC_LABEL_OF: Record<string, string> = {
  goleador: 'Goleador', fominha: 'Fominha', garcom: 'Garçom', padrinho: 'Padrinho', arrogante: 'Arrogante', midiatico: 'Midiático', coringa: 'Coringa',
  sintonia: 'Repetidor', linhagem: 'Embaixador', fazTudo: 'Faz-Tudo', improvisador: 'Improvisador', desenfreado: 'Desenfreado', poliglota: 'Poliglota', forasteiro: 'Forasteiro', idolo: 'Ídolo',
  noe: 'Noé', capitaoNato: 'Capitão Nato', decimoHomem: '12º Homem', colecionador: 'Colecionador', humilde: 'Humilde', agregador: 'Agregador',
  todosPorUm: 'Todos por um', martir: 'Mártir', prodigio: 'Prodígio', resiliente: 'Resiliente', fragil: 'Frágil', pipoqueiro: 'Pipoqueiro',
  lapidador: 'Lapidador', mentor: 'Mentor', mercenario: 'Conquistador', apostador: 'Apostador', estribado: 'Estribado', pechincheiro: 'Pechincheiro', magnata: 'Magnata',
};

describe('equilíbrio por filosofia (elenco típico)', () => {
  it('imprime a tabela de calibração', () => {
    if (!process.env.BALANCE_TABLE) return;
    const rows = [
      ...connectionTotals.map(row => ({ tipo: 'conexão', ...row, total: Math.round(row.total * 10) / 10 })),
      ...doctrineTotals.map(row => ({ tipo: 'doutrina', ...row, total: Math.round(row.total * 10) / 10 })),
      ...signatureTotals.map(row => ({ tipo: 'assinatura', ...row, total: Math.round(row.total * 10) / 10 })),
    ];
    console.table(rows);
  });

  it('as faixas de projeto valem em todas as filosofias', () => {
    for (const row of connectionTotals) expect(row.total, `conexão ${row.node}`).toBeGreaterThanOrEqual(10);
    for (const row of connectionTotals) expect(row.total, `conexão ${row.node}`).toBeLessThanOrEqual(22);
    for (const row of doctrineTotals) expect(row.total, `doutrina ${row.node}`).toBeGreaterThanOrEqual(20);
    for (const row of doctrineTotals) expect(row.total, `doutrina ${row.node}`).toBeLessThanOrEqual(34);
    for (const row of signatureTotals) expect(row.total, `assinatura ${row.node}`).toBeGreaterThanOrEqual(20);
    for (const row of signatureTotals) expect(row.total, `assinatura ${row.node}`).toBeLessThanOrEqual(32);
  });

  it('a Doutrina vale mais que qualquer Conexão da própria filosofia', () => {
    for (const doctrine of doctrineTotals) {
      const strongest = Math.max(...connectionTotals.filter(row => row.school === doctrine.school).map(row => row.total));
      expect(doctrine.total, doctrine.school).toBeGreaterThan(strongest);
    }
  });

  it('sem titulares da filosofia nenhum nó rende, e uma Conexão sem um dos pilares também não', () => {
    const school = SCHOOLS.posse;
    const roles = FORMATIONS.find(item => item.id === '4-3-3')!.positions.map(position => position.role);
    const bare = withRandomSource(seededRandom(0xBA1A), () => generateBotTeam('Vazio FC', 0.7)).players.map((player, index) => (
      { ...stripVariant(player), ...(index < 11 ? { position: roles[index], secondaryPositions: [] as string[] } : {}) } as PlayerCard));
    let total = 0;
    const run = (players: PlayerCard[], node: MasteryNodeId) => {
      total = 0;
      applyMasteryBoosts(players, roles, 100, { nodes: new Set([node]), coachId: 'guardiola' }, (_id, source) => { total += source.flatAll; });
      return total;
    };
    expect(run(bare, school.doctrine)).toBe(0);
    for (const node of school.connections) expect(run(bare, node)).toBe(0);
    // Só o pilar Criação em campo: a Ponte Terceiro Homem (Criação + Ocupação) não liga nada.
    const onlyCreation = bare.map((player, index) => (index === 3 || index === 5 ? { ...player, garcom: true } : player));
    expect(run(onlyCreation, 'terceiro_homem')).toBe(0);
  });
});
