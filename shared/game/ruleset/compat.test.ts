import { describe, expect, it } from 'vitest';
import { createStandardRules, describeRuleSections, idleProjects, inactiveTopics, isSurvival, lockedBuildMethods, lockedCardInfo, normalizeRuleSet, roomRuleIssue, setGameKind, validateRuleSet } from './index';

describe('compatibilidade entre regras', () => {
  it('a competição normal não esconde nada e serve para sala', () => {
    const rules = createStandardRules();
    expect(isSurvival(rules)).toBe(false);
    expect(inactiveTopics(rules)).toEqual({});
    expect(lockedBuildMethods(rules)).toEqual({});
    expect(idleProjects(rules)).toEqual({});
    expect(roomRuleIssue(rules)).toBeNull();
  });

  it('a Sobrevivência esconde o que não vale, bloqueia o leilão e não vai para sala', () => {
    const rules = setGameKind(createStandardRules(), 'survival');
    expect(isSurvival(rules)).toBe(true);
    expect(Object.keys(inactiveTopics(rules)).sort()).toEqual(['bets', 'format', 'matchCredits', 'missions', 'onlineEconomy', 'recruitment']);
    expect(lockedBuildMethods(rules).auction).toBeTruthy();
    expect(roomRuleIssue(rules)).toBeTruthy();
    expect(Object.keys(idleProjects(rules)).sort()).toEqual(['betting', 'missions', 'recruitment', 'supporters']);
    expect(validateRuleSet(rules).errors).toEqual([]);
  });

  it('ligar a Sobrevivência com leilão volta para o draft e desligar mantém o resto', () => {
    const auction = createStandardRules();
    auction.build.method = 'auction';
    const survival = setGameKind(auction, 'survival');
    expect(survival.build.method).toBe('draft');
    expect(setGameKind(survival, 'competition').survival).toBeUndefined();
    expect(setGameKind(survival, 'survival').survival).toEqual(survival.survival);
  });

  it('Sobrevivência com leilão é inválida, e um modelo antigo assim é corrigido', () => {
    const rules = setGameKind(createStandardRules(), 'survival');
    rules.build.method = 'auction';
    expect(validateRuleSet(rules).errors.map(error => error.path)).toContain('build.method');
    const fixed = normalizeRuleSet(rules);
    expect(fixed.rules.build.method).toBe('draft');
    expect(fixed.rules.survival?.enabled).toBe(true);
    expect(fixed.adjusted.length).toBe(1);
  });

  it('projetos ficam marcados quando o que eles ampliam está desligado', () => {
    const rules = createStandardRules();
    rules.match.injuries = 'off';
    rules.economy.bets = false;
    rules.missionsEnabled = false;
    rules.format.rewards.pointsEnabled = false;
    rules.format.rewards.reinforcement = 'off';
    expect(Object.keys(idleProjects(rules)).sort()).toEqual(['betting', 'medical', 'missions', 'recruitment', 'supporters']);
  });

  it('o resumo da Sobrevivência troca o formato pelas regras dela e tira créditos, palpites e recrutamento', () => {
    const sections = describeRuleSections(setGameKind(createStandardRules(), 'survival'));
    const format = sections.find(section => section.id === 'format')!;
    expect(format.title).toBe('Modo de jogo');
    expect(format.rows.map(row => row.label)).toEqual(['Modo', 'Vidas', 'Força dos bots por onda', 'Chefe a cada']);
    const labels = sections.find(section => section.id === 'economy')!.rows.map(row => row.label);
    for (const gone of ['Palpites', 'Créditos por partida', 'Recrutamento', 'Missões da competição', 'Mercado entre jogadores']) expect(labels).not.toContain(gone);
    expect(labels).toContain('Itens da loja');
  });
});

describe('esconder informações da carta', () => {
  const withHidden = (hiddenCardInfo: string[], patch: (rules: ReturnType<typeof createStandardRules>) => void = () => undefined) => {
    const rules = createStandardRules();
    rules.build.hiddenCardInfo = hiddenCardInfo as never;
    patch(rules);
    return rules;
  };

  it('o padrão não esconde nada e aceita qualquer combinação do que faz sentido', () => {
    expect(createStandardRules().build.hiddenCardInfo).toEqual([]);
    expect(validateRuleSet(withHidden(['overall', 'club', 'nation', 'rarity'])).errors).toEqual([]);
  });

  it('recusa chave desconhecida ou repetida', () => {
    expect(validateRuleSet(withHidden(['cor'])).errors.map(error => error.path)).toEqual(['build.hiddenCardInfo']);
    expect(validateRuleSet(withHidden(['club', 'club'])).errors.map(error => error.path)).toEqual(['build.hiddenCardInfo']);
  });

  it('trava o que o sorteio por país e por clube já anunciam, e o pool de um item só', () => {
    expect(lockedCardInfo(withHidden([], rules => { rules.build.draftStyle = 'nation'; }))).toHaveProperty('nation');
    expect(lockedCardInfo(withHidden([], rules => { rules.build.draftStyle = 'club'; }))).toHaveProperty('club');
    expect(lockedCardInfo(withHidden([], rules => { rules.pool.rarities = ['gold']; }))).toHaveProperty('rarity');
    expect(Object.keys(lockedCardInfo(withHidden([], rules => { rules.build.method = 'album'; })))).toHaveLength(5);
    expect(lockedCardInfo(withHidden([], rules => { rules.build.method = 'auction'; rules.build.draftStyle = 'nation'; }))).not.toHaveProperty('nation');
  });

  it('esconder o que já é anunciado é erro, e o modelo salvo assim é corrigido', () => {
    const rules = withHidden(['nation', 'overall'], r => { r.build.draftStyle = 'nation'; });
    expect(validateRuleSet(rules).errors.map(error => error.path)).toEqual(['build.hiddenCardInfo']);
    expect(normalizeRuleSet(JSON.parse(JSON.stringify(rules))).rules.build.hiddenCardInfo).toEqual(['overall']);
  });
});
