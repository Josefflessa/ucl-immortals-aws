// Modo Personalizado online: a sala guarda regras validadas, aplica-as e não grava nada na conta.
import { describe, expect, it } from 'vitest';
import { createGameRuntime, playerRules, registerSocketHandlers, runWithGameRuntime } from './handlers';
import { persistCompletedCompetition, persistEliminatedCompetition, persistInterruptedCompetition } from './competition-persistence';
import { recordOnlineEventCardStarts } from './event-card-progression';
import type { RealtimeEventHandler, RealtimeServer, RealtimeSocket } from './realtime';
import { PLAYERS } from '../shared/game/gameData';
import { autofillAlbumPick, cloneRuleSet, createStandardRules, presetRules, maxHumansFor, type RuleSet } from '../shared/game/ruleset';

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
  it('guarda as regras validadas, o formato próprio e os créditos e vetos iniciais', () => {
    const { runtime, create } = setup();
    const rules = rich();
    rules.build.vetoes = 7;
    rules.format.rewards.points.win = 500;
    create(rules);
    const room = runtime.rooms.get('ABCD')!;
    expect(room.ruleSet).toEqual(rules);
    expect(room.competitionFormat.rewards.points.win).toBe(500);
    expect(room.players[0].points).toBe(1000);
    expect(room.players[0].vetoesLeft).toBe(7);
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
