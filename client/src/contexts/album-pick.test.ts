// Modo Personalizado, "Escolher do Álbum": regras, encaixe por posição e o fluxo do solo até a revisão do elenco.
import { describe, expect, it } from 'vitest';
import { FORMATIONS, PLAYERS } from '@shared/game/gameData';
import {
  ALL_COACH_IDS, STANDARD_RULES, albumPickCandidates, albumPickComplete, albumPickFormations, autofillAlbumPick, canFillFormation, canFillSharedDraft, cloneRuleSet, createStandardRules,
  describeRuleSet, formationPlayable, normalizeRuleSet, placeAlbumCard, poolFor, validateRuleSet, type RuleSet,
} from '@shared/game/ruleset';
import { gameReducer } from './GameContext';
import { initialState } from './game/state';
import type { GameState } from './game/state';

/** Um Álbum de verdade: as cartas de maior nota, o bastante para qualquer formação. */
const BIG_ALBUM = PLAYERS.filter(p => p.overall >= 80).map(p => p.id);
const albumRules = (albumIds: string[] = BIG_ALBUM, patch: (rules: RuleSet) => void = () => undefined): RuleSet => {
  const rules = createStandardRules();
  rules.build.method = 'album';
  rules.pool.source = 'album';
  rules.pool.albumIds = albumIds;
  patch(rules);
  return rules;
};

describe('regras do modo Escolher do Álbum', () => {
  it('confere cartas distintas para formações diferentes na sala', () => {
    const rules = albumRules();
    const cards = poolFor(rules);
    expect(canFillSharedDraft(cards, ['4-3-3', '4-4-2'], 13)).toBe(true);
    const oneKeeper = cards.filter(card => card.position !== 'GK').concat(cards.find(card => card.position === 'GK')!);
    expect(canFillSharedDraft(oneKeeper, ['4-3-3', '4-4-2'], 13)).toBe(false);
    expect(canFillSharedDraft(cards, ['4-3-3', 'inexistente'], 13)).toBe(false);
  });

  it('calcula as formações do Álbum com o mesmo resultado da verificação individual', () => {
    for (const ids of [BIG_ALBUM, BIG_ALBUM.filter((_, index) => index % 3 === 0), BIG_ALBUM.slice(0, 20)]) {
      const rules = albumRules(ids);
      const cards = poolFor(rules);
      expect(albumPickFormations(rules)).toEqual(rules.build.formations.filter(id => canFillFormation(cards, id)));
    }
  });

  it('valida com um Álbum que cobre as formações e descreve o modo', () => {
    const rules = albumRules();
    expect(validateRuleSet(rules).errors).toHaveLength(0);
    expect(describeRuleSet(rules).lines.join(' ')).toContain('Você escolhe as 13 cartas do seu Álbum');
  });

  it('exige as cartas do Álbum e ignora o teto de modelos antigos', () => {
    const catalog = albumRules(BIG_ALBUM, r => { r.pool.source = 'catalog'; r.pool.albumIds = undefined; });
    expect(validateRuleSet(catalog).errors.map(e => e.path)).toContain('build.method');
    const capped = albumRules(BIG_ALBUM, r => { r.build.overallCap = 975; });
    expect(validateRuleSet(capped).rules.build.overallCap).toBe(0);
  });

  it('bloqueia quando o Álbum não monta nenhuma formação e avisa quando só monta algumas', () => {
    const noKeepers = BIG_ALBUM.filter(id => PLAYERS.find(p => p.id === id)!.position !== 'GK');
    expect(validateRuleSet(albumRules(noKeepers)).errors.map(e => e.path)).toContain('pool');
    expect(validateRuleSet(albumRules(BIG_ALBUM.slice(0, 6))).errors.map(e => e.path)).toContain('pool');
    // Sem cartas congeladas (modelo salvo) a conferência espera o jogo começar.
    const saved = albumRules(BIG_ALBUM);
    delete saved.pool.albumIds;
    expect(validateRuleSet(saved).errors).toHaveLength(0);
  });

  it('o modo gentil leva Escolher do Álbum para o Álbum e tira o teto de nota', () => {
    const old = cloneRuleSet(STANDARD_RULES);
    old.build.method = 'album';
    old.build.overallCap = 900;
    const { rules } = normalizeRuleSet(old);
    expect(rules.build.method).toBe('album');
    expect(rules.pool.source).toBe('album');
    expect(rules.build.overallCap).toBe(0);
  });

  it('só as formações que o Álbum monta ficam liberadas para escolher', () => {
    const rules = albumRules();
    const playable = albumPickFormations(rules);
    expect(playable.length).toBeGreaterThan(0);
    for (const id of playable) expect(formationPlayable(rules, id, playable)).toBe(true);
    const tiny = albumRules(BIG_ALBUM.filter(id => PLAYERS.find(player => player.id === id)?.position !== 'GK').slice(0, 20));
    expect(albumPickFormations(tiny)).toEqual([]);
    expect(formationPlayable(tiny, '4-3-3')).toBe(false);
    // Fora do modo, nada muda: vale só a liberação de sempre.
    expect(formationPlayable(null, '4-3-3')).toBe(true);
    expect(formationPlayable(createStandardRules(), '4-3-3')).toBe(true);
  });

  it('o emparelhamento enxerga uma carta que serve a várias posições', () => {
    const cards = poolFor(albumRules());
    expect(canFillFormation(cards, '4-3-3')).toBe(true);
    expect(canFillFormation(cards.slice(0, 12), '4-3-3')).toBe(false);
    expect(canFillFormation(cards.filter(c => c.position !== 'GK'), '4-3-3')).toBe(false);
  });
});

