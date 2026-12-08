// Modo Personalizado online: a sala guarda regras validadas, aplica-as e não grava nada na conta.
import { describe, expect, it, vi } from 'vitest';
import { albumPickDelayMs, createGameRuntime, draftTurnDelayMs, playerRules, registerSocketHandlers, runWithGameRuntime } from './handlers';
import { persistCompletedCompetition, persistEliminatedCompetition, persistInterruptedCompetition } from './competition-persistence';
import { recordOnlineEventCardStarts } from './event-card-progression';
import type { RealtimeEventHandler, RealtimeServer, RealtimeSocket } from './realtime';
import { PLAYERS } from '../shared/game/gameData';
import { draftSlotIndex } from '../shared/game/engine/draft';
import { DRAFT_NATION_GRACE_MS, DRAFT_REVEAL_SECONDS, squadDrawGraceMs } from '../shared/const';
import { canonicalClubName } from '../shared/game/crests';
import { generateBotTeam } from '../shared/game/engine/bots';
import { autofillAlbumPick, cloneRuleSet, createStandardRules, presetRules, maxHumansFor, poolFor, type RuleSet } from '../shared/game/ruleset';
import { createInitialClubProjects } from '../shared/game/clubProjects';
import { createRecruitmentOffer } from '../client/src/contexts/game/soloCampaign';

const rich = () => { const rules = presetRules('classico'); rules.economy.startingPoints = 1000; return rules; };

class FakeServer implements RealtimeServer {
  private connectionHandler: ((socket: RealtimeSocket) => void) | undefined;
  readonly sockets = { adapter: { rooms: new Map<string, Set<string>>() }, sockets: new Map<string, RealtimeSocket>() };
  on(_event: 'connection', handler: (socket: RealtimeSocket) => void) { this.connectionHandler = handler; }
  to(roomCode: string) {
    return { emit: (event: string, payload?: unknown) => { Array.from(this.sockets.adapter.rooms.get(roomCode) ?? []).forEach(id => this.sockets.sockets.get(id)?.emit(event, payload)); } };
  }
  connect(socket: FakeSocket) { this.sockets.sockets.set(socket.id, socket); this.connectionHandler?.(socket); }
  join(id: string, roomCode: string) { const m = this.sockets.adapter.rooms.get(roomCode) ?? new Set<string>(); m.add(id); this.sockets.adapter.rooms.set(roomCode, m); }
  leave(id: string, roomCode: string) { this.sockets.adapter.rooms.get(roomCode)?.delete(id); }
}
class FakeSocket implements RealtimeSocket {
  accountId?: string;
  readonly sent: Array<{ event: string; payload?: unknown }> = [];
  private readonly handlers = new Map<string, RealtimeEventHandler>();
  constructor(readonly id: string, private readonly server: FakeServer) {}
  on(event: string, handler: RealtimeEventHandler) { this.handlers.set(event, handler); }
  emit(event: string, payload?: unknown) { this.sent.push({ event, payload }); }
  join(roomCode: string) { this.server.join(this.id, roomCode); }
  leave(roomCode: string) { this.server.leave(this.id, roomCode); }
  receive(event: string, payload?: unknown) { this.handlers.get(event)?.(payload); }
}

function setup(accountId: string | null = 'usr_host') {
  const runtime = createGameRuntime({ roomCode: 'ABCD' });
  const server = new FakeServer();
  const host = new FakeSocket('socket-host', server);
  host.accountId = accountId ?? undefined;
  registerSocketHandlers(server);
  runWithGameRuntime(runtime, () => server.connect(host));
  const create = (ruleSet: unknown) => runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice', ruleSet }));
  const join = (name: string) => {
    const guest = new FakeSocket(`socket-${name}`, server);
    runWithGameRuntime(runtime, () => { server.connect(guest); guest.receive('join_room', { roomCode: 'ABCD', playerName: name, clientId: name.toLowerCase() }); });
    return guest;
  };
  const errors = (socket: FakeSocket) => socket.sent.filter(m => m.event === 'action_error' || m.event === 'error_message').map(m => JSON.stringify(m.payload));
  return { runtime, server, host, create, join, errors };
}

