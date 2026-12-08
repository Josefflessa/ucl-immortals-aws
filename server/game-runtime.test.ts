import type { RoomPlayerProfile } from '../shared/profileAppearance.js';
import { describe, expect, it } from 'vitest';
import { createGameRuntime, hiddenResultsFor, registerSocketHandlers, seasonStatsForViewer, runGameTimer, runWithGameRuntime } from './handlers';
import type { RealtimeEventHandler, RealtimeServer, RealtimeSocket } from './realtime';
import { applyRoomPatch } from '../shared/room-sync';
import { TACTICS } from '../shared/game/gameData.js';
import { generateBotTeam } from '../shared/game/gameEngine.js';
import { normalizeRuleSet } from '../shared/game/ruleset/index.js';

class FakeServer implements RealtimeServer {
  private connectionHandler: ((socket: RealtimeSocket) => void) | undefined;
  readonly sockets = {
    adapter: { rooms: new Map<string, Set<string>>() },
    sockets: new Map<string, RealtimeSocket>(),
  };

  on(_event: 'connection', handler: (socket: RealtimeSocket) => void): void {
    this.connectionHandler = handler;
  }

  to(roomCode: string) {
    return {
      emit: (event: string, payload?: unknown) => {
        Array.from(this.sockets.adapter.rooms.get(roomCode) ?? []).forEach((socketId) => {
          this.sockets.sockets.get(socketId)?.emit(event, payload);
        });
      },
    };
  }

  connect(socket: FakeSocket): void {
    this.sockets.sockets.set(socket.id, socket);
    this.connectionHandler?.(socket);
  }

  join(socketId: string, roomCode: string): void {
    const members = this.sockets.adapter.rooms.get(roomCode) ?? new Set<string>();
    members.add(socketId);
    this.sockets.adapter.rooms.set(roomCode, members);
  }

  leave(socketId: string, roomCode: string): void {
    const members = this.sockets.adapter.rooms.get(roomCode);
    members?.delete(socketId);
    if (members?.size === 0) this.sockets.adapter.rooms.delete(roomCode);
  }
}

class FakeSocket implements RealtimeSocket {
  accountId?: string;
  profile?: RoomPlayerProfile;
  readonly sent: Array<{ event: string; payload?: unknown }> = [];
  private readonly handlers = new Map<string, RealtimeEventHandler>();

  constructor(readonly id: string, private readonly server: FakeServer) {}

  on(event: string, handler: RealtimeEventHandler): void {
    this.handlers.set(event, handler);
  }

  emit(event: string, payload?: unknown): void {
    this.sent.push({ event, payload });
  }

  join(roomCode: string): void {
    this.server.join(this.id, roomCode);
  }

  leave(roomCode: string): void {
    this.server.leave(this.id, roomCode);
  }

  receive(event: string, payload?: unknown): void {
    this.handlers.get(event)?.(payload);
  }
}

/** Rebuilds the latest room view a socket holds, exactly like the client does. */
function latestRoomView(socket: FakeSocket): any {
  let view: any = undefined;
  for (const message of socket.sent) {
    const payload = message.payload as any;
    if ((message.event === 'room_created' || message.event === 'joined_room') && payload?.roomState) view = payload.roomState;
    else if (message.event === 'room_snapshot') view = payload.roomState;
    else if (message.event === 'room_patch') view = applyRoomPatch(view, payload.patch);
  }
  return view;
}

