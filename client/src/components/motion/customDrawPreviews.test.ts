import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_UNIQUE_CARDS, POS_PT } from '@shared/game/gameData';
import { nationDrawDuration } from './NationDraw';
import { DRAFT_NATION_GRACE_MS, squadDrawGraceMs } from '@shared/const';
import { createStandardRules } from '@shared/game/ruleset';
import { RULES_DRAW_DURATION, RulesDrawPreview, SquadDrawPreview, makeSquadDrawPlan, rulesDrawCues, rulesDrawDuration, rulesDrawRows, squadDrawCues, squadDrawDuration, squadDrawCheckpoints, squadDrawProgress, stepLandAt } from './CustomDrawPreviews';

describe('prévias dos sorteios personalizados', () => {
  it('mantém o prazo online suficiente para a animação de país e seu encerramento', () => {
    expect(DRAFT_NATION_GRACE_MS).toBeGreaterThanOrEqual(nationDrawDuration('first') + 220);
    expect(DRAFT_NATION_GRACE_MS).toBeGreaterThanOrEqual(nationDrawDuration('next') + 220);
    expect(DRAFT_NATION_GRACE_MS).toBeGreaterThanOrEqual(nationDrawDuration('veto') + 220);
  });
  it('revela cada carta uma vez com ritmo constante e limpa o destaque ao concluir', () => {
    const steps = makeSquadDrawPlan(4);
    expect(steps[0].reveal).toBe(steps[2].reveal);
    expect(squadDrawProgress(0, 4)).toMatchObject({ completed: 0, done: false });
    expect(squadDrawProgress(stepLandAt(steps[0]) - 1, 4).displayed).toBe(0);
    expect(squadDrawProgress(stepLandAt(steps[0]), 4).displayed).toBe(1);
    expect(squadDrawProgress(squadDrawDuration(4), 4)).toMatchObject({ completed: 4, done: true });
    expect(squadDrawProgress(squadDrawDuration(18), 18)).toMatchObject({ completed: 18, done: true });
  });

  it('mantém o ritmo do draft e avança cada tambor e carta separadamente', () => {
    for (const group of ['nation', 'club'] as const) {
      const steps = makeSquadDrawPlan(3, group);
      expect(steps[0].start - steps[0].drumStart).toBe(nationDrawDuration('first'));
      expect(steps[1].start - steps[1].drumStart).toBe(nationDrawDuration('next'));
      const checkpoints = squadDrawCheckpoints(3, group);
      expect(checkpoints).toEqual(steps.flatMap(step => [step.start, step.end]));
      steps.forEach((step, i) => {
        expect(squadDrawProgress(step.start, 3, group)).toMatchObject({ current: i, completed: i });
        expect(squadDrawProgress(step.end, 3, group).completed).toBe(i + 1);
      });
      expect(squadDrawCheckpoints(3)).toEqual(makeSquadDrawPlan(3).map(step => step.end));
      expect(squadDrawCues(3, group).some(cue => cue.at < steps[0].start && cue.sound === 'confirm')).toBe(true);
      const player = ALL_UNIQUE_CARDS[0];
      const drum = renderToStaticMarkup(createElement(SquadDrawPreview, { t: steps[0].start - 500, players: [player], hybrid: false, group }));
      expect(drum).toContain(group === 'nation' ? player.nation : 'Clube da rodada');
    }
  });

  it('sincroniza sons e monta 6 linhas reais a partir de um RuleSet', () => {
    expect(squadDrawCues(3).map(c => c.sound)).toEqual(['select', 'tap', 'select', 'tap', 'select', 'confirm']);
    expect(rulesDrawCues(6).map(c => c.sound)).toEqual(['tap', 'tap', 'tap', 'tap', 'tap', 'confirm']);
    expect(RULES_DRAW_DURATION).toBe(rulesDrawDuration(6));

    const rules = createStandardRules();
    rules.build.method = 'hybrid';
    rules.build.autoPicks = 4;
    rules.build.reserves = 3;
    const rows = rulesDrawRows(rules);
    expect(rows.map(r => r.label)).toEqual(['Competição', 'Montagem', 'Cartas', 'Partidas', 'Créditos e clube', 'Adversários']);
    expect(rows[1].value).toContain('Híbrido');
    expect(rows[1].value).toContain('3 reservas');
    expect(rows[1].changed).toBeGreaterThan(0);
    expect(rows.every(r => r.value.length > 0)).toBe(true);
    const html = renderToStaticMarkup(createElement(RulesDrawPreview, { t: rulesDrawDuration(6), rows }));
    expect(html).toContain('CONFIGURAÇÃO PRONTA');
    expect(html).toContain('alterada');
    expect(html).toContain('Padrão');
  });

  it('o prazo do servidor cobre a cena do elenco, com ou sem tambor, para qualquer tamanho de elenco', () => {
    for (const cards of [1, 4, 13, 18]) {
      expect(squadDrawGraceMs(cards, false)).toBeGreaterThanOrEqual(squadDrawDuration(cards) + 220);
      for (const group of ['nation', 'club'] as const) expect(squadDrawGraceMs(cards, true)).toBeGreaterThanOrEqual(squadDrawDuration(cards, group) + 220);
    }
  });

  it('mostra contagem única, detalhes do jogador e conclui sem prender carta', () => {
    const player = ALL_UNIQUE_CARDS[0];
    const html = renderToStaticMarkup(createElement(SquadDrawPreview, { t: squadDrawDuration(1), players: [player], hybrid: false }));
    expect(html).toContain('1 de 1 cartas reveladas');
    expect(html).toContain(player.shortName);
    expect(html).toContain(POS_PT[player.position] ?? player.position);
    expect(html).not.toContain('CARTAS SORTEADAS');
    expect(html).not.toContain('custom-draw__hero');
  });
});