describe('sala personalizada', () => {
  it('ressorteia uma oferta antiga com mínimo inacessível sem sair do pool', () => {
    const { runtime, host, create } = setup();
    const rules = rich();
    rules.pool.maxOverall = 80;
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    const player = room.players[0];
    player.team = generateBotTeam('Teste FC', 0.7);
    player.team.clubProjects = createInitialClubProjects({ recruitment: 5 });
    const { options, offer } = createRecruitmentOffer(player.team, 4, 'round', 1, rules);
    player.reinforcementOptions = options;
    player.reinforcementOffer = { ...offer, minimumOverall: 85 };
    runWithGameRuntime(runtime, () => host.receive('reroll_reinforcement', { roomCode: 'ABCD' }));
    const allowed = new Set(poolFor(rules).map(card => card.id));
    expect(player.reinforcementOptions!.length).toBeGreaterThan(0);
    expect(player.reinforcementOptions!.every(card => allowed.has(card.id))).toBe(true);
    expect(player.reinforcementOffer?.minimumOverall).toBe(0);
    expect(player.reinforcementOffer?.rerollsUsed).toBe(1);
  });
  it('guarda as regras validadas, o formato próprio e os créditos e vetos iniciais', () => {
    const { runtime, create } = setup();
    const rules = rich();
    rules.build.vetoes = 7;
    rules.missionsEnabled = false;
    rules.tablePoints = { win: 5, draw: 2, loss: 1 };
    rules.format.rewards.points.win = 500;
    rules.format.rewards.points.goal = 40;
    rules.format.rewards.points.goalDifference = 25;
    rules.format.rewards.points.cleanSheet = 70;
    rules.format.rewards.knockoutPointsEnabled = false;
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    expect(room.ruleSet).toEqual(rules);
    expect(room.ruleSet?.missionsEnabled).toBe(false);
    expect(room.ruleSet?.tablePoints).toEqual({ win: 5, draw: 2, loss: 1 });
    expect(room.competitionFormat.rewards.points).toMatchObject({ win: 500, goal: 40, goalDifference: 25, cleanSheet: 70 });
    expect(room.competitionFormat.rewards.knockoutPointsEnabled).toBe(false);
    expect(room.players[0].points).toBe(1000);
    expect(room.players[0].vetoesLeft).toBe(7);
  });

  it('usa o tempo do modelo e protege a animação de país no prazo online', () => {
    const { runtime, create } = setup();
    const rules = rich();
    rules.build.draftSeconds = 75;
    rules.build.albumPickMinutes = 12;
    rules.build.draftStyle = 'nation';
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    const active = room.players[0].id;
    room.draftState.draftOrder = [active];
    room.draftState.turnIndex = 0;
    room.draftState.currentOptionsByPlayer[active] = PLAYERS.filter(card => card.nation === 'Brasil').slice(0, 3).map(card => ({ ...card, draftDrawNation: 'Brasil' }));
    expect(albumPickDelayMs(room.ruleSet)).toBe(12 * 60_000);
    expect(albumPickDelayMs(null)).toBe(5 * 60_000);
    expect(draftTurnDelayMs(room)).toBe(75000 + DRAFT_NATION_GRACE_MS);
    expect(draftTurnDelayMs(room, true)).toBe(75000 + DRAFT_NATION_GRACE_MS + DRAFT_REVEAL_SECONDS * 1000);
    room.draftState.currentOptionsByPlayer[active] = PLAYERS.filter(card => card.nation === 'Brasil').slice(0, 3);
    expect(draftTurnDelayMs(room)).toBe(75000);
    room.draftState.currentOptionsByPlayer[active] = [PLAYERS.find(card => card.nation === 'Brasil')!, PLAYERS.find(card => card.nation !== 'Brasil')!];
    expect(draftTurnDelayMs(room)).toBe(75000);
    room.ruleSet = null;
    expect(draftTurnDelayMs(room)).toBe(30000);
  });

  it('protege o tambor do clube e a cena do elenco sorteado do híbrido no prazo da primeira vez', () => {
    const { runtime, create } = setup();
    const rules = rich();
    rules.build.draftSeconds = 40;
    rules.build.draftStyle = 'club';
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    const active = room.players[0].id;
    const club = canonicalClubName(PLAYERS[0].club);
    room.draftState.draftOrder = [active];
    room.draftState.turnIndex = 0;
    room.draftState.firstRound = 1;
    room.draftState.currentOptionsByPlayer[active] = PLAYERS.filter(card => canonicalClubName(card.club) === club).slice(0, 3).map(card => ({ ...card, draftDrawClub: club }));
    expect(draftTurnDelayMs(room)).toBe(40000 + DRAFT_NATION_GRACE_MS);
    room.draftState.currentOptionsByPlayer[active] = PLAYERS.filter(card => canonicalClubName(card.club) === club).slice(0, 3);
    expect(draftTurnDelayMs(room)).toBe(40000);
    room.draftState.firstRound = 5;
    expect(draftTurnDelayMs(room)).toBe(40000 + squadDrawGraceMs(4, true));
    room.draftState.turnIndex = 1;
    expect(draftTurnDelayMs(room)).toBe(40000);
  });

  it('rejeita a abertura de item da loja desativado pelo anfitrião', () => {
    const { runtime, host, create } = setup();
    const rules = rich();
    rules.economy.shopItems = [];
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.players[0].team = generateBotTeam('Teste FC', 0.7);
    const points = room.players[0].points;
    runWithGameRuntime(runtime, () => host.receive('shop_open_pack', { roomCode: 'ABCD', position: 'ST' }));
    expect(room.players[0].points).toBe(points);
    expect(host.sent.some(message => message.event === 'action_error' && JSON.stringify(message.payload).includes('desligado'))).toBe(true);
  });

  it('rejeita uma missão enviada à sala com o mural desativado', () => {
    const { runtime, host, create } = setup();
    const rules = rich();
    rules.missionsEnabled = false;
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.players[0].team = generateBotTeam('Teste FC', 0.7);
    const missionId = room.players[0].missions!.boardIds[0];
    runWithGameRuntime(runtime, () => host.receive('accept_mission', { roomCode: 'ABCD', missionId }));
    expect(room.players[0].missions!.active).toEqual([]);
    expect(host.sent.some(message => message.event === 'action_error' && JSON.stringify(message.payload).includes('desligadas'))).toBe(true);
  });

  it('rejeita regras inválidas e quem não tem conta, sem criar a sala', () => {
    const bad = cloneRuleSet(createStandardRules());
    bad.build.vetoes = 101;
    const a = setup();
    a.create(bad);
    expect(a.runtime.rooms.has('ABCD')).toBe(false);
    expect(a.errors(a.host).join()).toMatch(/Vetos/);
    const guest = setup(null);
    guest.create(presetRules('copa'));
    expect(guest.runtime.rooms.has('ABCD')).toBe(false);
    expect(guest.errors(guest.host).join()).toMatch(/conta/);
  });

  it('a sala oficial segue sem regras, com 4 vetos e zero créditos', () => {
    const { runtime, create } = setup();
    create(undefined);
    const room = runtime.rooms.get('ABCD')!;
    expect(room.ruleSet ?? null).toBeNull();
    expect(room.players[0].vetoesLeft).toBe(4);
    expect(room.players[0].points).toBe(0);
  });

  it('convidados entram com os créditos e vetos das regras e a sala respeita o limite do formato', () => {
    const { runtime, create, join, errors } = setup();
    const rules = presetRules('relampago');
    rules.economy.startingPoints = 300;
    create(rules);
    const bruno = join('Bruno');
    const room = runtime.rooms.get('ABCD')!;
    expect(room.players[1].points).toBe(300);
    expect(room.players[1].vetoesLeft).toBe(rules.build.vetoes);
    const limit = maxHumansFor(rules);
    expect(limit).toBeLessThanOrEqual(rules.format.teamCount);
    for (let i = 0; i < 9; i++) join(`Extra${i}`);
    expect(room.players.length).toBeLessThanOrEqual(limit);
    expect(errors(bruno).length).toBe(0);
  });

  it('aceita o elenco sorteado, o híbrido, o Meu Álbum e o Escolher do Álbum na criação da sala', () => {
    for (const patch of [(r: RuleSet) => { r.build.method = 'random'; }, (r: RuleSet) => { r.build.method = 'hybrid'; }, (r: RuleSet) => { r.pool.source = 'album'; }, (r: RuleSet) => { r.build.method = 'album'; r.pool.source = 'album'; }]) {
      const { runtime, create } = setup();
      const rules = presetRules('classico');
      patch(rules);
      create(rules);
      expect(runtime.rooms.has('ABCD')).toBe(true);
    }
  });

  it('recusa técnico e formação fora da lista no início da sala, e aceita os liberados', () => {
    const { runtime, host, create, join, errors } = setup();
    const rules = presetRules('classico');
    rules.build.formations = ['4-4-2', '3-5-2'];
    rules.build.coaches = rules.build.coaches.slice(1, 6);
    create(rules);
    join('Bruno');
    runtime.rooms.get('ABCD')!.players.forEach(player => { player.connected = true; });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));
    expect(runtime.rooms.get('ABCD')!.phase).toBe('setup');
    const blockedCoach = rules.build.coaches.includes('guardiola') ? 'klopp' : 'guardiola';
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: blockedCoach, formationId: '4-4-2', teamName: 'Alice FC' }));
    expect(errors(host).join()).toMatch(/técnico/);
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: rules.build.coaches[0], formationId: '4-3-3', teamName: 'Alice FC' }));
    expect(errors(host).join()).toMatch(/formação/);
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: rules.build.coaches[0], formationId: '4-4-2', teamName: 'Alice FC' }));
    expect(runtime.rooms.get('ABCD')!.players[0].coachId).toBe(rules.build.coaches[0]);
  });

  it('o anfitrião muda as regras no lobby, e só ele, só no lobby e só com regras válidas', () => {
    const { runtime, host, create, join, errors } = setup();
    create(presetRules('classico'));
    const bruno = join('Bruno');
    const next = rich();
    next.build.vetoes = 9;
    runWithGameRuntime(runtime, () => bruno.receive('update_room_rules', { roomCode: 'ABCD', ruleSet: next }));
    expect(runtime.rooms.get('ABCD')!.ruleSet!.build.vetoes).toBe(4);
    expect(errors(bruno).join()).toMatch(/anfitrião/);
    runWithGameRuntime(runtime, () => host.receive('update_room_rules', { roomCode: 'ABCD', ruleSet: next }));
    const room = runtime.rooms.get('ABCD')!;
    expect(room.ruleSet).toEqual(next);
    expect(room.players.map(p => p.points)).toEqual([1000, 1000]);
    expect(room.players.map(p => p.vetoesLeft)).toEqual([9, 9]);
    const bad = presetRules('classico');
    bad.build.vetoes = 101;
    runWithGameRuntime(runtime, () => host.receive('update_room_rules', { roomCode: 'ABCD', ruleSet: bad }));
    expect(room.ruleSet!.build.vetoes).toBe(9);
    room.players.forEach(player => { player.connected = true; });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));
    runWithGameRuntime(runtime, () => host.receive('update_room_rules', { roomCode: 'ABCD', ruleSet: presetRules('copa') }));
    expect(room.ruleSet!.build.vetoes).toBe(9);
    expect(errors(host).join()).toMatch(/antes de a competição começar/);
  });

  it('no lobby, sem times nem contas, terminar, eliminar ou interromper não toca o banco', async () => {
    const { runtime, create } = setup();
    create(presetRules('copa'));
    const room = runtime.rooms.get('ABCD')!;
    const env = { DB: new Proxy({}, { get() { throw new Error('o banco não pode ser tocado'); } }) as unknown as D1Database };
    await persistCompletedCompetition(env, room);
    await persistEliminatedCompetition(env, room, 'player_0');
    await persistInterruptedCompetition(env, room);
    await recordOnlineEventCardStarts(env.DB, room);
  });
});

