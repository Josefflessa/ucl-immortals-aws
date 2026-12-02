import { describe, expect, it } from 'vitest';
import { FORMATIONS } from './gameData';
import { CARD_FIELD_Y, PITCH_BOUNDS, cardFieldSpots, forbiddenBox, nearestValidSpot, cardFitScale, clampToReach, REACH, baseFormationId, buildFormationId, formationMoves, getFormation, inReach, roleAt, tooClose, tryMove, zoneOf } from './formationVariants';
import { formationProfile } from './engine/matchSim';
import { formationAllowed, type RuleSet } from './ruleset/types';


// 4-3-3 por vaga: 0 GK, 1 LB(15,75), 2 CB(38,78), 3 CB(62,78), 4 RB(85,75), 5 CM(25,55), 6 CDM(50,60), 7 CM(75,55), 8 LW(15,25), 9 ST(50,15), 10 RW(85,25).
describe('formação ajustada (Prancheta)', () => {
  it('a função sai da zona do campo e confere com a função de toda formação base', () => {
    for (const f of FORMATIONS) f.positions.forEach((position, i) => { if (i > 0) expect(roleAt(position.x, position.y), `${f.id} vaga ${i}`).toBe(position.role); });
    expect(roleAt(50, 12)).toBe('ST');
    expect(roleAt(10, 20)).toBe('LW');
    expect(roleAt(90, 36)).toBe('RM');
    expect(roleAt(50, 36)).toBe('CAM');
    expect(roleAt(50, 50)).toBe('CM');
    expect(roleAt(50, 62)).toBe('CDM');
    expect(roleAt(12, 80)).toBe('LB');
    expect(roleAt(50, 80)).toBe('CB');
    expect(zoneOf(10)).toBe(0);
    expect(zoneOf(80)).toBe(4);
  });

  it('formação base resolve igual a hoje e o perfil não muda', () => {
    for (const f of FORMATIONS) {
      expect(getFormation(f.id)).toBe(f);
      expect(baseFormationId(f.id)).toBe(f.id);
      expect(formationMoves(f.id)).toEqual({});
    }
    expect(formationProfile('4-3-3')).toEqual({ attack: 1, defense: 0, control: -1, cross: 0 });
  });

  it('monta o id canônico, arredonda e lê de volta os movimentos', () => {
    expect(buildFormationId('4-3-3', { 9: { x: 50, y: 15 } })).toBe('4-3-3'); // o ponto original não é ajuste
    const id = buildFormationId('4-3-3', { 8: { x: 15.4, y: 30.2 }, 7: { x: 72, y: 50 } });
    expect(id).toBe('4-3-3~7:7250,8:1530');
    expect(formationMoves(id)).toEqual({ 7: { x: 72, y: 50 }, 8: { x: 15, y: 30 } });
    expect(baseFormationId(id)).toBe('4-3-3');
  });

  it('mover um jogador muda função e posição, e mantém goleiro, resto, pedra-papel-tesoura e nome base', () => {
    const base = getFormation('4-3-3')!;
    const adjusted = getFormation('4-3-3~8:1530')!; // o ponta desce e vira meia aberto
    expect(adjusted.positions[8]).toEqual({ role: 'LM', x: 15, y: 30 });
    expect(adjusted.positions[0]).toEqual(base.positions[0]);
    expect(adjusted.positions.filter((_, i) => i !== 8)).toEqual(base.positions.filter((_, i) => i !== 8));
    expect(adjusted.counters).toEqual(base.counters);
    expect(adjusted.counteredBy).toEqual(base.counteredBy);
    expect(adjusted.name).toContain('4-3-3');
  });

  it('recusa ajuste inválido: goleiro, fora do campo, fora da área, sobreposto, ordem, repetição e id quebrado', () => {
    expect(getFormation('4-3-3~0:5050')).toBeUndefined(); // goleiro fixo
    expect(getFormation('4-3-3~11:5050')).toBeUndefined(); // vaga que não existe
    expect(getFormation('4-3-3~8:0536')).toBeUndefined(); // x fora do campo
    expect(getFormation('4-3-3~8:1599')).toBeUndefined(); // y fora do campo
    expect(getFormation('4-3-3~8:1560')).toBeUndefined(); // longe demais da posição original
    expect(getFormation('4-3-3~1:2264')).toBeUndefined(); // o lateral em cima do meia
    expect(getFormation('4-3-3~9:5015')).toBeUndefined(); // igual ao original: o id canônico é o da base
    expect(getFormation('4-3-3~9:5030,8:1536')).toBeUndefined(); // fora de ordem
    expect(getFormation('4-3-3~8:1530,8:1534')).toBeUndefined(); // vaga repetida
    expect(getFormation('4-3-3~8:153')).toBeUndefined();
    expect(getFormation('4-3-3~x:1536')).toBeUndefined();
    expect(getFormation('4-3-3~')).toBeUndefined();
    expect(getFormation('9-9-9~8:1536')).toBeUndefined();
    expect(getFormation('')).toBeUndefined();
    expect(getFormation(null)).toBeUndefined();
  });

  it('a área de movimento é uma elipse ao redor da posição original', () => {
    const origin = { x: 50, y: 50 };
    expect(inReach(origin, origin)).toBe(true);
    expect(inReach(origin, { x: 50 + REACH.rx, y: 50 })).toBe(true);
    expect(inReach(origin, { x: 50 + REACH.rx + 1, y: 50 })).toBe(false);
    expect(inReach(origin, { x: 50 + REACH.rx, y: 50 + REACH.ry })).toBe(false); // a quina do retângulo fica de fora
  });

  it('soltar longe demais encosta no limite do campo e da área, sempre dentro dos dois', () => {
    const origin = { x: 38, y: 78 };
    expect(clampToReach(origin, 38, 99)).toEqual({ x: 38, y: PITCH_BOUNDS.yMax }); // além da linha do goleiro: para no limite
    expect(clampToReach(origin, 50, 78)).toEqual({ x: 50, y: 78 }); // dentro: não mexe
    for (let n = 0; n < 500; n++) {
      const point = clampToReach(origin, Math.random() * 140 - 20, Math.random() * 140 - 20);
      expect(inReach(origin, point)).toBe(true);
      expect(point.x).toBeGreaterThanOrEqual(PITCH_BOUNDS.xMin); expect(point.x).toBeLessThanOrEqual(PITCH_BOUNDS.xMax);
      expect(point.y).toBeGreaterThanOrEqual(PITCH_BOUNDS.yMin); expect(point.y).toBeLessThanOrEqual(PITCH_BOUNDS.yMax);
    }
  });

  it('tryMove devolve o motivo e a função do ponto', () => {
    expect(tryMove('4-3-3', 8, 15, 30)).toMatchObject({ ok: true, role: 'LM', id: '4-3-3~8:1530' });
    expect(tryMove('4-3-3', 8, 15, 60)).toMatchObject({ ok: false, problem: 'area' });
    expect(tryMove('4-3-3', 8, 5, 25)).toMatchObject({ ok: false, problem: 'bounds' });
    expect(tryMove('4-3-3', 1, 22, 64)).toMatchObject({ ok: false, problem: 'overlap' }); // o lateral em cima do meia
    expect(tryMove('4-3-3', 9, 50, 15)).toMatchObject({ ok: true, id: '4-3-3' }); // voltar ao original
    const first = tryMove('4-3-3', 8, 15, 30);
    if (first.ok) expect(tryMove(first.id, 5, 15, 46)).toMatchObject({ ok: false, problem: 'overlap' }); // por cima do jogador já movido
  });

  it('permite retirar todos os atacantes sem sobrepor os jogadores', () => {
    // 4-3-3: os dois pontas e o centroavante recuam para meia e fica sem atacante
    const lw = tryMove('4-3-3', 8, 15, 30);
    expect(lw).toMatchObject({ ok: true, role: 'LM' });
    const rw = lw.ok ? tryMove(lw.id, 10, 85, 30) : lw;
    expect(rw).toMatchObject({ ok: true, role: 'RM' });
    if (rw.ok) expect(tryMove(rw.id, 9, 50, 30)).toMatchObject({ ok: true, role: 'CAM' });
  });

  it('permite subir o lateral quando já há apenas três defensores', () => {
    const leftBack = tryMove('4-3-3', 1, 10, 67);
    expect(leftBack.ok).toBe(true);
    if (leftBack.ok) expect(tryMove(leftBack.id, 4, 78, 67)).toMatchObject({ ok: true, role: 'CDM' });
  });

  it('espaço mínimo entre jogadores: 16 de lado ou 15 de altura (também do goleiro)', () => {
    expect(tooClose({ x: 30, y: 50 }, { x: 45, y: 50 })).toBe(true);
    expect(tooClose({ x: 30, y: 50 }, { x: 46, y: 50 })).toBe(false);
    expect(tooClose({ x: 30, y: 50 }, { x: 30, y: 64 })).toBe(true);
    expect(tooClose({ x: 30, y: 50 }, { x: 30, y: 65 })).toBe(false);
    expect(tooClose({ x: 50, y: 76 }, { x: 50, y: 92 }, true)).toBe(true); // o goleiro é desenhado em y 90: a 14 de altura
    expect(tooClose({ x: 50, y: 75 }, { x: 50, y: 92 }, true)).toBe(false); // a 15
  });

  it('encolhe as cartas só o necessário para nenhum corpo ficar por cima de outro', () => {
    const card = { w: 17, h: 16 };
    const base = getFormation('4-3-3')!.positions;
    expect(cardFitScale(base, [], card)).toBe(1); // formação sem ajuste: nada muda
    expect(cardFitScale([{ x: 50, y: 50 }, { x: 80, y: 50 }], [0], card)).toBe(1); // longe: não encolhe
    expect(cardFitScale([{ x: 50, y: 50 }, { x: 59, y: 50 }], [0], card)).toBeCloseTo(9 / 17); // lado a lado a 9: cabe a 53%
    expect(cardFitScale([{ x: 50, y: 50 }, { x: 50, y: 58 }], [0], card)).toBeCloseTo(0.5); // um sobre o outro a 8: precisaria de 50%
    expect(cardFitScale([{ x: 50, y: 50 }, { x: 50, y: 51 }], [0], card)).toBe(0.5); // nunca abaixo de 50%
    // todo ajuste aceito pela regra encolhe pouco, no pior caso perto de 70%
    let worst = 1;
    for (const f of FORMATIONS) for (let run = 0; run < 60; run++) {
      let id = f.id;
      for (let step = 0; step < 8; step++) {
        const slot = 1 + Math.floor(Math.random() * 10);
        const result = tryMove(id, slot, f.positions[slot].x + (Math.random() * 2 - 1) * REACH.rx, f.positions[slot].y + (Math.random() * 2 - 1) * REACH.ry);
        if (result.ok) id = result.id;
      }
      const adjusted = getFormation(id)!;
      worst = Math.min(worst, cardFitScale(cardFieldSpots(f.id, adjusted.positions), Object.keys(formationMoves(id)).map(Number), card));
    }
    expect(worst).toBeGreaterThanOrEqual(0.8); // e com a moldura (abaixo) também fica perto de 80%
  });

  it('no campo de cartas, quem não foi movido continua exatamente onde a formação base o desenha', () => {
    for (const f of FORMATIONS) {
      expect(cardFieldSpots(f.id, f.positions).map(spot => spot.y)).toEqual([...CARD_FIELD_Y[f.id]]); // a base usa a tabela do campo de cartas
      const moved = tryMove(f.id, 10, f.positions[10].x, f.positions[10].y + 4);
      if (!moved.ok) continue;
      const adjusted = getFormation(moved.id)!;
      const shown = cardFieldSpots(f.id, adjusted.positions);
      shown.forEach((spot, slot) => { if (slot !== 10) expect(spot).toEqual({ x: f.positions[slot].x, y: CARD_FIELD_Y[f.id][slot] }); });
    }
  });

  it('o zagueiro consegue descer até o limite do campo de cartas, medido onde ele é desenhado', () => {
    // 4-3-3: o zagueiro da esquerda (38, 78) é desenhado em 70 e o goleiro em 90: dá para descer até cerca de 83 no jogo
    const spot = nearestValidSpot('4-3-3', 2, 38, 95)!;
    expect(spot.y).toBeGreaterThanOrEqual(80);
    expect(tryMove('4-3-3', 2, spot.x, spot.y)).toMatchObject({ ok: true });
  });

  it('soltar num ponto proibido leva ao ponto permitido mais próximo, nunca a um inválido', () => {
    for (const f of FORMATIONS) for (let run = 0; run < 40; run++) {
      const slot = 1 + Math.floor(Math.random() * 10);
      const spot = nearestValidSpot(f.id, slot, Math.random() * 100, Math.random() * 100);
      expect(spot).not.toBeNull();
      expect(tryMove(f.id, slot, spot!.x, spot!.y).ok).toBe(true);
    }
    // soltar em cima de outro jogador: vai para o lado, longe o bastante
    const onTop = nearestValidSpot('4-3-3', 8, 50, 15)!; // em cima do centroavante
    expect(onTop).not.toEqual({ x: 50, y: 15 });
    expect(tryMove('4-3-3', 8, onTop.x, onTop.y).ok).toBe(true);
  });

  it('a caixa proibida vale no mesmo espaço da regra: dentro dela nenhum movimento é aceito, fora o jogador de baixo aceita', () => {
    const box = forbiddenBox('4-3-3', 2, 0)!; // zagueiro da esquerda perto do goleiro
    expect(box).not.toBeNull();
    const inside = tryMove('4-3-3', 2, 50, Math.round((box.y0 + box.y1) / 2));
    expect(inside.ok).toBe(false);
    expect(forbiddenBox('4-3-3', 0, 1)).toBeNull(); // o goleiro não se move
  });

  it('auditoria: milhares de movimentos aleatórios nunca sobrepõem nem saem da área', () => {
    let accepted = 0;
    for (const f of FORMATIONS) {
      for (let run = 0; run < 150; run++) {
        let id = f.id;
        for (let step = 0; step < 12; step++) {
          const slot = 1 + Math.floor(Math.random() * 10);
          const origin = f.positions[slot];
          const result = tryMove(id, slot, origin.x + (Math.random() * 2 - 1) * (REACH.rx + 4), origin.y + (Math.random() * 2 - 1) * (REACH.ry + 4));
          if (!result.ok) { expect(getFormation(id)).toBeDefined(); continue; }
          accepted++;
          id = result.id;
          const adjusted = getFormation(id)!;
          expect(adjusted.positions).toHaveLength(11);
          expect(adjusted.positions[0]).toEqual(f.positions[0]);
          const moves = formationMoves(id);
          for (let a = 1; a < 11; a++) {
            const p = adjusted.positions[a];
            expect(p.x).toBeGreaterThanOrEqual(PITCH_BOUNDS.xMin); expect(p.x).toBeLessThanOrEqual(PITCH_BOUNDS.xMax);
            expect(p.y).toBeGreaterThanOrEqual(PITCH_BOUNDS.yMin); expect(p.y).toBeLessThanOrEqual(PITCH_BOUNDS.yMax);
            expect(inReach(f.positions[a], p)).toBe(true);
          }
          for (const slotText of Object.keys(moves)) {
            const slot = Number(slotText);
            const shown = cardFieldSpots(f.id, adjusted.positions); // o espaço vale onde as cartas são desenhadas
            for (let other = 0; other < 11; other++) if (other !== slot) expect(tooClose(shown[slot], shown[other], other === 0)).toBe(false);
            expect(adjusted.positions[slot].role).toBe(roleAt(moves[slot].x, moves[slot].y));
          }
          expect(adjusted.positions.slice(1).every(p => p.role !== 'GK')).toBe(true);
          expect(buildFormationId(f.id, moves)).toBe(id); // o id lido de volta é o mesmo
        }
      }
    }
    expect(accepted).toBeGreaterThan(800);
  });

  it('o perfil reflete as funções atuais, inclusive além das formações básicas', () => {
    expect(formationProfile('4-3-3~8:1530').attack).toBeCloseTo(formationProfile('4-3-3').attack - 1); // o ponta vira meia aberto
    expect(formationProfile('4-3-3~9:4915')).toEqual(formationProfile('4-3-3')); // andar dentro da mesma zona não muda
    for (const f of FORMATIONS) for (let run = 0; run < 100; run++) {
      let id = f.id;
      for (let step = 0; step < 10; step++) {
        const slot = 1 + Math.floor(Math.random() * 10);
        const result = tryMove(id, slot, f.positions[slot].x + (Math.random() * 2 - 1) * REACH.rx, f.positions[slot].y + (Math.random() * 2 - 1) * REACH.ry);
        if (result.ok) id = result.id;
      }
      const p = formationProfile(id);
      const roles = getFormation(id)!.positions.map(position => position.role);
      const count = (list: string[]) => roles.filter(role => list.includes(role)).length;
      const bounded = (value: number) => Math.sign(value) * (Math.min(3, Math.abs(value)) + Math.max(0, Math.abs(value) - 3) * 0.5);
      expect(p).toEqual({ attack: bounded(count(['ST', 'LW', 'RW']) - 2), defense: bounded(count(['CB', 'LB', 'RB', 'LWB', 'RWB']) - 4), control: bounded(count(['CDM', 'CM', 'CAM', 'LM', 'RM']) - 4), cross: count(['LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'LWB', 'RWB']) - 4 });
    }
  });

  it('a regra de formações liberadas vale pela formação base', () => {
    const rules = { build: { formations: ['4-3-3'] } } as unknown as RuleSet;
    expect(formationAllowed(rules, '4-3-3~8:1530')).toBe(true);
    expect(formationAllowed(rules, '4-4-2~9:3534')).toBe(false);
  });
});

describe('formação ajustada na partida', () => {
  it('aceita dois ou nenhum defensor e uma formação sem atacante na partida', async () => {
    const { generateBotTeam, simulateMatch, rebuildTeamChemistry } = await import('./gameEngine');
    const { homeShape } = await import('./pitch/geometry');
    const { kickoffPositions } = await import('./pitch/flow');
    const { buildDangerTimeline } = await import('./pitch/plays');
    const { narrateDanger } = await import('./dangerNarration');
    const shapes = [
      '4-3-3~1:1067,4:7867',
      '3-4-3~1:2167,2:3767,3:6867,4:1243,5:3050,6:6049,8:1115,9:5311,10:7715',
      '4-3-3~8:1530,9:5030,10:8530',
    ];
    const roles = shapes.map(id => getFormation(id)!.positions.map(p => p.role));
    expect(roles[0].filter(r => ['CB', 'LB', 'RB'].includes(r))).toHaveLength(2);
    expect(roles[1].filter(r => ['CB', 'LB', 'RB'].includes(r))).toHaveLength(0);
    expect(roles[2].filter(r => ['ST', 'LW', 'RW'].includes(r))).toHaveLength(0);
    for (const id of shapes) {
      const team = rebuildTeamChemistry({ ...generateBotTeam('Casa', 0.8), formationId: id });
      const rival = generateBotTeam('Fora', 0.8);
      expect(homeShape(id)).toHaveLength(11);
      for (const [home, away] of [[team, rival], [rival, team]]) {
        const result = simulateMatch(home, away);
        expect(Number.isFinite(result.homeGoals + result.awayGoals)).toBe(true);
        const sides = { left: { teamId: home.id, playerIds: home.players.slice(0, 11).map(p => p.id), formationId: home.formationId }, right: { teamId: away.id, playerIds: away.players.slice(0, 11).map(p => p.id), formationId: away.formationId } };
        for (const event of result.events) {
          if (event.play?.defenderId && event.play?.goalkeeperId) {
            expect(event.play.defenderId).not.toBe(event.play.goalkeeperId);
          }
        }
        const event = result.events.find(e => e.play && e.type === 'goal');
        if (event) {
          const narrative = narrateDanger({ event, eventIndex: 0, homeTeam: home, awayTeam: away, fallbackGoalkeeperName: t => t.players[0].shortName });
          const attackSide = event.teamId === home.id ? 'left' : 'right';
          const timeline = buildDangerTimeline({ sides, attackSide, event, outcome: 'goal', prev: kickoffPositions(sides, attackSide), sentOff: new Set(), entry: 'cut', seed: 1, variant: narrative.variant, finish: narrative.finish });
          expect(timeline.cast.length).toBeGreaterThan(0);
        }
      }
    }
  });
  it('o motor, a química e a partida aceitam o id ajustado nas seis formações', async () => {
    const { generateBotTeam, simulateMatch, rebuildTeamChemistry } = await import('./gameEngine');
    for (const f of FORMATIONS) {
      const home = generateBotTeam('Casa', 0.8);
      const away = generateBotTeam('Fora', 0.8);
      let id = f.id;
      for (let slot = 1; slot < 11; slot++) {
        for (const [dx, dy] of [[0, -9], [0, 9], [-6, 0], [6, 0], [-6, -9], [6, -9], [6, 9], [-6, 9]]) {
          const result = tryMove(id, slot, f.positions[slot].x + dx, f.positions[slot].y + dy);
          if (result.ok) { id = result.id; break; }
        }
      }
      expect(id).not.toBe(f.id);
      const team = rebuildTeamChemistry({ ...home, formationId: id });
      expect(Number.isFinite(team.totalChemistry)).toBe(true);
      const result = simulateMatch(team, away, false);
      expect(result.homeGoals).toBeGreaterThanOrEqual(0);
      expect(result.awayGoals).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('formação ajustada no campo ao vivo', () => {
  it('o desenho da partida usa a posição nova só do jogador movido', async () => {
    const { homeShape } = await import('./pitch/geometry');
    const base = homeShape('4-3-3');
    const moved = homeShape('4-3-3~8:1530'); // o ponta esquerdo desce para meia aberto
    expect(moved[8]).not.toEqual(base[8]);
    expect(moved[8].x).toBeLessThan(base[8].x); // mais recuado: o x do campo ao vivo é a profundidade
    moved.forEach((point, index) => { if (index !== 8) expect(point).toEqual(base[index]); });
  });
});
