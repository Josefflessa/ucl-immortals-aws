// Joga uma competição online completa (2 jogadores humanos com conta + bots) por WebSocket, do lobby até o relatório final.
// Serve para testar o servidor de verdade: local (vitest) ou na AWS (npx tsx aws/scripts/live-check.mjs, pois importa regras de shared/ em TypeScript).
import WebSocket from 'ws';
import { getEmergencyReplacementTarget } from '../../shared/game/discipline.ts';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

class Player {
  constructor(name, base, cookie) {
    this.name = name;
    this.base = base;
    this.cookie = cookie;
    this.snapshot = null;
    this.socketId = null;
    this.errors = [];
    this.blocked = [];
    this.events = [];
  }

  async connect(roomCode) {
    const url = `${this.base.replace(/^http/, 'ws')}/api/realtime?room=${roomCode}`;
    this.ws = new WebSocket(url, { headers: this.cookie ? { cookie: this.cookie } : {} });
    this.ws.on('message', data => this.onMessage(JSON.parse(data.toString())));
    await new Promise((resolve, reject) => { this.ws.once('open', resolve); this.ws.once('error', reject); });
    for (let i = 0; i < 100 && !this.socketId; i++) await sleep(50);
    if (!this.socketId) throw new Error(`${this.name}: sem evento connected`);
  }

  onMessage(message) {
    if (message.type === 'system' && message.event === 'connected') { this.socketId = message.socketId; return; }
    this.events.push(message.event);
    if (message.event === 'ready_blocked') this.blocked = message.payload?.players ?? [];
    // O pedido de contratação emergencial sai de um estado que pode já ter mudado: o servidor recusar é o esperado.
    const staleEmergency = message.payload?.event === 'emergency_replace_player';
    if ((message.event === 'action_error' || message.event === 'error_message') && !staleEmergency) this.errors.push(message.payload);
    const payload = message.payload;
    if (message.event === 'room_snapshot' || message.event === 'room_created' || message.event === 'joined_room') {
      if (payload?.roomState) this.snapshot = payload.roomState;
    }
  }

  send(event, payload) { this.ws.send(JSON.stringify({ type: 'event', event, payload })); }
  get me() { return this.snapshot?.players?.find(player => player.socketId === this.socketId); }
  close() { try { this.ws.close(); } catch { /* já fechado */ } }
}

/**
 * Retorna { roomCode, phase, ticks, players: [{name, points}], errors }.
 * `cookies`: cookies de sessão dos dois jogadores (para a competição ser gravada na conta de cada um).
 */