describe('sala: Álbum nunca entra', () => {
  it('mostra apenas ao dono a disponibilidade derivada do Álbum congelado', () => {
    const rules = rich();
    rules.pool.source = 'album';
    const { runtime, host, create, join } = setup();
    create(rules);
    const guest = join('Bruno');
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    const player = room.players[0];
    player.team = generateBotTeam('Teste FC', 0.7);
    const st = PLAYERS.find(card => card.position === 'ST' && card.overall >= 84 && !player.team!.players.some(owned => owned.id === card.id))!;
    player.albumOwnedIds = [st.id];
    player.playerPackOfferIds = { [st.rarity]: [st.id] };
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const snapshot = host.sent.filter(message => message.event === 'room_snapshot').at(-1)!.payload as any;
    const own = snapshot.roomState.players.find((item: any) => item.id === player.id);
    expect(own.shopAvailability.scoutPositions).toContain('ST');
    expect(own.shopAvailability.rerollRarities).not.toContain(st.rarity);
    expect(own.albumOwnedIds).toBeUndefined();
    runWithGameRuntime(runtime, () => guest.receive('sync_room', { roomCode: 'ABCD' }));
    const other = (guest.sent.filter(message => message.event === 'room_snapshot').at(-1)!.payload as any).roomState.players.find((item: any) => item.id === player.id);
    expect(other.shopAvailability).toBeUndefined();
    expect(other.albumOwnedIds).toBeUndefined();
    player.team.players.push(st as any);
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const updated = (host.sent.filter(message => message.event === 'room_snapshot').at(-1)!.payload as any).roomState.players.find((item: any) => item.id === player.id);
    expect(updated.shopAvailability.scoutPositions).not.toContain('ST');
  });

  it('não guarda cartas do Álbum nas regras da sala', () => {
    const withIds = rich();
    withIds.pool.albumIds = ['x', 'y'];
    const b = setup();
    b.create(withIds);
    expect(b.runtime.rooms.get('ABCD')?.ruleSet?.pool.albumIds).toBeUndefined();
  });
});