describe('escolher as cartas', () => {
  const rules = albumRules();
  const empty = Array(13).fill(undefined);
  const keeper = albumPickCandidates(rules, '4-3-3', 0, empty)[0];

  it('a vaga só aceita quem joga na posição, e o banco aceita qualquer carta', () => {
    expect(keeper.position).toBe('GK');
    const striker = PLAYERS.find(p => p.position === 'ST' && BIG_ALBUM.includes(p.id))!;
    expect(placeAlbumCard(rules, '4-3-3', empty, 0, striker.id)).toBeNull();
    expect(placeAlbumCard(rules, '4-3-3', empty, 0, keeper.id)?.[0]?.id).toBe(keeper.id);
    expect(placeAlbumCard(rules, '4-3-3', empty, 12, striker.id)?.[12]?.id).toBe(striker.id);
  });

  it('recusa carta que não está no Álbum e a mesma pessoa duas vezes', () => {
    const outside = PLAYERS.find(p => p.position === 'GK' && !BIG_ALBUM.includes(p.id))!;
    expect(placeAlbumCard(rules, '4-3-3', empty, 0, outside.id)).toBeNull();
    const placed = placeAlbumCard(rules, '4-3-3', empty, 11, keeper.id)!;
    expect(placeAlbumCard(rules, '4-3-3', placed, 12, keeper.id)).toBeNull();
    // Trocar a carta da própria vaga é permitido.
    expect(placeAlbumCard(rules, '4-3-3', placed, 11, keeper.id)?.[11]?.id).toBe(keeper.id);
  });

  it('as candidatas saem da melhor nota para a pior e não incluem quem já está em outra vaga', () => {
    const list = albumPickCandidates(rules, '4-3-3', 0, empty);
    expect(list.every((card, i) => i === 0 || list[i - 1].overall >= card.overall)).toBe(true);
    const placed = placeAlbumCard(rules, '4-3-3', empty, 11, keeper.id)!;
    expect(albumPickCandidates(rules, '4-3-3', 0, placed).some(card => card.id === keeper.id)).toBe(false);
  });

  it('completar preenche as 13 vagas com pessoas diferentes, cada uma na posição certa', () => {
    const filled = autofillAlbumPick(rules, '4-3-3', empty);
    expect(albumPickComplete(filled)).toBe(true);
    expect(new Set(filled.map(card => card!.basePlayerId ?? card!.id)).size).toBe(13);
    const roles = FORMATIONS.find(f => f.id === '4-3-3')!.positions.map(p => p.role);
    filled.slice(0, 11).forEach((card, i) => { if (roles[i] === 'GK') expect(card!.position).toBe('GK'); });
  });

  it('completar respeita o que a pessoa já escolheu', () => {
    const start = placeAlbumCard(rules, '4-3-3', empty, 0, keeper.id)!;
    expect(autofillAlbumPick(rules, '4-3-3', start)[0]?.id).toBe(keeper.id);
  });
});