describe('game runtime isolation', () => {
  it('broadcasts readiness and preserves it on the next full synchronization', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => {
      server.connect(host);
      host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' });
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 1;
    room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [] } as any;
    room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [] } as any;
    room.leagueFixtures = [{ round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b', played: false }] as any;
    host.sent.length = 0;
    guest.sent.length = 0;
    runWithGameRuntime(runtime, () => host.receive('player_ready', { roomCode: 'ABCD', commandId: 'ready-1' }));
    expect(room.readyPlayers).toEqual([room.players[0].id]);
    expect(guest.sent.at(-1)).toMatchObject({ event: 'ready_state_updated', payload: { readyPlayers: [room.players[0].id] } });
    expect(guest.sent.some(message => message.event === 'room_patch' || message.event === 'room_snapshot')).toBe(false);
    expect(host.sent).toContainEqual(expect.objectContaining({ event: 'command_ack', payload: expect.objectContaining({ commandId: 'ready-1', status: 'applied' }) }));
    runWithGameRuntime(runtime, () => host.receive('player_ready', { roomCode: 'ABCD', commandId: 'ready-1' }));
    expect(host.sent.at(-1)).toMatchObject({ event: 'command_ack', payload: { commandId: 'ready-1', status: 'already_applied' } });
    runWithGameRuntime(runtime, () => guest.receive('sync_room', { roomCode: 'ABCD' }));
    expect(latestRoomView(guest).readyPlayers).toEqual([room.players[0].id]);
    runWithGameRuntime(runtime, () => host.receive('player_unready', { roomCode: 'ABCD' }));
    expect(guest.sent.at(-1)).toMatchObject({ event: 'ready_state_updated', payload: { readyPlayers: [] } });
  });
  it('keeps Durable Object room state isolated while reusing the server rules', () => {
    const runtimeA = createGameRuntime({ roomCode: 'ABCD' });
    const runtimeB = createGameRuntime({ roomCode: 'WXYZ' });
    const serverA = new FakeServer();
    const serverB = new FakeServer();
    const hostA = new FakeSocket('socket-a', serverA);
    const hostB = new FakeSocket('socket-b', serverB);

    registerSocketHandlers(serverA);
    registerSocketHandlers(serverB);
    runWithGameRuntime(runtimeA, () => serverA.connect(hostA));
    runWithGameRuntime(runtimeB, () => serverB.connect(hostB));

    runWithGameRuntime(runtimeA, () => hostA.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtimeB, () => hostB.receive('create_room', {
      roomCode: 'WXYZ', creatorName: 'Bruno', difficulty: 'gold', clientId: 'bruno',
    }));

    expect(runtimeA.rooms.get('ABCD')?.players[0].name).toBe('Alice');
    expect(runtimeB.rooms.get('WXYZ')?.players[0].name).toBe('Bruno');
    expect(runtimeA.rooms.has('WXYZ')).toBe(false);
    expect(runtimeB.rooms.has('ABCD')).toBe(false);
    expect(hostA.sent.find(message => message.event === 'room_created')).toBeTruthy();
    expect(hostB.sent.find(message => message.event === 'room_created')).toBeTruthy();
  });

  it('publishes a newer authoritative revision when a player joins', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    expect(runtime.rooms.get('ABCD')?.stateRevision).toBe(1);

    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    expect(runtime.rooms.get('ABCD')?.stateRevision).toBe(2);
    const joined = guest.sent.find(message => message.event === 'joined_room');
    expect((joined?.payload as any)?.roomState.stateRevision).toBe(2);
  });

  it('does not expose another player\'s reconnection credential or private state', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice-secret',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno-secret' });
    });

    const guestViewAtHost = latestRoomView(host);
    const guestInHostView = guestViewAtHost.players.find((player: any) => player.name === 'Bruno');
    expect(guestInHostView.clientId).toBeUndefined();
    expect(guestInHostView.bets).toEqual([]);
    expect(guestInHostView.pendingPack).toBeNull();

    const joinedPayload = guest.sent.find(message => message.event === 'joined_room')?.payload as any;
    const ownView = joinedPayload.roomState.players.find((player: any) => player.name === 'Bruno');
    expect(ownView.clientId).toBe('bruno-secret');

    const room = runtime.rooms.get('ABCD')!;
    room.players[0].accountId = 'private-account';
    room.players[0].albumOwnedIds = ['private-card'];
    room.players[0].competitionAlbumLevelSnapshot = { 'private-card': 5 };
    room.players[0].competitionAlbumPageBonusSnapshot = { 'private-card': 3 };
    room.players[0].competitionFrameSetSnapshot = { 'private-card': true };
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const ownAfterSync = latestRoomView(host).players[0];
    expect(ownAfterSync.accountId).toBeUndefined();
    expect(ownAfterSync.albumOwnedIds).toBeUndefined();
    expect(ownAfterSync.competitionAlbumLevelSnapshot).toBeUndefined();
    expect(ownAfterSync.competitionAlbumPageBonusSnapshot).toBeUndefined();
    expect(ownAfterSync.competitionFrameSetSnapshot).toBeUndefined();
    expect(room.players[0].competitionAlbumLevelSnapshot).toEqual({ 'private-card': 5 });
  });

  it('shows the public look of each account (avatar, frame, name style) to the other players, never to guests', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    const profile = { avatarKey: 'default-1', avatarUrl: null, avatarBackgroundKey: 'ocean', avatarFrameKey: 'genese', nameStyleKey: null };
    host.accountId = 'usr_host';
    host.profile = profile;
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    const joined = guest.sent.find(message => message.event === 'joined_room')?.payload as any;
    const hostInGuestView = joined.roomState.players.find((player: any) => player.name === 'Alice');
    const guestInGuestView = joined.roomState.players.find((player: any) => player.name === 'Bruno');
    expect(hostInGuestView.profile).toEqual(profile);
    expect(hostInGuestView.accountId).toBeUndefined();
    expect(guestInGuestView.profile).toBeUndefined();
  });

  it('rejects empty or oversized player names before creating a room', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const socket = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(socket));

    runWithGameRuntime(runtime, () => socket.receive('create_room', {
      roomCode: 'ABCD', creatorName: '   ', difficulty: 'gold', clientId: 'alice',
    }));
    expect(runtime.rooms.size).toBe(0);
    expect(socket.sent.find(message => message.event === 'action_error')).toBeTruthy();
  });

  it('uses the room watchdog when a transport close event is lost', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));

    // Simulate the transport disappearing without invoking socket.disconnect.
    server.sockets.sockets.delete(host.id);
    runGameTimer(server, runtime, 'room_watchdog', 'ABCD');

    expect(runtime.rooms.get('ABCD')?.players[0].connected).toBe(false);
    expect(runtime.cleanupTimers.has('ABCD')).toBe(true);

    runGameTimer(server, runtime, 'room_cleanup', 'ABCD');
    expect(runtime.rooms.has('ABCD')).toBe(false);
  });

  it('applies a command only once when the client retries after a lost response', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));

    const commandId = 'setup-command-1';
    runWithGameRuntime(runtime, () => host.receive('submit_setup', {
      roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', commandId,
    }));
    runWithGameRuntime(runtime, () => host.receive('submit_setup', {
      roomCode: 'ABCD', coachId: 'klopp', formationId: '4-2-3-1', commandId,
    }));

    const room = runtime.rooms.get('ABCD')!;
    expect(room.players[0].coachId).toBe('guardiola');
    expect(room.players[0].formationId).toBe('4-3-3');
    expect(room.commandReceipts).toHaveLength(1);
    expect(host.sent.some(message => (
      message.event === 'command_ack'
      && (message.payload as any)?.commandId === commandId
      && (message.payload as any)?.status === 'already_applied'
    ))).toBe(true);

    const guestView = latestRoomView(guest);
    expect(guestView.commandReceipts).toBeUndefined();
    expect(guestView.lastCheckpoint).toBeUndefined();
  });

  it('turns the lobby name into the team name when the setup is sent, keeping names unique and tidy', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));
    const room = runtime.rooms.get('ABCD')!;
    // In the lobby they are who they are.
    expect(room.players.map(player => player.name)).toEqual(['Alice', 'Bruno']);

    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', teamName: '  Real   Madrid '+String.fromCharCode(10)+' Lendário  ' }));
    runWithGameRuntime(runtime, () => guest.receive('submit_setup', { roomCode: 'ABCD', coachId: 'klopp', formationId: '4-2-3-1', teamName: 'real madrid lendário' }));
    // Tidied, then the second one gets a number instead of clashing.
    expect(room.players[0].name).toBe('Real Madrid Lendário');
    expect(room.players[1].name).toBe('real madrid lendár 2');
  });

  it('takes the equipped pitch the client reports only when the account owns it', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    host.profile = { avatarKey: 'default-1', avatarUrl: null, avatarBackgroundKey: 'ocean', avatarFrameKey: null, nameStyleKey: null, pitchKey: 'classic', ownedPitchKeys: ['winter'] };
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));
    const room = runtime.rooms.get('ABCD')!;

    // A pitch the account does not own is ignored: the room keeps the one it read from the profile and the setup goes on.
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', pitchKey: 'varzea' }));
    expect(room.players[0].ready).toBe(true);
    expect(room.players[0].profile?.pitchKey).toBe('classic');

    // A malformed value is refused, and the player is not ready.
    room.players[0].ready = false;
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', pitchKey: 7 }));
    expect(room.players[0].ready).toBe(false);
    expect(host.sent.some(message => message.event === 'action_error' && String((message.payload as any)?.message).includes('Gramado'))).toBe(true);

    // An owned (equipped) one becomes this competition's pitch.
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', pitchKey: 'winter' }));
    expect(room.players[0].ready).toBe(true);
    expect(room.players[0].profile?.pitchKey).toBe('winter');
  });

  it('rejects a team name that is too short and keeps the lobby name', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    runWithGameRuntime(runtime, () => host.receive('start_setup', { roomCode: 'ABCD' }));
    runWithGameRuntime(runtime, () => host.receive('submit_setup', { roomCode: 'ABCD', coachId: 'guardiola', formationId: '4-3-3', teamName: ' x ' }));
    const room = runtime.rooms.get('ABCD')!;
    expect(room.players[0].name).toBe('Alice');
    expect(room.players[0].ready).toBe(false);
    expect(host.sent.some(message => message.event === 'action_error')).toBe(true);
  });

  it('rejects a queued command from the previous match after a room restart', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));

    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'legendary', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => host.receive('restart_room', {
      roomCode: 'ABCD', commandId: 'restart-1', roomEpoch: 1,
    }));
    expect(runtime.rooms.get('ABCD')?.roomEpoch).toBe(2);
    // A restart keeps the difficulty the room was created with (it used to fall back to Ouro).
    expect(runtime.rooms.get('ABCD')?.difficulty).toBe('legendary');

    runWithGameRuntime(runtime, () => host.receive('start_setup', {
      roomCode: 'ABCD', commandId: 'old-start', roomEpoch: 1,
    }));

    expect(runtime.rooms.get('ABCD')?.phase).toBe('lobby');
    expect(host.sent.some(message => (
      message.event === 'command_ack'
      && (message.payload as any)?.commandId === 'old-start'
      && (message.payload as any)?.reason === 'stale_room_epoch'
    ))).toBe(true);
  });

  it('transfers the host immediately when the current host leaves the lobby', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    runWithGameRuntime(runtime, () => host.receive('leave_room', {
      roomCode: 'ABCD', commandId: 'leave-lobby-1', roomEpoch: 1,
    }));

    const room = runtime.rooms.get('ABCD')!;
    expect(room.hostId).toBe('player_1');
    expect(room.players.map(player => player.name)).toEqual(['Bruno']);
    expect(host.sent.some(message => message.event === 'room_left')).toBe(true);
    const guestUpdate = latestRoomView(guest);
    expect(guestUpdate.hostId).toBe('player_1');
  });

  it('transfers the host immediately while preserving an active player seat', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    runtime.rooms.get('ABCD')!.phase = 'league';
    const hostPlayer = runtime.rooms.get('ABCD')!.players[0];
    hostPlayer.team = { id: 'team-a', name: 'Alice FC', players: [] } as any;
    hostPlayer.reinforcementOptions = [{ id: 'offline-reinforcement', shortName: 'Carta offline' } as any];

    runWithGameRuntime(runtime, () => host.receive('leave_room', {
      roomCode: 'ABCD', commandId: 'leave-active-1', roomEpoch: 1,
    }));

    const room = runtime.rooms.get('ABCD')!;
    expect(room.hostId).toBe('player_1');
    expect(room.players).toHaveLength(2);
    expect(room.players[0].connected).toBe(false);
    expect(room.players[1].connected).toBe(true);
    expect(room.players[0].team?.players).toHaveLength(1);
    expect(room.players[0].team?.players[0].id).toBe('offline-reinforcement');
    expect(room.players[0].reinforcementOptions).toBeNull();
    expect(host.sent.some(message => message.event === 'room_left')).toBe(true);
  });

  it('keeps an open recruitment offer through a short connection drop', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    const hostPlayer = room.players[0];
    hostPlayer.team = { id: 'team-a', name: 'Alice FC', players: [] } as any;
    hostPlayer.reinforcementOptions = [{ id: 'kept-offer', shortName: 'Carta' } as any];

    runWithGameRuntime(runtime, () => host.receive('disconnect'));

    expect(hostPlayer.connected).toBe(false);
    expect(hostPlayer.reinforcementOptions).toHaveLength(1);
    expect(hostPlayer.team?.players).toHaveLength(0);
  });

  it('releases only the watched player reward and tickets for that match', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 1;
    room.watchedLeagueRound = 1;
    room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [], credits: 100 } as any;
    room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [], credits: 100 } as any;
    room.players[0].points = 100;
    room.players[1].points = 100;
    room.players[0].pendingMatchPoints = 40;
    room.players[1].pendingMatchPoints = 50;
    room.leagueFixtures = [{
      round: 1,
      homeTeamId: 'team-a',
      awayTeamId: 'team-b',
      played: true,
      result: {
        homeTeamId: 'team-a',
        awayTeamId: 'team-b',
        homeGoals: 1,
        awayGoals: 0,
        events: [],
        stats: {},
      },
    }] as any;
    room.players[1].bets = [{
      matchKey: 'L1:team-a-team-b',
      homeTeamId: 'team-a',
      awayTeamId: 'team-b',
      homeGoals: 1,
      awayGoals: 0,
      stake: 10,
      settled: true,
      revealed: false,
    } as any];

    runWithGameRuntime(runtime, () => host.receive('player_match_watched', {
      roomCode: 'ABCD', type: 'league', round: 1,
    }));

    expect(room.players[0].points).toBe(140);
    expect(room.players[0].pendingMatchPoints).toBeUndefined();
    expect(room.players[1].pendingMatchPoints).toBe(50);
    // Bruno is still watching his own match, so his ticket on it waits for him: it is not paid because
    // Alice finished, and his balance does not move before he sees the result.
    expect(room.players[1].points).toBe(100);
    expect(room.players[1].bets[0].revealed).toBe(false);

    runWithGameRuntime(runtime, () => guest.receive('player_match_watched', {
      roomCode: 'ABCD', type: 'league', round: 1,
    }));

    expect(room.players[1].points).toBe(175);
    expect(room.players[1].pendingMatchPoints).toBeUndefined();

    // Advancing starts an empty watch window: the previous round's viewers
    // must not make the next, unplayed round look already watched.
    runWithGameRuntime(runtime, () => host.receive('advance_round', { roomCode: 'ABCD' }));
    expect(room.leagueRound).toBe(2);
    expect(room.watchedRoundPlayers).toEqual([]);
    expect(room.watchedLeagueRound).toBeNull();
  });

  describe('reveal of a round that is still being watched', () => {
    function setup() {
      const runtime = createGameRuntime({ roomCode: 'ABCD' });
      const server = new FakeServer();
      const host = new FakeSocket('socket-host', server);
      const guest = new FakeSocket('socket-guest', server);
      registerSocketHandlers(server);
      runWithGameRuntime(runtime, () => server.connect(host));
      runWithGameRuntime(runtime, () => host.receive('create_room', {
        roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
      }));
      runWithGameRuntime(runtime, () => {
        server.connect(guest);
        guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
      });
      const room = runtime.rooms.get('ABCD')!;
      room.phase = 'league';
      room.leagueRound = 1;
      room.watchedLeagueRound = 1;
      room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [], credits: 100 } as any;
      room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [], credits: 100 } as any;
      room.players.forEach(player => { player.points = 100; });
      const result = (home: string, away: string) => ({ homeTeamId: home, awayTeamId: away, homeGoals: 1, awayGoals: 0, events: [], stats: {} });
      room.leagueFixtures = [
        { round: 1, homeTeamId: 'team-a', awayTeamId: 'bot-3', played: true, result: result('team-a', 'bot-3') },
        { round: 1, homeTeamId: 'team-b', awayTeamId: 'bot-4', played: true, result: result('team-b', 'bot-4') },
        { round: 1, homeTeamId: 'bot-1', awayTeamId: 'bot-2', played: true, result: result('bot-1', 'bot-2') },
      ] as any;
      const botTicket = () => ({
        matchKey: 'L1:bot-1-bot-2', homeTeamId: 'bot-1', awayTeamId: 'bot-2', homeGoals: 1, awayGoals: 0, stake: 10, settled: true, revealed: false,
      }) as any;
      room.players[0].bets = [botTicket()];
      room.players[1].bets = [botTicket()];
      return { runtime, server, host, guest, room };
    }

    it('settles a bot-only ticket for its owner as soon as the owner has watched, not for the others', () => {
      const { runtime, host, guest, room } = setup();
      expect(room.players[0].bets[0].revealed).toBe(false);

      runWithGameRuntime(runtime, () => host.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      expect(room.players[0].bets[0].revealed).toBe(true);
      // Bruno is still watching: his ticket stays sealed, whatever Alice has seen.
      expect(room.players[1].bets[0].revealed).toBe(false);

      runWithGameRuntime(runtime, () => guest.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      expect(room.players[1].bets[0].revealed).toBe(true);
    });

    it('hides a human match from everyone but its finished owner, and never a bot-only match', () => {
      const { runtime, host, room } = setup();
      const [alice, bruno] = room.players;
      const fixtureOf = (teamId: string) => room.leagueFixtures.find(fixture => fixture.homeTeamId === teamId)!.result;
      const botResult = room.leagueFixtures.find(fixture => fixture.homeTeamId === 'bot-1')!.result;

      // Both still watching: each human match is hidden from every viewer, the bot match from nobody.
      expect(Array.from(hiddenResultsFor(room, alice.id))).toEqual(expect.arrayContaining([fixtureOf('team-a'), fixtureOf('team-b')]));
      expect(hiddenResultsFor(room, alice.id).has(botResult!)).toBe(false);
      expect(hiddenResultsFor(room, null).size).toBe(2);

      runWithGameRuntime(runtime, () => host.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      // Alice is done: she sees hers, not Bruno's. Bruno (still watching) sees nothing of his own, but Alice's is open.
      const forAlice = hiddenResultsFor(room, alice.id);
      expect(forAlice.has(fixtureOf('team-a')!)).toBe(false);
      expect(forAlice.has(fixtureOf('team-b')!)).toBe(true);
      const forBruno = hiddenResultsFor(room, bruno.id);
      expect(forBruno.has(fixtureOf('team-a')!)).toBe(false);
      expect(forBruno.has(fixtureOf('team-b')!)).toBe(true);
      expect(hiddenResultsFor(room, null).size).toBe(1);
    });

    it('keeps the totals without hidden matches per set of hidden matches, and rebuilds when the set changes', () => {
      const { runtime, host, room } = setup();
      const [alice, bruno] = room.players;
      const full = {};
      const first = seasonStatsForViewer(room, bruno.id, full);
      // Same hidden set (even asked by another viewer who hides the same matches): the very same object, not a new pass.
      expect(first).not.toBe(full);
      expect(seasonStatsForViewer(room, bruno.id, full)).toBe(first);
      expect(seasonStatsForViewer(room, null, full)).toBe(first);

      runWithGameRuntime(runtime, () => host.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      // Alice is done, so what Bruno must not see changed: new totals for him.
      expect(seasonStatsForViewer(room, bruno.id, full)).not.toBe(first);
      expect(alice.id).not.toBe(bruno.id);
    });

    it('settles a ticket on a human match only when the bettor is done too, then when the owner is', () => {
      const { runtime, host, guest, room } = setup();
      const [alice, bruno] = room.players;
      // Alice bets on Bruno's match (team-b vs bot-4), Bruno bets on nothing.
      const ticket = { matchKey: 'L1:team-b-bot-4', homeTeamId: 'team-b', awayTeamId: 'bot-4', homeGoals: 1, awayGoals: 0, stake: 10, settled: true, revealed: false } as any;
      alice.bets = [ticket];
      bruno.bets = [];

      // Bruno finishes first, but Alice is still watching her own match: her ticket waits for her.
      runWithGameRuntime(runtime, () => guest.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      expect(alice.bets[0].revealed).toBe(false);

      // Alice finishes: now both conditions hold and the ticket is settled.
      runWithGameRuntime(runtime, () => host.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      expect(alice.bets[0].revealed).toBe(true);
    });

    it('does not settle a ticket on a match whose owner is still watching, even when the bettor is done', () => {
      const { runtime, host, room } = setup();
      const [alice, bruno] = room.players;
      alice.bets = [{ matchKey: 'L1:team-b-bot-4', homeTeamId: 'team-b', awayTeamId: 'bot-4', homeGoals: 1, awayGoals: 0, stake: 10, settled: true, revealed: false } as any];

      // Alice is done, Bruno (owner of the match she bet on) is not.
      runWithGameRuntime(runtime, () => host.receive('player_match_watched', { roomCode: 'ABCD', type: 'league', round: 1 }));
      expect(alice.bets[0].revealed).toBe(false);
      expect(bruno.id).not.toBe(alice.id);
    });

    it('lets the room stop waiting once the watch window ends', () => {
      const { runtime, server, room } = setup();
      expect(room.watchedRoundPlayers).toEqual([]);
      runGameTimer(server, runtime, 'watch_deadline', 'ABCD');
      expect(room.watchedRoundPlayers.sort()).toEqual(room.players.map(player => player.id).sort());
      expect(room.players.every(player => player.bets[0].revealed)).toBe(true);
      // Running it again does nothing: nobody is pending.
      const points = room.players.map(player => player.points);
      runGameTimer(server, runtime, 'watch_deadline', 'ABCD');
      expect(room.players.map(player => player.points)).toEqual(points);
    });
  });

  describe('where a live match has got to (spectators joining)', () => {
    function setup() {
      const runtime = createGameRuntime({ roomCode: 'ABCD' });
      const server = new FakeServer();
      const host = new FakeSocket('socket-host', server);
      const guest = new FakeSocket('socket-guest', server);
      const watcher = new FakeSocket('socket-watcher', server);
      registerSocketHandlers(server);
      runWithGameRuntime(runtime, () => server.connect(host));
      runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' }));
      runWithGameRuntime(runtime, () => { server.connect(guest); guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' }); });
      runWithGameRuntime(runtime, () => { server.connect(watcher); watcher.receive('join_room', { roomCode: 'ABCD', playerName: 'Caio', clientId: 'caio' }); });
      const room = runtime.rooms.get('ABCD')!;
      room.phase = 'knockout';
      room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [], credits: 0 } as any;
      room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [], credits: 0 } as any;
      room.players[2].team = { id: 'team-c', name: 'Caio FC', players: [], credits: 0 } as any;
      const tie = (id: string, home: string, away: string) => ({ id, homeTeamId: home, awayTeamId: away, isSingleLeg: true, played: false });
      room.knockoutBracket = { currentRound: 'round16', currentLeg: 1, playoffs: [], quarterFinals: [], semiFinals: [], final: null,
        round16: [tie('human-tie', 'team-a', 'team-b'), tie('bot-tie', 'bot-1', 'bot-2')] } as any;
      const ask = () => host.sent.filter(m => m.event === 'match_progress_ask');
      return { runtime, server, host, guest, watcher, room, ask };
    }
    const request = (matchId = 'human-tie', requestId = 'r1') => ({ roomCode: 'ABCD', matchId, leg: 0, requestId });

    it('asks the people who play the tie, not the spectator, and passes their answer back', () => {
      const { runtime, host, guest, watcher } = setup();
      runWithGameRuntime(runtime, () => watcher.receive('match_progress_request', request()));
      for (const owner of [host, guest]) {
        const asked = owner.sent.filter(m => m.event === 'match_progress_ask');
        expect(asked).toHaveLength(1);
        expect(asked[0].payload).toMatchObject({ requestId: 'r1', matchId: 'human-tie', to: 'socket-watcher', expected: 2 });
      }
      expect(watcher.sent.filter(m => m.event === 'match_progress')).toHaveLength(0);

      runWithGameRuntime(runtime, () => host.receive('match_progress_report', { ...request(), to: 'socket-watcher', expected: 2, progress: { minute: 63, phase: 'live' } }));
      const answers = watcher.sent.filter(m => m.event === 'match_progress');
      expect(answers).toHaveLength(1);
      expect(answers[0].payload).toEqual({ requestId: 'r1', matchId: 'human-tie', leg: 0, progress: { minute: 63, phase: 'live' }, expected: 2 });
    });

    it('also works for a league fixture, in the league phase', () => {
      const { runtime, host, watcher, room } = setup();
      room.leagueFixtures = [{ round: 3, homeTeamId: 'team-a', awayTeamId: 'team-b', played: false } as any];
      const id = 'league-3-team-a-team-b';
      runWithGameRuntime(runtime, () => watcher.receive('match_progress_request', request(id)));
      expect(host.sent.filter(m => m.event === 'match_progress_ask')).toHaveLength(1);
      runWithGameRuntime(runtime, () => host.receive('match_progress_report', { ...request(id), to: 'socket-watcher', expected: 2, progress: { minute: 40, phase: 'live' } }));
      expect(watcher.sent.filter(m => m.event === 'match_progress').map(m => (m.payload as any).progress)).toEqual([{ minute: 40, phase: 'live' }]);
    });

    it('answers "none" at once for a tie with no human player (bots only)', () => {
      const { runtime, watcher, host } = setup();
      runWithGameRuntime(runtime, () => watcher.receive('match_progress_request', request('bot-tie')));
      expect(watcher.sent.filter(m => m.event === 'match_progress').map(m => m.payload)).toEqual([{ requestId: 'r1', matchId: 'bot-tie', leg: 0, progress: null, expected: 1 }]);
      expect(host.sent.filter(m => m.event === 'match_progress_ask')).toHaveLength(0);
    });

    it('does not change or sync the room: it is read-only', () => {
      const { runtime, watcher, host, room } = setup();
      const revision = (room as any).roomRevision ?? (room as any).revision;
      const before = JSON.stringify(room);
      const sentBefore = watcher.sent.length;
      runWithGameRuntime(runtime, () => watcher.receive('match_progress_request', request()));
      runWithGameRuntime(runtime, () => host.receive('match_progress_report', { ...request(), to: 'socket-watcher', expected: 2, progress: { minute: 10, phase: 'live' } }));
      expect(JSON.stringify(room)).toBe(before);
      expect((room as any).roomRevision ?? (room as any).revision).toBe(revision);
      // The only thing the spectator got is the answer itself, no room update.
      expect(watcher.sent.slice(sentBefore).map(m => m.event)).toEqual(['match_progress']);
    });

    it('ignores a report from someone who does not play the tie, a malformed minute, and strangers', () => {
      const { runtime, server, watcher, host, guest } = setup();
      // The spectator cannot say where somebody else's match is.
      runWithGameRuntime(runtime, () => watcher.receive('match_progress_report', { ...request(), to: 'socket-watcher', expected: 1, progress: { minute: 5, phase: 'live' } }));
      expect(watcher.sent.filter(m => m.event === 'match_progress')).toHaveLength(0);
      // A player of the tie reporting rubbish gets "none", never a made-up minute.
      runWithGameRuntime(runtime, () => host.receive('match_progress_report', { ...request(), to: 'socket-watcher', expected: 1, progress: { minute: -4, phase: 'live' } }));
      runWithGameRuntime(runtime, () => guest.receive('match_progress_report', { ...request(), requestId: 'r2', to: 'socket-watcher', expected: 1, progress: { minute: 5, phase: 'sleeping' } }));
      expect(watcher.sent.filter(m => m.event === 'match_progress').map(m => (m.payload as any).progress)).toEqual([null, null]);
      // A request from a socket that is not in the room does nothing.
      const stranger = new FakeSocket('socket-stranger', server);
      runWithGameRuntime(runtime, () => server.connect(stranger));
      runWithGameRuntime(runtime, () => stranger.receive('match_progress_request', request()));
      expect(stranger.sent.filter(m => m.event === 'match_progress')).toHaveLength(0);
      expect(host.sent.filter(m => m.event === 'match_progress_ask')).toHaveLength(0);
    });
  });

  describe('reações da partida', () => {
    function setup() {
      const runtime = createGameRuntime({ roomCode: 'ABCD' });
      const server = new FakeServer();
      const host = new FakeSocket('socket-host', server);
      const guest = new FakeSocket('socket-guest', server);
      const watcher = new FakeSocket('socket-watcher', server);
      registerSocketHandlers(server);
      runWithGameRuntime(runtime, () => server.connect(host));
      runWithGameRuntime(runtime, () => host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' }));
      runWithGameRuntime(runtime, () => { server.connect(guest); guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' }); });
      runWithGameRuntime(runtime, () => { server.connect(watcher); watcher.receive('join_room', { roomCode: 'ABCD', playerName: 'Caio', clientId: 'caio' }); });
      const room = runtime.rooms.get('ABCD')!;
      room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [], credits: 0 } as any;
      room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [], credits: 0 } as any;
      room.players[2].team = { id: 'team-c', name: 'Caio FC', players: [], credits: 0 } as any;
      const send = (from: FakeSocket, extra: Record<string, unknown> = {}) =>
        runWithGameRuntime(runtime, () => from.receive('match_reaction', { roomCode: 'ABCD', homeTeamId: 'team-a', awayTeamId: 'team-b', reactionId: 'rindo', ...extra }));
      const got = (socket: FakeSocket) => socket.sent.filter(m => m.event === 'match_reaction').map(m => m.payload);
      return { runtime, host, guest, watcher, room, send, got };
    }

    it('entrega só ao adversário, com o remetente preenchido pelo servidor', () => {
      const { host, guest, watcher, room, send, got } = setup();
      send(host, { fromPlayerId: 'falso' });
      expect(got(guest)).toEqual([{ fromPlayerId: room.players[0].id, reactionId: 'rindo' }]);
      expect(got(host)).toHaveLength(0);
      expect(got(watcher)).toHaveLength(0);
    });

    it('descarta id inválido, quem não joga o confronto e adversário desconectado', () => {
      const { host, guest, watcher, room, send, got } = setup();
      send(host, { reactionId: 'xingamento' });
      send(watcher);
      send(host, { awayTeamId: 'team-c', homeTeamId: 'team-b' });
      room.players[1].connected = false;
      send(host);
      expect(got(guest)).toHaveLength(0);
      expect(got(watcher)).toHaveLength(0);
    });

    it('limita a rajada, não grava a sala e não manda sincronização', () => {
      const { host, guest, room, send, got } = setup();
      const before = JSON.stringify(room);
      const sentBefore = guest.sent.length;
      for (let i = 0; i < 10; i++) send(host);
      expect(got(guest)).toHaveLength(3);
      expect(JSON.stringify(room)).toBe(before);
      expect(guest.sent.slice(sentBefore).every(m => m.event === 'match_reaction')).toBe(true);
    });
  });

  it('treats leaving during a replay as a reveal without double-crediting', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 1;
    room.watchedLeagueRound = 1;
    room.players[0].team = { id: 'team-a', name: 'Alice FC', players: [], credits: 100 } as any;
    room.players[1].team = { id: 'team-b', name: 'Bruno FC', players: [], credits: 100 } as any;
    room.players[0].points = 100;
    room.players[0].pendingMatchPoints = 40;
    room.leagueFixtures = [{
      round: 1,
      homeTeamId: 'team-a',
      awayTeamId: 'team-b',
      played: true,
      result: {
        homeTeamId: 'team-a',
        awayTeamId: 'team-b',
        homeGoals: 1,
        awayGoals: 0,
        events: [],
        stats: {},
      },
    }] as any;

    runWithGameRuntime(runtime, () => host.receive('leave_room', {
      roomCode: 'ABCD', commandId: 'leave-replay-1', roomEpoch: 1,
    }));

    expect(room.players[0].connected).toBe(false);
    expect(room.watchedRoundPlayers).toContain(room.players[0].id);
    expect(room.players[0].points).toBe(140);
    expect(room.players[0].pendingMatchPoints).toBeUndefined();

    // A later duplicate transport event must not credit the reward again.
    runWithGameRuntime(runtime, () => host.receive('disconnect'));
    expect(room.players[0].points).toBe(140);
  });

  it('allows the current host to transfer authority to a connected player', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    runWithGameRuntime(runtime, () => host.receive('transfer_host', {
      roomCode: 'ABCD', targetPlayerId: 'player_1', commandId: 'transfer-1', roomEpoch: 1,
    }));

    const room = runtime.rooms.get('ABCD')!;
    expect(room.hostId).toBe('player_1');
    expect(room.players.find(player => player.id === 'player_1')?.connected).toBe(true);
    expect(host.sent.some(message => message.event === 'command_ack' && (message.payload as any)?.status === 'applied')).toBe(true);
    const guestUpdate = latestRoomView(guest);
    expect(guestUpdate.hostId).toBe('player_1');
  });

  it('lets only the host remove a player and blocks that client from rejoining', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    // A non-host cannot remove the host.
    runWithGameRuntime(runtime, () => guest.receive('remove_player', {
      roomCode: 'ABCD', targetPlayerId: 'player_0', commandId: 'guest-remove-1', roomEpoch: 1,
    }));
    expect(runtime.rooms.get('ABCD')?.players).toHaveLength(2);
    expect(host.sent.some(message => message.event === 'room_kicked')).toBe(false);

    // The host removes Bruno from the lobby. The socket is also removed from
    // the transport room, so it cannot keep receiving lobby broadcasts.
    runWithGameRuntime(runtime, () => host.receive('remove_player', {
      roomCode: 'ABCD', targetPlayerId: 'player_1', commandId: 'host-remove-1', roomEpoch: 1,
    }));
    const room = runtime.rooms.get('ABCD')!;
    expect(room.players.map(player => player.name)).toEqual(['Alice']);
    expect(room.kickedClientIds).toEqual(['bruno']);
    expect(server.sockets.adapter.rooms.get('ABCD')).toEqual(new Set(['socket-host']));
    expect(guest.sent.some(message => message.event === 'room_kicked')).toBe(true);

    // A reconnect with the same persistent client identity is rejected.
    const reconnectingGuest = new FakeSocket('socket-guest-reconnect', server);
    runWithGameRuntime(runtime, () => {
      server.connect(reconnectingGuest);
      reconnectingGuest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    expect(reconnectingGuest.sent.some(message => (
      message.event === 'error_message'
      && String(message.payload ?? '').includes('removido')
    ))).toBe(true);
    expect(room.players).toHaveLength(1);
  });

  it('preserves an active seat when the host removes a player during a competition', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.players[1].team = { id: 'team-bruno', name: 'Bruno FC', players: [] } as any;

    runWithGameRuntime(runtime, () => host.receive('remove_player', {
      roomCode: 'ABCD', targetPlayerId: 'player_1', commandId: 'host-remove-active-1', roomEpoch: 1,
    }));

    expect(room.players).toHaveLength(2);
    expect(room.players[1].kicked).toBe(true);
    expect(room.players[1].connected).toBe(false);
    expect(room.players[1].socketId).toBe('');
    expect(room.players[1].team?.id).toBe('team-bruno');
    expect(server.sockets.adapter.rooms.get('ABCD')).toEqual(new Set(['socket-host']));
    expect(guest.sent.some(message => message.event === 'room_kicked')).toBe(true);
  });

  it('closes the room for every connected client when the host confirms it', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });

    runWithGameRuntime(runtime, () => host.receive('close_room', {
      roomCode: 'ABCD', commandId: 'close-1', roomEpoch: 1,
    }));

    expect(runtime.rooms.has('ABCD')).toBe(false);
    expect(host.sent.some(message => message.event === 'room_closed')).toBe(true);
    expect(guest.sent.some(message => message.event === 'room_closed')).toBe(true);
  });

  it('trims a bygone round\'s events/playerStats from the synced view, but keeps the current round full and answers request_match_result with the untrimmed data', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));

    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 2; // round 1 already behind us; round 2 is the current one
    const fullResult = {
      homeTeamId: 'team-a', awayTeamId: 'team-b', homeGoals: 2, awayGoals: 1,
      events: [{ type: 'goal', teamId: 'team-a', playerId: 'p1', minute: 10 }],
      winner: 'team-a',
      stats: { homePos: 55, awayPos: 45, homeShots: 10, awayShots: 4, homeShotsOnTarget: 5, awayShotsOnTarget: 2, homeFouls: 3, awayFouls: 5, homeSaves: 1, awaySaves: 4, homeCorners: 6, awayCorners: 2 },
      playerStats: { p1: { playerId: 'p1', playerName: 'Jogador 1', teamId: 'team-a', rating: 8.2, goals: 1, assists: 0 } },
    } as any;
    room.leagueFixtures = [
      { round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b', played: true, result: fullResult },
      { round: 2, homeTeamId: 'team-a', awayTeamId: 'team-b', played: false },
    ] as any;

    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const snapshot = host.sent.filter(message => message.event === 'room_snapshot').at(-1)?.payload as any;
    const [round1View, round2View] = snapshot.roomState.leagueFixtures;

    expect(round1View.result.resultTrimmed).toBe(true);
    expect(round1View.result.events).toEqual([]);
    expect(round1View.result.playerStats).toEqual({});
    // Untouched fields a standings/score summary still needs stay intact.
    expect(round1View.result.homeGoals).toBe(2);
    expect(round1View.result.awayGoals).toBe(1);
    expect(round1View.result.winner).toBe('team-a');
    expect(round2View.played).toBe(false);

    host.sent.length = 0;
    const revisionBeforeRead = room.stateRevision;
    runWithGameRuntime(runtime, () => host.receive('request_match_result', {
      roomCode: 'ABCD', round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b',
    }));
    expect(room.stateRevision).toBe(revisionBeforeRead);
    const full = host.sent.find(message => message.event === 'match_result_full')?.payload as any;
    expect(full.result.resultTrimmed).toBeUndefined();
    expect(full.result.events).toHaveLength(1);
    expect(full.result.playerStats.p1.rating).toBe(8.2);
  });

  it('keeps the online season leaderboard populated after old match details are compacted', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));

    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 2;
    room.players[0].team = {
      id: 'team-a',
      name: 'Alice FC',
      players: [{ id: 'p1', shortName: 'Jogador 1' }],
    } as any;
    room.botTeams = [{ id: 'team-b', name: 'Bot FC', players: [{ id: 'p2', shortName: 'Bot' }] }] as any;
    room.leagueFixtures = [{
      round: 1,
      homeTeamId: 'team-a',
      awayTeamId: 'team-b',
      played: true,
      result: {
        homeTeamId: 'team-a',
        awayTeamId: 'team-b',
        homeGoals: 1,
        awayGoals: 0,
        events: [{ type: 'goal', teamId: 'team-a', playerId: 'p1', minute: 10 }],
        winner: 'team-a',
        stats: {
          homePos: 55, awayPos: 45, homeShots: 4, awayShots: 2,
          homeShotsOnTarget: 2, awayShotsOnTarget: 1, homeFouls: 1, awayFouls: 2,
          homeSaves: 1, awaySaves: 1, homeCorners: 3, awayCorners: 1,
        },
        playerStats: {
          'team-a::p1': {
            playerId: 'p1', playerName: 'Jogador 1', teamId: 'team-a', rating: 8.2,
            goals: 1, assists: 0, shots: 1, tackles: 0, saves: 0, fouls: 0,
            yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 1,
          },
        },
      },
    }, { round: 2, homeTeamId: 'team-a', awayTeamId: 'team-b', played: false }] as any;

    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const snapshot = host.sent.filter(message => message.event === 'room_snapshot').at(-1)?.payload as any;

    expect(snapshot.roomState.leagueFixtures[0].result.playerStats).toEqual({});
    expect(snapshot.roomState.seasonPlayerStats['team-a::p1']).toMatchObject({
      played: 1,
      goals: 1,
      ratingAvg: 8.2,
    });

    const firstStats = snapshot.roomState.seasonPlayerStats;
    room.stateRevision += 1; // unrelated authoritative updates must keep this cache valid
    host.sent.length = 0;
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const afterUnrelatedUpdate = host.sent.filter(message => message.event === 'room_snapshot').at(-1)?.payload as any;
    expect(afterUnrelatedUpdate.roomState.seasonPlayerStats).toBe(firstStats);

    const oldResult = room.leagueFixtures[0].result!;
    room.leagueFixtures = room.leagueFixtures.map((fixture, index) => index === 0
      ? {
        ...fixture,
        result: {
          ...oldResult,
          playerStats: {
            ...oldResult.playerStats,
            'team-a::p1': { ...oldResult.playerStats['team-a::p1'], goals: 2, rating: 9 },
            'team-a::p2': { ...oldResult.playerStats['team-a::p1'], playerId: 'p2', goals: 3, rating: 7 },
          },
        },
      }
      : fixture);
    room.stateRevision += 1;
    host.sent.length = 0;
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const afterMatchUpdate = host.sent.filter(message => message.event === 'room_snapshot').at(-1)?.payload as any;
    expect(afterMatchUpdate.roomState.seasonPlayerStats['team-a::p1']).toMatchObject({
      played: 1,
      goals: 2,
      ratingAvg: 9,
    });
    expect(afterMatchUpdate.roomState.seasonPlayerStats).not.toBe(firstStats);

    room.players[0].team = {
      ...room.players[0].team!,
      players: [{ id: 'p2', shortName: 'Novo Jogador' }],
    } as any;
    room.stateRevision += 1;
    host.sent.length = 0;
    runWithGameRuntime(runtime, () => host.receive('sync_room', { roomCode: 'ABCD' }));
    const afterRosterUpdate = host.sent.filter(message => message.event === 'room_snapshot').at(-1)?.payload as any;
    expect(afterRosterUpdate.roomState.seasonPlayerStats['team-a::p1']).toMatchObject({
      played: 1,
      goals: 2,
    });
    expect(afterRosterUpdate.roomState.seasonPlayerStats['team-a::p2']).toMatchObject({
      played: 1,
      goals: 3,
      ratingAvg: 7,
    });
  });

  it('ignores request_match_result from a socket that is not a player in that room', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const outsider = new FakeSocket('socket-outsider', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => server.connect(outsider));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';
    room.leagueRound = 2;
    room.leagueFixtures = [
      { round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b', played: true, result: { homeTeamId: 'team-a', awayTeamId: 'team-b', homeGoals: 1, awayGoals: 0, events: [], winner: 'team-a', stats: {} } },
    ] as any;

    runWithGameRuntime(runtime, () => outsider.receive('request_match_result', {
      roomCode: 'ABCD', round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b',
    }));

    expect(outsider.sent.some(message => message.event === 'match_result_full')).toBe(false);
  });

  it('tells a non-host their click was rejected instead of failing in silence', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    const guest = new FakeSocket('socket-guest', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));
    runWithGameRuntime(runtime, () => {
      server.connect(guest);
      guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
    });
    const room = runtime.rooms.get('ABCD')!;
    room.phase = 'league';

    runWithGameRuntime(runtime, () => guest.receive('play_round', { roomCode: 'ABCD' }));

    const error = guest.sent.find(message => message.event === 'action_error')?.payload as any;
    expect(error?.event).toBe('play_round');
    expect(typeof error?.message).toBe('string');
    expect(error.message.length).toBeGreaterThan(0);
  });

  it('applies only the online match-role fields the player changed', () => {
    const runtime = createGameRuntime({ roomCode: 'ABCD' });
    const server = new FakeServer();
    const host = new FakeSocket('socket-host', server);
    registerSocketHandlers(server);
    runWithGameRuntime(runtime, () => server.connect(host));
    runWithGameRuntime(runtime, () => host.receive('create_room', {
      roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice',
    }));

    const room = runtime.rooms.get('ABCD')!;
    const player = room.players[0];
    const generated = generateBotTeam('Test FC', 0.8);
    const outfield = generated.players.find(card => card.position !== 'GK')!;
    const originalPenaltyTaker = generated.players.find(card => card.id !== outfield.id && card.position !== 'GK')!.id;
    const originalFreeKickTaker = generated.players.find(card => card.id !== outfield.id && card.id !== originalPenaltyTaker && card.position !== 'GK')!.id;
    player.team = {
      ...generated,
      captain: 'stale-player-from-old-lineup',
      penaltyTaker: originalPenaltyTaker,
      freeKickTaker: originalFreeKickTaker,
    };
    const nextStyle = TACTICS.find(tactic => tactic.id !== player.team!.playStyle)!.id;

    runWithGameRuntime(runtime, () => host.receive('set_match_roles', { roomCode: 'ABCD', playStyle: nextStyle }));
    expect(player.team!.playStyle).toBe(nextStyle);
    expect(player.team!.captain).toBe('stale-player-from-old-lineup');
    expect(player.team!.penaltyTaker).toBe(originalPenaltyTaker);
    expect(player.team!.freeKickTaker).toBe(originalFreeKickTaker);

    runWithGameRuntime(runtime, () => host.receive('set_match_roles', { roomCode: 'ABCD', captain: outfield.id }));
    expect(player.team!.captain).toBe(outfield.id);
    expect(player.team!.penaltyTaker).toBe(originalPenaltyTaker);
    expect(player.team!.freeKickTaker).toBe(originalFreeKickTaker);
  });
  describe('online halftime (match.halftimePause)', () => {
    function startRound() {
      const runtime = createGameRuntime({ roomCode: 'ABCD' });
      const server = new FakeServer();
      const host = new FakeSocket('socket-host', server);
      const guest = new FakeSocket('socket-guest', server);
      registerSocketHandlers(server);
      runWithGameRuntime(runtime, () => {
        server.connect(host);
        host.receive('create_room', { roomCode: 'ABCD', creatorName: 'Alice', difficulty: 'gold', clientId: 'alice' });
        server.connect(guest);
        guest.receive('join_room', { roomCode: 'ABCD', playerName: 'Bruno', clientId: 'bruno' });
      });
      const room = runtime.rooms.get('ABCD')!;
      const base = normalizeRuleSet({}).rules;
      room.ruleSet = { ...base, match: { ...base.match, halftimePause: true } };
      room.phase = 'league';
      room.leagueRound = 1;
      room.players[0].team = { ...generateBotTeam('Alice FC', 0.8), id: 'team-a', isBot: false };
      room.players[1].team = { ...generateBotTeam('Bruno FC', 0.8), id: 'team-b', isBot: false };
      room.botTeams = [{ ...generateBotTeam('Bot 1', 0.8), id: 'bot-1' }, { ...generateBotTeam('Bot 2', 0.8), id: 'bot-2' }];
      room.leagueFixtures = [
        { round: 1, homeTeamId: 'team-a', awayTeamId: 'team-b', played: false },
        { round: 1, homeTeamId: 'bot-1', awayTeamId: 'bot-2', played: false },
      ] as any;
      const send = (socket: FakeSocket, event: string, payload: object = {}) => runWithGameRuntime(runtime, () => socket.receive(event, { roomCode: 'ABCD', ...payload }));
      send(host, 'player_ready');
      send(guest, 'player_ready');
      send(host, 'play_round');
      const same = (team: any) => ({ playerIds: team.players.map((card: any) => card.id), formationId: team.formationId, playStyle: team.playStyle ?? 'balanced', captain: team.captain ?? null, penaltyTaker: team.penaltyTaker ?? null, freeKickTaker: team.freeKickTaker ?? null });
      return { runtime, room, host, guest, send, same, key: Object.keys(room.halftimes ?? {})[0] };
    }

    it('pauses the human match at 45 minutes and plays the round only after both sides are ready', () => {
      const { room, host, guest, send, same, key } = startRound();
      expect(key).toBeTruthy();
      expect(room.leagueFixtures.every(f => !f.played)).toBe(true);
      expect(room.halftimes![key].snapshot.firstHalf.durationMinutes).toBe(45);
      expect(latestRoomView(host).halftimeView[key].snapshot).toBeTruthy();
      expect(latestRoomView(host).halftimeView[key].second).toBeUndefined();

      send(host, 'halftime_ready', { adjustment: same(room.players[0].team) });
      expect(room.leagueFixtures.every(f => !f.played)).toBe(true);
      expect(latestRoomView(guest).halftimeView[key].readyTeamIds).toEqual(['team-a']);

      send(guest, 'halftime_ready', { adjustment: { ...same(room.players[1].team), playerIds: ['fora'] } });
      expect(guest.sent.some(m => m.event === 'action_error' && (m.payload as any).event === 'halftime_ready')).toBe(true);
      expect(room.leagueFixtures.every(f => !f.played)).toBe(true);

      send(guest, 'halftime_ready', { adjustment: same(room.players[1].team) });
      expect(room.leagueFixtures.every(f => f.played && f.result)).toBe(true);
      expect(room.leagueFixtures[0].result!.durationMinutes).toBe(90);
      expect(room.leagueFixtures[0].result).toBe(room.halftimes![key].second!.result);
      expect(room.leagueStandings.length).toBeGreaterThan(0);
      expect(latestRoomView(host).halftimeView[key].second.result.durationMinutes).toBe(90);
    });

    it('lets a player take Ready back until the rival confirms', () => {
      const { room, host, guest, send, same, key } = startRound();
      send(host, 'halftime_ready', { adjustment: same(room.players[0].team) });
      expect(latestRoomView(guest).halftimeView[key].readyTeamIds).toEqual(['team-a']);
      send(host, 'halftime_unready');
      expect(room.halftimes![key].adjustments['team-a']).toBeUndefined();
      expect(latestRoomView(guest).halftimeView[key].readyTeamIds).toEqual([]);
      expect(latestRoomView(host).halftimeView[key].readyTeamIds).toEqual([]);
      send(guest, 'halftime_ready', { adjustment: same(room.players[1].team) });
      expect(room.leagueFixtures.some(f => f.played)).toBe(false);
    });

    it('counts a disconnected human as ready with the team as it was', () => {
      const { room, host, send, same } = startRound();
      room.players[1].connected = false;
      send(host, 'halftime_ready', { adjustment: same(room.players[0].team) });
      expect(room.leagueFixtures.every(f => f.played && f.result)).toBe(true);
    });

    it('pauses a knockout tie at 45 minutes too, single leg and two legs', () => {
      const { room, host, guest, send, same } = startRound();
      const finishLeg = () => {
        send(host, 'halftime_ready', { adjustment: same(room.players[0].team) });
        send(guest, 'halftime_ready', { adjustment: same(room.players[1].team) });
      };
      const bracket: any = { currentRound: 'final', currentLeg: 1, playoffs: [], round16: [], quarterFinals: [], semiFinals: [], knockoutLegs: 1, final: { id: 'final', homeTeamId: 'team-a', awayTeamId: 'team-b', isSingleLeg: true, played: false } };
      room.phase = 'knockout';
      room.halftimes = undefined;
      room.knockoutBracket = bracket;
      room.readyPlayers = [];
      send(host, 'player_ready');
      send(guest, 'player_ready');
      send(host, 'play_knockout_round');
      expect(Object.keys(room.halftimes ?? {})).toEqual(['Kfinal:1']);
      expect(bracket.final.played).toBe(false);
      finishLeg();
      expect(bracket.final.played).toBe(true);
      expect(bracket.final.result.winner ?? bracket.final.result.penaltyWinner).toBeTruthy();

      Object.assign(bracket, { currentRound: 'semis', currentLeg: 1, semiFinals: [{ id: 'sf_0', homeTeamId: 'team-a', awayTeamId: 'team-b', isSingleLeg: false, played: false }] });
      room.halftimes = undefined;
      room.readyPlayers = [];
      send(host, 'player_ready');
      send(guest, 'player_ready');
      send(host, 'play_knockout_round');
      expect(Object.keys(room.halftimes ?? {})).toEqual(['Ksf_0:1']);
      finishLeg();
      expect(bracket.semiFinals[0].leg1.durationMinutes).toBe(90);
      expect(bracket.currentLeg).toBe(2);

      room.halftimes = undefined;
      room.watchedKnockoutLegPlayers = [room.players[0].id, room.players[1].id];
      room.readyPlayers = [];
      send(host, 'player_ready');
      send(guest, 'player_ready');
      send(host, 'play_knockout_round');
      expect(Object.keys(room.halftimes ?? {})).toEqual(['Ksf_0:2']);
      expect(room.halftimes!['Ksf_0:2'].snapshot.home.id).toBe('team-b');
      finishLeg();
      expect(bracket.semiFinals[0].played).toBe(true);
      expect(bracket.semiFinals[0].result.winner).toBeTruthy();
    });

    it('does not pause a match without humans', () => {
      const { room } = startRound();
      expect(Object.keys(room.halftimes!)).toHaveLength(1);
    });
  });
});