// ── Draft de verdade da sala, com as regras que usam o sorteio e o Álbum ──
const BIG_ALBUM = PLAYERS.filter(p => p.overall >= 72).map(p => p.id);
const half = (parity: number) => BIG_ALBUM.filter((_, index) => index % 2 === parity);

function startTwoPlayerRoom(rules: RuleSet, owned?: (index: number) => string[]) {
  const ctx = setup();
  ctx.create(rules);
  const guest = ctx.join('Bruno');
  const room = ctx.runtime.rooms.get('ABCD')!;
  room.players.forEach((player, index) => { player.connected = true; if (owned) player.albumOwnedIds = owned(index); });
  const run = (fn: () => void) => runWithGameRuntime(ctx.runtime, fn);
  run(() => ctx.host.receive('start_setup', { roomCode: 'ABCD' }));
  const socketOf = (playerId: string) => (room.players.find(p => p.id === playerId)!.socketId === 'socket-host' ? ctx.host : guest);
  const submit = (socket: FakeSocket, formationId = '4-3-3') => run(() => socket.receive('submit_setup', { roomCode: 'ABCD', coachId: rules.build.coaches[0], formationId, teamName: socket === ctx.host ? 'Time Alice' : 'Time Bruno' }));
  return { ...ctx, guest, room, run, submit, socketOf };
}