export async function playOnlineMatch({ base, cookies, timeoutMs = 240000, intervalMs = 350, log = () => {} }) {
  const { roomCode, reservationToken } = await (await fetch(`${base}/api/realtime/room-code`, { method: 'POST' })).json();
  const host = new Player('Ana', base, cookies[0]);
  const guest = new Player('Bia', base, cookies[1]);
  await host.connect(roomCode);
  host.send('create_room', { creatorName: 'Ana', clientId: 'driver-ana', roomCode, reservationToken, difficulty: 'bronze' });
  for (let i = 0; i < 100 && !host.snapshot; i++) await sleep(50);
  if (!host.snapshot) throw new Error(`sala não criada: ${JSON.stringify(host.errors)}`);
  await guest.connect(roomCode);
  guest.send('join_room', { roomCode, playerName: 'Bia', clientId: 'driver-bia' });
  for (let i = 0; i < 100 && !guest.snapshot; i++) await sleep(50);
  if (!guest.snapshot) throw new Error(`entrada recusada: ${JSON.stringify(guest.errors)}`);

  const started = Date.now();
  let ticks = 0;
  let lastPhase = '';
  let lastRound = -1;
  let lastRevision = -1;
  let stalled = 0;
  let lastActedRevision = -1;
  let sinceAct = 0;
  while (Date.now() - started < timeoutMs) {
    ticks += 1;
    for (const player of [host, guest]) player.send('sync_room', { roomCode });
    await sleep(intervalMs);
    const room = host.snapshot;
    if (!room) continue;
    if (room.phase === 'league' && room.leagueRound !== lastRound) { log(`rodada da liga ${room.leagueRound}`); lastRound = room.leagueRound; }
    if (room.phase !== lastPhase) { log(`fase: ${room.phase} (${Math.round((Date.now() - started) / 1000)}s)`); lastPhase = room.phase; }
    if (room.phase === 'report') break;
    stalled = room.stateRevision === lastRevision ? stalled + 1 : 0;
    lastRevision = room.stateRevision;

    // Só age quando o estado mudou (ou de vez em quando, se travou): jogador de verdade não metralha a sala.
    if (room.stateRevision === lastActedRevision && sinceAct < 3) { sinceAct += 1; continue; }
    lastActedRevision = room.stateRevision;
    sinceAct = 0;

    // Titular lesionado ou suspenso bloqueia o "pronto": troca por um reserva disponível.
    if ((room.phase === 'league' || room.phase === 'knockout')) {
      for (const player of [host, guest]) {
        if (player.blocked.length === 0) continue;
        const cards = player.me?.team?.players ?? [];
        const names = new Set(player.blocked);
        // Quem já apareceu como indisponível não volta a ser escolhido (evita trocar de um lado para o outro).
        player.unavailable ??= new Set();
        names.forEach(name => player.unavailable.add(name));
        log(`titulares indisponíveis de ${player.name}: ${[...names].join(', ')}`);
        player.blocked = [];
        // Uma ação por vez: cada uma muda o estado e a próxima decisão parte do estado novo.
        // Sem reserva da posição: contratação emergencial (carta prata ou bronze gratuita), uma vaga por vez.
        const target = player.me?.team ? getEmergencyReplacementTarget(player.me.team, player.snapshot?.discipline) : null;
        // A mesma vaga não é pedida duas vezes na mesma revisão da sala (o servidor recusaria o pedido repetido).
        if (target?.options[0] && player.emergencyRevision !== player.snapshot?.stateRevision) {
          player.emergencyRevision = player.snapshot?.stateRevision;
          player.send('emergency_replace_player', { roomCode, starterId: target.starterId, playerId: target.options[0].id });
          continue;
        }
        const used = new Set();
        cards.slice(0, 11).forEach((card, indexA) => {
          if (!names.has(card.shortName)) return;
          const indexB = cards.findIndex((candidate, index) => index >= 11 && !used.has(index) && !player.unavailable.has(candidate.shortName));
          if (indexB >= 0) { used.add(indexB); player.send('swap_player_team', { roomCode, indexA, indexB }); }
        });
      }
    }

    switch (room.phase) {
      case 'lobby':
        host.send('start_setup', { roomCode });
        break;
      case 'setup':
        host.send('submit_setup', { roomCode, coachId: 'guardiola', formationId: '4-3-3', teamName: 'Ana FC' });
        guest.send('submit_setup', { roomCode, coachId: 'klopp', formationId: '4-3-3', teamName: 'Bia FC' });
        break;
      case 'draft': {
        for (const player of [host, guest]) {
          const ds = player.snapshot?.draftState;
          const me = player.me;
          if (!ds || !me || ds.draftOrder?.[ds.turnIndex] !== me.id) continue;
          const options = ds.currentOptionsByPlayer?.[me.id] ?? [];
          if (options.length === 0) continue;
          // Tenta as opções em ordem: a primeira que couber numa vaga é aceita.
          const attempt = Math.min(stalled, options.length - 1);
          player.send('draft_pick', { roomCode, playerId: options[attempt].id });
        }
        break;
      }
      case 'squad_review':
        for (const player of [host, guest]) {
          const me = player.me;
          if (!me || me.ready) continue;
          player.send('submit_squad_review', {
            roomCode, draftedPlayers: me.draftedPlayers, formationId: me.formationId, playStyle: me.playStyle ?? 'balanced',
          });
        }
        break;
      case 'league':
        for (const player of [host, guest]) {
          player.send('player_ready', { roomCode });
          player.send('player_match_watched', { roomCode, type: 'league', round: room.leagueRound });
        }
        host.send('play_round', { roomCode });
        host.send('advance_round', { roomCode });
        break;
      case 'knockout':
        for (const player of [host, guest]) {
          player.send('player_ready', { roomCode });
          player.send('player_match_watched', { roomCode, type: 'knockout' });
        }
        host.send('play_knockout_round', { roomCode });
        host.send('advance_knockout_round', { roomCode });
        break;
      default:
        break;
    }
  }

  const room = host.snapshot;
  const result = {
    roomCode,
    phase: room?.phase,
    ticks,
    seconds: Math.round((Date.now() - started) / 1000),
    revision: room?.stateRevision,
    players: room?.players?.map(player => ({ name: player.name, points: player.points })),
    errors: [...host.errors, ...guest.errors].slice(0, 5),
    diagnostico: room ? {
      mataMata: room.knockoutBracket ? { rodada: room.knockoutBracket.currentRound, jogo: room.knockoutBracket.currentLeg } : null,
      prontos: room.readyPlayers,
      assistiramMataMata: room.watchedKnockoutLegPlayers,
      eventosRecentes: host.events.slice(-12),
      eventosBia: guest.events.slice(-8),
    } : null,
  };
  host.close();
  guest.close();
  return result;
}
