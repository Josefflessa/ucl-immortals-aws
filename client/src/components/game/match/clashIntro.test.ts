import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COACHES, FORMATIONS } from '@shared/game/gameData';
import { generateBotTeam } from '@shared/game/engine/bots';
import { getTeamEffectiveStats } from '@shared/game/gameEngine';
import { CLASH_SKINS, CLASH_SKIN_ORDER, DEFAULT_CLASH_SKIN } from '../../motion/clashSkins';
import { buildClashData, clashArtUrls, clashSide, clashSkinFor, clashSkinKeyOfTeam, clashStageLabel, clashTeamOverall } from './clashIntro';

describe('título da abertura', () => {
  it('liga: fase de liga e a rodada', () => {
    expect(clashStageLabel({ leagueRound: 3 })).toBe('FASE DE LIGA · RODADA 3');
  });
  it('mata-mata: o nome da fase, com ida e volta quando há duas partidas', () => {
    expect(clashStageLabel({ knockoutRound: 'quarters', leg: 1 })).toBe('QUARTAS DE FINAL · IDA');
    expect(clashStageLabel({ knockoutRound: 'semis', leg: 2 })).toBe('SEMIFINAL · VOLTA');
    expect(clashStageLabel({ knockoutRound: 'round16' })).toBe('OITAVAS DE FINAL');
    expect(clashStageLabel({ knockoutRound: 'playoffs', leg: 1 })).toBe('PLAYOFF · IDA');
  });
  it('final: só FINAL, mesmo sem ida e volta', () => {
    expect(clashStageLabel({ knockoutRound: 'final' })).toBe('FINAL');
  });
  it('sem fase conhecida, não inventa: PARTIDA', () => {
    expect(clashStageLabel({})).toBe('PARTIDA');
    expect(clashStageLabel({ leagueRound: 0 })).toBe('PARTIDA');
  });
});

describe('dados dos times', () => {
  const left = generateBotTeam('Seu time', 3);
  const right = generateBotTeam('Adversário', 3);

  it('o geral é a média do overall efetivo dos 11 titulares, a mesma conta da tela do time', () => {
    const effective = getTeamEffectiveStats(left);
    const expected = Math.round(left.players.slice(0, 11).reduce((sum, p) => sum + (effective[p.id]?.overall ?? p.overall), 0) / 11);
    expect(clashTeamOverall(left)).toBe(expected);
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThanOrEqual(150);
  });

  it('formação e técnico saem do catálogo, e o lado esquerdo é o primeiro time', () => {
    const data = buildClashData(left, right, 'FINAL');
    expect(data.stage).toBe('FINAL');
    expect(data.home.name).toBe('Seu time');
    expect(data.away.name).toBe('Adversário');
    expect(data.home.formation).toBe(FORMATIONS.find(f => f.id === left.formationId)?.name);
    expect(data.home.coach).toBe(COACHES.find(c => c.id === left.coachId)?.name);
    expect(clashSide(right).overall).toBe(clashTeamOverall(right));
  });
});

describe('skins da abertura', () => {
  it('todo mundo usa a padrão enquanto não existir o modo de obter e equipar', () => {
    expect(clashSkinFor('mine').key).toBe(DEFAULT_CLASH_SKIN);
    expect(clashSkinFor('theirs').key).toBe(DEFAULT_CLASH_SKIN);
  });

  it('a ordem de exibição lista só skins que existem, sem repetir', () => {
    expect(new Set(CLASH_SKIN_ORDER).size).toBe(CLASH_SKIN_ORDER.length);
    for (const key of CLASH_SKIN_ORDER) expect(CLASH_SKINS[key]?.key).toBe(key);
    expect(Object.keys(CLASH_SKINS).sort()).toEqual([...CLASH_SKIN_ORDER].sort());
  });

  it('toda arte de skin aponta para um arquivo que existe em client/public', () => {
    const missing: string[] = [];
    for (const skin of Object.values(CLASH_SKINS)) {
      for (const url of clashArtUrls(skin)) if (!existsSync(resolve(__dirname, '../../../../public', url.replace(/^\//, '')))) missing.push(`${skin.key}: ${url}`);
    }
    expect(missing).toEqual([]);
  });

  it('a padrão não carrega imagem, e as skins com arte pedem as 4 peças', () => {
    expect(clashArtUrls(CLASH_SKINS.classico)).toEqual([]);
    for (const key of CLASH_SKIN_ORDER.filter(k => k !== 'classico')) expect(clashArtUrls(CLASH_SKINS[key])).toHaveLength(4);
  });
});

describe('qual skin vale para cada lado', () => {
  it('o meu time usa a que a conta equipou, e um bot (ou outro time) usa a padrão', () => {
    expect(clashSkinKeyOfTeam({ id: 'eu' }, 'eu', 'valhalla')).toBe('valhalla');
    expect(clashSkinKeyOfTeam({ id: 'bot' }, 'eu', 'valhalla')).toBeUndefined();
    expect(clashSkinFor('theirs', clashSkinKeyOfTeam({ id: 'bot' }, 'eu', 'valhalla')).key).toBe(DEFAULT_CLASH_SKIN);
  });
  it('online, a skin congelada no time de cada jogador vale para o lado dele, mesmo para quem assiste', () => {
    expect(clashSkinKeyOfTeam({ id: 'a', clashSkinKey: 'neon' }, 'eu', 'valhalla')).toBe('neon');
    expect(clashSkinKeyOfTeam({ id: 'a', clashSkinKey: 'coliseu' }, undefined, null)).toBe('coliseu');
  });
  it('sem equipar nada, ou com uma chave que não existe mais, vale a padrão', () => {
    expect(clashSkinKeyOfTeam({ id: 'eu' }, 'eu', null)).toBeUndefined();
    expect(clashSkinFor('mine', 'skin-que-saiu').key).toBe(DEFAULT_CLASH_SKIN);
    expect(clashSkinFor('mine', 'atlantida').key).toBe('atlantida');
  });
});