/** Joga o draft até o fim: cada um da vez escolhe a primeira opção. */
function finishDraft(ctx: ReturnType<typeof startTwoPlayerRoom>) {
  for (let guard = 0; guard < 60 && ctx.room.phase === 'draft'; guard += 1) {
    const ds = ctx.room.draftState;
    const active = ds.draftOrder[ds.turnIndex];
    const options = ds.currentOptionsByPlayer[active] ?? [];
    ctx.run(() => ctx.socketOf(active).receive('draft_pick', { roomCode: 'ABCD', playerId: options[0].id }));
  }
}

describe('sala: elenco sorteado e híbrido', () => {
  it('registra o país sorteado na oferta e não na carta escolhida', () => {
    const rules = presetRules('pais-sorteado');
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    const draft = ctx.room.draftState;
    const active = draft.draftOrder[draft.turnIndex];
    const card = draft.currentOptionsByPlayer[active][0];
    expect(card.draftDrawNation).toBe(card.nation);
    ctx.run(() => ctx.socketOf(active).receive('draft_pick', { roomCode: 'ABCD', playerId: card.id }));
    expect(ctx.room.players.find(player => player.id === active)!.draftedPlayers.find(player => player?.id === card.id)?.draftDrawNation).toBeUndefined();
  });
  it('devolve todos à escolha quando as formações não cabem no pool compartilhado', () => {
    const ctx = startTwoPlayerRoom(presetRules('classico'));
    ctx.submit(ctx.host);
    // Simula um pool esgotado ou inválido restaurado de uma sala antiga.
    ctx.room.ruleSet!.pool.rarities = [];
    ctx.submit(ctx.guest, '4-4-2');
    expect(ctx.room.phase).toBe('setup');
    expect(ctx.room.players.every(player => !player.ready)).toBe(true);
    expect(ctx.errors(ctx.host).join()).toContain('formações escolhidas');
    expect(ctx.errors(ctx.guest).join()).toContain('formações escolhidas');
  });

  it('não renova o prazo do jogador ativo ao reconectar outro participante', () => {
    const ctx = startTwoPlayerRoom(presetRules('classico'));
    const schedule = vi.fn();
    ctx.runtime.scheduler = { schedule, cancel: vi.fn() };
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.draftState.draftOrder[0]).toBe(ctx.room.players[0].id);
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(1);
    ctx.run(() => ctx.guest.receive('disconnect'));
    const replacement = new FakeSocket('socket-reconnected', ctx.server);
    ctx.run(() => { ctx.server.connect(replacement); replacement.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' }); });
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(1);
  });

  it('agenda o prazo do próximo jogador quando a desconexão avança o draft', () => {
    const ctx = startTwoPlayerRoom(presetRules('classico'));
    const schedule = vi.fn();
    ctx.runtime.scheduler = { schedule, cancel: vi.fn() };
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    ctx.run(() => ctx.host.receive('disconnect'));
    expect(ctx.room.draftState.turnIndex).toBe(1);
    expect(ctx.room.draftState.draftOrder[1]).toBe(ctx.room.players[1].id);
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(2);
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn').at(-1)?.[2]).toBe(draftTurnDelayMs(ctx.room, true));
  });

  it('refaz opções que deixaram de caber ao mover uma carta na vez do jogador', () => {
    const ctx = startTwoPlayerRoom(presetRules('classico'));
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    const draft = ctx.room.draftState;
    const player = ctx.room.players.find(item => item.id === draft.draftOrder[draft.turnIndex])!;
    const cards: (typeof PLAYERS[number] | undefined)[] = [...PLAYERS.slice(0, 11), undefined, undefined];
    const strikerSlot = 9;
    cards[strikerSlot] = undefined;
    player.draftedPlayers = cards;
    draft.currentOptionsByPlayer[player.id] = [PLAYERS.find(card => card.position === 'ST')!];
    const timer = draft.timerKey;
    const vetoes = player.vetoesLeft;
    ctx.run(() => ctx.socketOf(player.id).receive('swap_draft_players', { roomCode: 'ABCD', indexA: 0, indexB: strikerSlot }));
    expect(player.draftedPlayers[0]).toBeUndefined();
    expect(draft.currentOptionsByPlayer[player.id].length).toBeGreaterThan(0);
    expect(draft.currentOptionsByPlayer[player.id].every(card => draftSlotIndex(player.formationId, player.draftedPlayers, card) >= 0)).toBe(true);
    expect(player.vetoesLeft).toBe(vetoes);
    expect(draft.timerKey).toBe(timer);
  });

  it('o sorteado monta os dois elencos de 13 cartas, sem repetir carta, e vai direto à revisão', () => {
    const rules = presetRules('classico');
    rules.build.method = 'random';
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.phase).toBe('squad_review');
    const all = ctx.room.players.flatMap(p => p.draftedPlayers.filter(Boolean).map(card => card!.id));
    expect(all).toHaveLength(26);
    expect(new Set(all).size).toBe(26);
  });

  it('o híbrido sorteia as primeiras cartas e o draft segue só com o resto, até as 13', () => {
    const rules = presetRules('classico');
    rules.build.method = 'hybrid';
    rules.build.autoPicks = 6;
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.phase).toBe('draft');
    expect(ctx.room.players.every(p => p.draftedPlayers.filter(Boolean).length === 6)).toBe(true);
    expect(ctx.room.draftState.draftOrder).toHaveLength(14);
    expect(ctx.room.draftState.round).toBe(7);
    finishDraft(ctx);
    expect(ctx.room.phase).toBe('squad_review');
    expect(ctx.room.players.every(p => p.draftedPlayers.filter(Boolean).length === 13)).toBe(true);
  });
});