describe('o solo, do início até o elenco', () => {
  const begin = (rules: RuleSet): GameState => {
    let state = gameReducer({ ...initialState, mode: 'solo', playerName: 'Teste' }, { type: 'SET_RULESET', rules });
    state = gameReducer(state, { type: 'SET_COACH', coachId: ALL_COACH_IDS[0] });
    state = gameReducer(state, { type: 'SET_FORMATION', formationId: albumPickFormations(rules)[0] });
    return gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: { [BIG_ALBUM[0]]: 3 }, albumPageBonusSnapshot: {} });
  };

  it('começa sem sorteio de opções, com as 13 vagas vazias', () => {
    const state = begin(albumRules());
    expect(state.phase).toBe('draft');
    expect(state.draftState).toBeNull();
    expect(state.draftedPlayers).toHaveLength(13);
    expect(state.draftedPlayers.every(card => !card)).toBe(true);
  });

  it('escolhe, troca, tira, completa e só confirma com as 13', () => {
    const rules = albumRules();
    let state = begin(rules);
    state = gameReducer(state, { type: 'ALBUM_PICK_CONFIRM' });
    expect(state.phase).toBe('draft');
    const keeper = albumPickCandidates(rules, state.selectedFormationId, 0, state.draftedPlayers)[0];
    state = gameReducer(state, { type: 'ALBUM_PICK_SET', slot: 0, playerId: keeper.id });
    expect(state.draftedPlayers[0]?.id).toBe(keeper.id);
    const striker = PLAYERS.find(p => p.position === 'ST' && BIG_ALBUM.includes(p.id))!;
    expect(gameReducer(state, { type: 'ALBUM_PICK_SET', slot: 0, playerId: striker.id })).toBe(state);
    state = gameReducer(state, { type: 'ALBUM_PICK_CLEAR', slot: 0 });
    expect(state.draftedPlayers[0]).toBeUndefined();
    state = gameReducer(state, { type: 'ALBUM_PICK_AUTOFILL' });
    expect(albumPickComplete(state.draftedPlayers)).toBe(true);
    state = gameReducer(state, { type: 'ALBUM_PICK_CONFIRM' });
    expect(state.phase).toBe('squad_review');
    expect(state.draftedPlayers.filter(Boolean)).toHaveLength(13);
  });

  it('as cartas escolhidas levam o nível do Álbum congelado no início', () => {
    const rules = albumRules();
    let state = begin(rules);
    state = gameReducer(state, { type: 'ALBUM_PICK_SET', slot: 12, playerId: BIG_ALBUM[0] });
    expect(state.draftedPlayers[12]?.competitionAlbumLevel).toBe(3);
  });

  it('as ações do modo não fazem nada no draft de sempre', () => {
    let state = gameReducer({ ...initialState, mode: 'solo', playerName: 'Teste' }, { type: 'SET_COACH', coachId: ALL_COACH_IDS[0] });
    state = gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
    expect(state.draftState).not.toBeNull();
    expect(gameReducer(state, { type: 'ALBUM_PICK_AUTOFILL' })).toBe(state);
    expect(gameReducer(state, { type: 'ALBUM_PICK_CONFIRM' })).toBe(state);
  });

  it('a formação que o Álbum não monta não pode ser escolhida', () => {
    const rules = albumRules(BIG_ALBUM.slice(0, 20));
    const state: GameState = { ...initialState, mode: 'solo', playerName: 'Teste', ruleSet: rules };
    expect(gameReducer(state, { type: 'SET_FORMATION', formationId: '4-4-2' })).toBe(state);
  });
});

it('permite selecionar no online as formações que o servidor calculou para o próprio Álbum', () => {
  const rules = albumRules();
  delete rules.pool.albumIds;
  const state = {
    ...initialState,
    mode: 'online',
    ruleSet: rules,
    socketId: 'me',
    onlinePlayers: [{ socketId: 'me', albumPlayableFormations: ['4-3-3'] }] as GameState['onlinePlayers'],
    selectedFormationId: '4-4-2',
  } as GameState;
  expect(gameReducer(state, { type: 'SET_FORMATION', formationId: '4-3-3' }).selectedFormationId).toBe('4-3-3');
  expect(gameReducer(state, { type: 'SET_FORMATION', formationId: '4-4-2' })).toBe(state);
});

describe('campanha salva cujas regras deixaram de valer', () => {
  it('segue no formato que já tinha e o aviso é reconhecível', async () => {
    const { RULES_RESET_NOTICE } = await import('@shared/game/ruleset');
    const { createCompetitionFormat } = await import('@shared/game/competition');
    const broken = createStandardRules();
    broken.pool.clubs = ['Real Madrid'];
    broken.pool.nations = ['Brasil'];
    broken.pool.rarities = ['immortal'];
    expect(normalizeRuleSet(broken).adjusted).toContain(RULES_RESET_NOTICE);
    const format = createCompetitionFormat('knockout');
    const saved = { ...initialState, mode: 'solo', phase: 'draft', ruleSet: broken, competitionFormat: format, draftedPlayers: [], soloCampaignId: 'x' } as GameState;
    const restored = gameReducer(initialState, { type: 'RESTORE_SOLO_CAMPAIGN', state: saved });
    expect(restored.competitionFormat.id).toBe('knockout');
    expect(restored.ruleSet).not.toBeNull();
  });
});