describe('sala: Meu Álbum e Escolher do Álbum', () => {
  it('mantém o prazo do Álbum após confirmação parcial e reconexão', () => {
    const rules = presetRules('classico');
    rules.build.method = 'album';
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, () => BIG_ALBUM);
    const schedule = vi.fn();
    const cancel = vi.fn();
    ctx.runtime.scheduler = { schedule, cancel };
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(1);
    const host = ctx.room.players[0];
    const ids = autofillAlbumPick(playerRules(ctx.room, host)!, host.formationId, Array(13).fill(undefined)).map(card => card!.id);
    ctx.run(() => ctx.host.receive('submit_album_squad', { roomCode: 'ABCD', playerIds: ids }));
    const replacement = new FakeSocket('socket-reconnected', ctx.server);
    ctx.run(() => { ctx.server.connect(replacement); replacement.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' }); });
    expect(ctx.room.phase).toBe('draft');
    expect(schedule.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(1);
    expect(cancel.mock.calls.filter(([kind]) => kind === 'draft_turn')).toHaveLength(1);
  });

  it('envia as formações possíveis somente ao dono do Álbum', () => {
    const rules = presetRules('classico');
    rules.build.method = 'album';
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, () => BIG_ALBUM);
    ctx.run(() => ctx.host.receive('sync_room', { roomCode: 'ABCD' }));
    const hostView = (ctx.host.sent.filter(message => message.event === 'room_snapshot').at(-1)!.payload as any).roomState;
    expect(hostView.players[0].albumPlayableFormations).toContain('4-3-3');
    expect(hostView.players[1].albumPlayableFormations).toBeUndefined();
    expect(hostView.players[0].albumOwnedIds).toBeUndefined();
    ctx.run(() => ctx.guest.receive('sync_room', { roomCode: 'ABCD' }));
    const guestView = (ctx.guest.sent.filter(message => message.event === 'room_snapshot').at(-1)!.payload as any).roomState;
    expect(guestView.players[0].albumPlayableFormations).toBeUndefined();
    expect(guestView.players[1].albumPlayableFormations).toContain('4-3-3');
  });

  it.each(['random', 'hybrid'] as const)('%s usa somente cartas próprias e distintas no sorteio do Álbum', method => {
    const rules = presetRules('classico');
    rules.pool.source = 'album';
    rules.build.method = method;
    rules.build.autoPicks = 6;
    const ctx = startTwoPlayerRoom(rules, index => index === 0 ? half(0) : half(1));
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    if (method === 'hybrid') finishDraft(ctx);
    expect(ctx.room.phase).toBe('squad_review');
    for (const [index, player] of ctx.room.players.entries()) {
      const ids = player.draftedPlayers.map(card => card?.id);
      expect(ids).toHaveLength(13);
      expect(new Set(ids).size).toBe(13);
      expect(ids.every(id => id && half(index).includes(id))).toBe(true);
    }
  });

  it('no Meu Álbum cada jogador só recebe opções das cartas que ele tem', () => {
    const rules = presetRules('classico');
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, index => (index === 0 ? BIG_ALBUM : half(1)));
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.phase).toBe('draft');
    finishDraft(ctx);
    expect(ctx.room.phase).toBe('squad_review');
    const [first, second] = ctx.room.players;
    expect(first.draftedPlayers.every(card => card && BIG_ALBUM.includes(card.id))).toBe(true);
    expect(second.draftedPlayers.every(card => card && half(1).includes(card.id))).toBe(true);
  });

  it('as regras do Álbum só começam com o Álbum de cada conta lido', () => {
    const rules = presetRules('classico');
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules);
    expect(ctx.room.phase).toBe('lobby');
    expect(ctx.errors(ctx.host).join()).toMatch(/jogo publicado/);
  });

  it('não inicia se o Álbum de um participante não atende às regras', () => {
    const rules = presetRules('classico');
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, index => index === 0 ? BIG_ALBUM : []);
    expect(ctx.room.phase).toBe('lobby');
    expect(ctx.errors(ctx.host).join()).toMatch(/Álbum de Bruno não atende/);
  });

  it('Escolher do Álbum: cada um manda o elenco, o servidor confere, e a sala segue quando todos mandam', () => {
    const rules = presetRules('classico');
    rules.build.method = 'album';
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, () => BIG_ALBUM);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.phase).toBe('draft');
    expect(ctx.room.draftState.draftOrder).toHaveLength(0);
    const [host, guest] = ctx.room.players;
    const squadFor = (player: typeof host) => autofillAlbumPick(playerRules(ctx.room, player)!, player.formationId, Array(13).fill(undefined)).map(card => card!.id);

    // Uma carta que não é do Álbum, ou que não joga na posição, é recusada.
    const bad = squadFor(host);
    bad[0] = PLAYERS.find(p => p.position === 'ST')!.id;
    ctx.run(() => ctx.host.receive('submit_album_squad', { roomCode: 'ABCD', playerIds: bad }));
    expect(ctx.errors(ctx.host).join()).toMatch(/Álbum/);
    expect(host.ready).toBe(false);

    ctx.run(() => ctx.host.receive('submit_album_squad', { roomCode: 'ABCD', playerIds: squadFor(host) }));
    expect(host.ready).toBe(true);
    expect(ctx.room.phase).toBe('draft');
    ctx.run(() => ctx.guest.receive('submit_album_squad', { roomCode: 'ABCD', playerIds: squadFor(guest) }));
    expect(ctx.room.phase).toBe('squad_review');
    expect(host.draftedPlayers.filter(Boolean)).toHaveLength(13);
    expect(guest.draftedPlayers.filter(Boolean)).toHaveLength(13);
  });

  it('Escolher do Álbum: quem caiu sem mandar o elenco fica com as melhores cartas dele', () => {
    const rules = presetRules('classico');
    rules.build.method = 'album';
    rules.pool.source = 'album';
    const ctx = startTwoPlayerRoom(rules, () => BIG_ALBUM);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    const [host, guest] = ctx.room.players;
    guest.connected = false;
    ctx.run(() => ctx.host.receive('submit_album_squad', { roomCode: 'ABCD', playerIds: autofillAlbumPick(playerRules(ctx.room, host)!, host.formationId, Array(13).fill(undefined)).map(card => card!.id) }));
    expect(ctx.room.phase).toBe('squad_review');
    expect(guest.draftedPlayers.filter(Boolean)).toHaveLength(13);
  });
});

describe('sala: configuração com quem caiu', () => {
  it('quem não mandou a configuração fica com técnico e formação liberados', () => {
    const rules = presetRules('classico');
    rules.build.formations = ['4-4-2', '3-5-2'];
    rules.build.coaches = rules.build.coaches.slice(1, 6);
    const ctx = startTwoPlayerRoom(rules);
    ctx.room.players[1].connected = false;
    ctx.submit(ctx.host, '4-4-2');
    expect(ctx.room.phase).toBe('draft');
    expect(rules.build.coaches).toContain(ctx.room.players[1].coachId);
    expect(rules.build.formations).toContain(ctx.room.players[1].formationId);
  });
});

describe('sala: reservas das regras', () => {
  for (const reserves of [0, 5]) {
    it(`com ${reserves} reservas o draft tem ${11 + reserves} rodadas por jogador e a revisão fecha o elenco`, () => {
      const rules = presetRules('classico');
      rules.build.reserves = reserves;
      const ctx = startTwoPlayerRoom(rules);
      ctx.submit(ctx.host);
      ctx.submit(ctx.guest);
      expect(ctx.room.phase).toBe('draft');
      expect(ctx.room.draftState.draftOrder).toHaveLength(2 * (11 + reserves));
      expect(ctx.room.players.every(p => p.draftedPlayers.length === 11 + reserves)).toBe(true);
      finishDraft(ctx);
      expect(ctx.room.phase).toBe('squad_review');
      expect(ctx.room.players.every(p => p.draftedPlayers.filter(Boolean).length === 11 + reserves)).toBe(true);
      // O servidor só aceita a revisão com o elenco completo do tamanho das regras.
      for (const player of ctx.room.players) {
        ctx.run(() => ctx.socketOf(player.id).receive('submit_squad_review', { roomCode: 'ABCD', draftedPlayers: player.draftedPlayers, captain: null, penaltyTaker: null, freeKickTaker: null, playStyle: 'balanced', formationId: player.formationId }));
      }
      expect(ctx.room.players.every(p => p.ready)).toBe(true);
    });
  }
});

describe('sala: leilão ao vivo', () => {
  it('disputa lotes por lance/passar, completa os elencos e segue para a revisão', () => {
    const rules = presetRules('leilao');
    rules.build.reserves = 0;
    rules.build.auctionBudget = 2500;
    rules.build.auctionSeconds = 10;
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    expect(ctx.room.phase).toBe('draft');
    expect(ctx.room.auctionState?.lot).not.toBeNull();
    expect(ctx.room.auctionState?.participants.every(p => p.budget === 2500 && p.squad.length === 11)).toBe(true);

    // Cada lote: quem ainda tem vaga dá o lance mínimo e o outro passa (arremate instantâneo).
    let guard = 0;
    while (ctx.room.phase === 'draft' && ctx.room.auctionState?.lot && guard++ < 80) {
      const lot = ctx.room.auctionState.lot;
      const buyer = ctx.room.auctionState.participants.find(p => p.squad.some(s => !s));
      const other = ctx.room.auctionState.participants.find(p => p.id !== buyer?.id);
      if (!buyer || !other) break;
      ctx.run(() => ctx.socketOf(buyer.id).receive('auction_bid', { roomCode: 'ABCD', amount: lot.minBid }));
      if (ctx.room.phase === 'draft' && ctx.room.auctionState?.lot?.index === lot.index) {
        ctx.run(() => ctx.socketOf(other.id).receive('auction_pass', { roomCode: 'ABCD' }));
      }
    }
    expect(ctx.room.phase).toBe('squad_review');
    expect(ctx.room.auctionState).toBeNull();
    expect(ctx.room.players.every(p => p.draftedPlayers.filter(Boolean).length === 11)).toBe(true);
  });

  it('fecha o leilão e completa o elenco de quem saiu quando só ele ainda tem vaga', () => {
    const rules = presetRules('leilao');
    rules.build.reserves = 0;
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    ctx.run(() => ctx.guest.receive('disconnect'));
    const hostId = ctx.room.players[0].id;
    let guard = 0;
    while (ctx.room.phase === 'draft' && ctx.room.auctionState?.lot && guard++ < 40) {
      ctx.run(() => ctx.socketOf(hostId).receive('auction_bid', { roomCode: 'ABCD', amount: ctx.room.auctionState!.lot!.minBid }));
    }
    expect(ctx.room.phase).toBe('squad_review');
    expect(ctx.room.auctionState).toBeNull();
    expect(ctx.room.players.every(p => p.draftedPlayers.filter(Boolean).length === 11)).toBe(true);
  });

  it('permite trocar jogadores de posição em tempo real durante o leilão via swap_draft_players', () => {
    const rules = presetRules('leilao');
    const ctx = startTwoPlayerRoom(rules);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    const hostId = ctx.room.players[0].id;
    const guestId = ctx.room.players[1].id;
    const lot = ctx.room.auctionState!.lot!;
    ctx.run(() => ctx.socketOf(hostId).receive('auction_bid', { roomCode: 'ABCD', amount: lot.minBid }));
    ctx.run(() => ctx.socketOf(guestId).receive('auction_pass', { roomCode: 'ABCD' }));
    const from = ctx.room.auctionState!.participants[0].squad.findIndex(Boolean);
    const cardId = ctx.room.auctionState!.participants[0].squad[from]!.id;
    ctx.run(() => ctx.socketOf(hostId).receive('swap_draft_players', { roomCode: 'ABCD', indexA: from, indexB: 11 }));
    expect(ctx.room.auctionState!.participants[0].squad[11]?.id).toBe(cardId);
    expect(ctx.room.auctionState!.participants[0].squad[from]).toBeNull();
  });

  it('respeita albumBonuses, chemistry, onlineMarket e onlineTrades desligados na sala', () => {
    const rules = presetRules('classico');
    rules.build.albumBonuses = false;
    rules.match.chemistry = false;
    rules.match.playerGrowth = false;
    rules.economy.onlineMarket = false;
    rules.economy.onlineTrades = false;
    const ctx = startTwoPlayerRoom(rules);
    expect(ctx.room.players.every(p => Object.keys(p.competitionAlbumLevelSnapshot ?? {}).length === 0)).toBe(true);
    ctx.submit(ctx.host);
    ctx.submit(ctx.guest);
    finishDraft(ctx);
    for (const player of ctx.room.players) {
      ctx.run(() => ctx.socketOf(player.id).receive('submit_squad_review', {
        roomCode: 'ABCD', draftedPlayers: player.draftedPlayers, captain: null, penaltyTaker: null, freeKickTaker: null,
        playStyle: 'balanced', formationId: player.formationId,
        competitionAlbumLevelSnapshot: { [player.draftedPlayers[0]!.id]: 5 },
      }));
    }
    expect(ctx.room.phase).toBe('league');
    expect(ctx.room.players.every(p => p.team?.chemistryDisabled === true && p.team.totalChemistry === 0)).toBe(true);
    expect(ctx.room.players.every(p => Object.keys(p.competitionAlbumLevelSnapshot ?? {}).length === 0)).toBe(true);
    ctx.run(() => ctx.host.receive('market_list', { roomCode: 'ABCD', playerId: ctx.room.players[0].team!.players[11].id, price: 100 }));
    ctx.run(() => ctx.host.receive('trade_invite', { roomCode: 'ABCD', toPlayerId: ctx.room.players[1].id }));
    expect(ctx.errors(ctx.host).some(e => e.includes('mercado entre jogadores está desligado'))).toBe(true);
    expect(ctx.errors(ctx.host).some(e => e.includes('trocas entre jogadores estão desligadas'))).toBe(true);
  });
});
