import { describe, expect, it } from 'vitest';
import * as seatRules from './seatRules';
import { applyShopVariant, generateBotTeam, stripVariant } from './gameEngine';
import { SHOP_COSTS } from './shop';
import { createMissionState } from './missions';
import { createInitialClubProjects, trainingCostForProject } from './clubProjects';
import { EVENT_UNIQUE_CARDS, PLAYERS, UNIQUE_CARDS } from './gameData';
import { availKey, getEmergencyReplacementTarget } from './discipline';
import { createStandardRules, poolFor } from './ruleset';
import { createRecruitmentOffer } from '../../client/src/contexts/game/soloCampaign';

const open: seatRules.SeatContext = { shopOpen: true, roundKey: 'league:1' };
const closed: seatRules.SeatContext = { shopOpen: false, roundKey: null };

function seat(points = 1000): seatRules.PlayerSeat {
  const team = generateBotTeam('Seat FC', 0.7);
  return {
    team: { ...team, isBot: false, coachId: 'guardiola', coachPrime: false },
    points,
    missions: createMissionState('seat', 'L1'),
    pendingPack: null,
    pendingPackReveal: null,
    pendingUniquePack: null,
  };
}

describe('recrutamento com pool restrito', () => {
  it('mostra o mínimo efetivo e mantém opções ao sortear novamente, inclusive em ofertas antigas', () => {
    const rules = createStandardRules();
    rules.pool.maxOverall = 80;
    const player = seat();
    player.team.clubProjects = createInitialClubProjects({ recruitment: 5 });
    const { options, offer } = createRecruitmentOffer(player.team, 4, 'round', 1, rules);
    expect(options.length).toBeGreaterThan(0);
    expect(offer.minimumOverall).toBe(0);
    for (const minimumOverall of [0, 85]) {
      const result = seatRules.rerollReinforcement({ ...player, reinforcementOptions: options, reinforcementOffer: { ...offer, minimumOverall } }, true, poolFor(rules), []);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.seat.reinforcementOptions!.length).toBeGreaterThan(0);
        expect(result.seat.reinforcementOptions!.every(card => card.overall <= 80)).toBe(true);
        expect(result.seat.reinforcementOffer!.minimumOverall).toBe(0);
      }
    }
  });

  it('conserva a oferta e o veto quando o pool não tem cartas disponíveis', () => {
    const player = seat();
    const { options, offer } = createRecruitmentOffer(player.team, 4, 'round', 1);
    const pending = { ...player, reinforcementOptions: options, reinforcementOffer: { ...offer, freeRerolls: 1 } };
    const result = seatRules.rerollReinforcement(pending, true, []);
    expect(result.ok).toBe(false);
    expect(pending.reinforcementOptions).toEqual(options);
    expect(pending.reinforcementOffer.rerollsUsed).toBe(0);
  });
});

describe('formações ajustadas no servidor', () => {
  it('aceita dois defensores, nenhum defensor e nenhum atacante', () => {
    for (const formation of [
      '4-3-3~1:1067,4:7867',
      '3-4-3~1:2167,2:3767,3:6867,4:1243,5:3050,6:6049,8:1115,9:5311,10:7715',
      '4-3-3~8:1530,9:5030,10:8530',
    ]) {
      const result = seatRules.setFormation(seat(), formation, createStandardRules());
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.seat.team.formationId).toBe(formation);
    }
  });
});

describe('missões desligadas', () => {
  it('impede aceitar e renovar missões sem alterar o estado', () => {
    const player = seat();
    const rules = createStandardRules();
    rules.missionsEnabled = false;
    const board = { seed: 'seat', cycle: 'L1' };
    const missionId = player.missions!.boardIds[0];
    expect(seatRules.acceptMissionOnBoard(player, { ...open, rules }, board, missionId).ok).toBe(false);
    expect(seatRules.rerollMissions(player, { ...open, rules }, board).ok).toBe(false);
    expect(player.missions!.active).toEqual([]);
  });
});

describe('itens da loja personalizados', () => {
  it('recusa cada item desligado e permite resgatar uma carta já paga', () => {
    const rules = createStandardRules();
    rules.economy.shopItems = [];
    const player = seat();
    const ctx = { ...open, rules };
    const card = PLAYERS.find(candidate => candidate.rarity === 'gold' && !player.team.players.some(existing => existing.id === candidate.id))!;
    const attempts = [
      seatRules.changeCoach(player, ctx, 'guardiola'),
      seatRules.openUniquePack(player, ctx, 'unknown'),
      seatRules.openPlayerPack(player, ctx, 'gold'),
      seatRules.rerollPlayerPackOffer(player, ctx, 'gold'),
      seatRules.openScoutPack(player, ctx, 'ST'),
      seatRules.turbinar(player, ctx, card.id, 'goleador', {}),
      seatRules.removeVariant(player, ctx, card.id),
    ];
    attempts.forEach(result => { expect(result.ok).toBe(false); if (!result.ok) expect(result.error).toContain('desligado'); });
    expect(player.points).toBe(1000);
    player.pendingPackReveal = { kind: 'gold', card };
    expect(seatRules.claimPlayerPack(player).ok).toBe(true);
  });
});

describe('loja com pool personalizado', () => {
  it('refaz ofertas antigas fora do pool sem cobrar e preserva pacote pago', () => {
    const rules = createStandardRules();
    rules.pool.rarities = ['gold'];
    rules.pool.minOverall = 80;
    const player = seat();
    const bronze = PLAYERS.find(card => card.rarity === 'bronze' && !player.team.players.some(existing => existing.id === card.id))!;
    player.playerPackOfferIds = { bronze: [bronze.id] };
    player.playerPackOfferRoundKeys = { bronze: 'league:1' };
    const offered = seatRules.ensurePlayerPackOffers(player, { ...open, rules });
    expect(offered.points).toBe(player.points);
    expect(offered.playerPackOfferIds?.bronze).toEqual([]);
    const result = seatRules.openPlayerPack(offered, { ...open, rules }, 'bronze');
    expect(result.ok).toBe(false);
    expect(offered.points).toBe(player.points);
    player.pendingPackReveal = { kind: 'bronze', card: bronze };
    const claimed = seatRules.claimPlayerPack(player);
    expect(claimed.ok).toBe(true);
  });

  it('não cobra Caça-Talentos se nenhuma carta atende aos filtros', () => {
    const rules = createStandardRules();
    rules.pool.maxOverall = 70;
    const player = seat();
    const result = seatRules.openScoutPack(player, { ...open, rules }, 'ST');
    expect(result.ok).toBe(false);
    expect(player.points).toBe(1000);
  });
});

describe('seat rules — shop', () => {
  it('rejects a stale mission offer forbidden by custom rules', () => {
    const rules = createStandardRules();
    rules.traits.allowed = [];
    const player = seat();
    player.missions = { ...player.missions, boardIds: ['noe_win', 'first_win', 'clean_sheet_win', 'win_by_one', 'convincing_win'] };
    const board = { seed: 'seat', cycle: 'L1' };
    expect(seatRules.acceptMissionOnBoard(player, { ...open, rules }, board, 'noe_win').ok).toBe(false);
    expect(seatRules.acceptMissionOnBoard(player, open, board, 'noe_win').ok).toBe(true);
  });

  it('changing coach charges once and mirrors the balance on the team', () => {
    const result = seatRules.changeCoach(seat(), open, 'klopp');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.seat.points).toBe(1000 - SHOP_COSTS.changeCoach);
    expect(result.seat.team.coachId).toBe('klopp');
    expect(result.seat.team.credits).toBe(result.seat.points);
    expect(seatRules.changeCoach(result.seat, open, 'klopp').ok).toBe(false); // same coach
  });

  it('the shop is closed outside the league/knockout hubs', () => {
    expect(seatRules.changeCoach(seat(), closed, 'klopp').ok).toBe(false);
    expect(seatRules.openScoutPack(seat(), closed, 'ST').ok).toBe(false);
  });

  it('blocks retired traits when buying and still removes them from old cards', () => {
    const start = seat();
    const original = stripVariant(start.team.players[0]);
    start.team.players[0] = original;
    expect(seatRules.turbinar(start, open, original.id, 'fazTudo', {}).ok).toBe(false);
    expect(seatRules.turbinar(start, open, original.id, 'goleador', {}).ok).toBe(true);
    start.team.players[0] = applyShopVariant(original, 'fazTudo');
    const removed = seatRules.removeVariant(start, open, original.id);
    expect(removed.ok).toBe(true);
    if (removed.ok) expect(removed.seat.team.players[0].fazTudo).toBeUndefined();
  });

  it('reports insufficient credits with the amount needed', () => {
    const result = seatRules.openUniquePack(seat(10), open, UNIQUE_CARDS[0].id);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain(String(SHOP_COSTS.uniqueCard));
  });

  it('a stale scout choice keeps the paid pack reserved', () => {
    const opened = seatRules.openScoutPack(seat(), open, 'ST');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.seat.points).toBe(1000 - SHOP_COSTS.scout);
    const stale = seatRules.pickScoutPack(opened.seat, 'not-an-offered-card');
    expect(stale.ok).toBe(false);
    const picked = seatRules.pickScoutPack(opened.seat, opened.seat.pendingPack!.options[0].id);
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    expect(picked.seat.pendingPack).toBeNull();
    expect(picked.seat.team.players).toHaveLength(opened.seat.team.players.length + 1);
  });

  it('Escolher Única custa 900 e a Única vai para o banco ao confirmar a revelação', () => {
    const owned = UNIQUE_CARDS.map(card => card.id);
    const mine = { ...seat(), eventUniqueIds: owned };
    const opened = seatRules.openUniquePack(mine, open, owned[2]);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(SHOP_COSTS.uniqueCard).toBe(900);
    expect(opened.seat.points).toBe(1000 - 900);
    expect(opened.seat.pendingUniquePack!.id).toBe(owned[2]);
    const claimed = seatRules.claimUniquePack(opened.seat);
    expect(claimed.ok).toBe(true);
    if (!claimed.ok) return;
    expect(claimed.seat.team.players.some(card => card.id === owned[2])).toBe(true);
    expect(claimed.seat.pendingUniquePack).toBeNull();
  });

  it('qualquer Única da conta pode ser escolhida, a primeira e a última da coleção', () => {
    const owned = UNIQUE_CARDS.map(card => card.id);
    for (const id of [owned[0], owned[owned.length - 1]]) {
      expect(seatRules.openUniquePack({ ...seat(5000), eventUniqueIds: owned }, open, id).ok).toBe(true);
    }
  });

  it('uma Única que a conta não tem, ou que já está no elenco, não pode ser escolhida e nada é cobrado', () => {
    const mine = { ...seat(), eventUniqueIds: UNIQUE_CARDS.slice(0, 6).map(card => card.id) };
    expect(seatRules.openUniquePack(mine, open, UNIQUE_CARDS[8].id).ok).toBe(false);
    expect(seatRules.openUniquePack(mine, open, 'not_a_card').ok).toBe(false);
    const inSquad = { ...mine, team: { ...mine.team, players: [...mine.team.players, { ...UNIQUE_CARDS[0] }] } };
    expect(seatRules.openUniquePack(inSquad, open, UNIQUE_CARDS[0].id).ok).toBe(false);
    expect(seatRules.openUniquePack({ ...mine, points: 899 }, open, UNIQUE_CARDS[1].id).ok).toBe(false);
  });

  it('a unique pack cannot be opened by an account that owns no Única', () => {
    expect(seatRules.openUniquePack(seat(), open, UNIQUE_CARDS[0].id).ok).toBe(false);
  });

  it('a Única não tem oferta para renovar', () => {
    const mine = { ...seat(), eventUniqueIds: UNIQUE_CARDS.map(card => card.id) };
    expect(seatRules.rerollPlayerPackOffer(mine, open, 'unique').ok).toBe(false);
  });

  it('training costs follow the Training Centre and add the boost', () => {
    const start = seat();
    const target = start.team.players[0];
    const result = seatRules.train(start, open, target.id, 'pace');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.seat.points).toBe(1000 - trainingCostForProject(1, 0));
    expect(result.seat.team.players[0].trainBoosts?.pace).toBe(3);
    expect(result.seat.team.players[0].trainCount).toBe(1);
  });

  it('round offers are stable within a round and refresh on the next one', () => {
    const first = seatRules.ensurePlayerPackOffers(seat(), open);
    expect(seatRules.ensurePlayerPackOffers(first, open)).toBe(first);
    const next = seatRules.ensurePlayerPackOffers(first, { shopOpen: true, roundKey: 'league:2' });
    expect(next.playerPackOfferRoundKeys?.gold).toBe('league:2');
  });
});

describe('seat rules — recruitment and lineup', () => {
  it('offers a free silver/bronze replacement for an unavailable starter even with zero credits and no bench', () => {
    const base = seat(0);
    const team = { ...base.team, credits: 0, players: base.team.players.slice(0, 11) };
    const starterIndex = team.players.findIndex(card => card.position !== 'GK');
    const starter = team.players[starterIndex];
    const discipline = {
      [availKey(team.id, starter.id)]: { yellows: 0, banned: 1, injured: 0 },
    };
    const target = getEmergencyReplacementTarget(team, discipline);

    expect(target?.starterId).toBe(starter.id);
    expect(target?.options.length).toBeGreaterThan(0);
    expect(target?.options.every(card => card.rarity === 'silver' || card.rarity === 'bronze')).toBe(true);

    const result = seatRules.emergencyReplace({ ...base, team }, discipline, starter.id, target!.options[0].id);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.seat.points).toBe(0);
    expect(result.seat.team.players).toHaveLength(12);
    expect(result.seat.team.players[starterIndex].id).toBe(target!.options[0].id);
    expect(result.seat.team.players[11].id).toBe(starter.id);
  });

  it('a recruitment pick adds the card once and closes a single-pick offer', () => {
    const base = seat();
    const ownedIds = new Set(base.team.players.map(card => card.id));
    const options = PLAYERS.filter(card => !ownedIds.has(card.id)).slice(0, 3);
    const offered = { ...base, reinforcementOptions: options, reinforcementOffer: null };
    expect(seatRules.pickReinforcement(offered, false, options[0].id).ok).toBe(false);
    const picked = seatRules.pickReinforcement(offered, true, options[0].id);
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    expect(picked.seat.reinforcementOptions).toBeNull();
    expect(picked.seat.team.players.at(-1)?.id).toBe(options[0].id);
    expect(seatRules.pickReinforcement(offered, true, 'not-offered').ok).toBe(false);
  });

  it('a recruited card keeps the variant and traits it was offered with', () => {
    const base = seat();
    const ownedIds = new Set(base.team.players.map(card => card.id));
    const card = PLAYERS.find(option => !ownedIds.has(option.id))!;
    const variant = { ...card, estribado: true, overall: card.overall + 5, traits: ['finisher'] } as typeof card;
    const picked = seatRules.pickReinforcement({ ...base, reinforcementOptions: [variant], reinforcementOffer: null }, true, card.id);
    expect(picked.ok).toBe(true);
    if (!picked.ok) return;
    const added = picked.seat.team.players.at(-1)!;
    expect(added.estribado).toBe(true);
    expect(added.overall).toBe(card.overall + 5);
    expect(added.traits).toEqual(['finisher']);
  });

  it('swapping a role holder to the bench drops the role', () => {
    const base = seat();
    const captain = base.team.players[0].id;
    const withRoles = seatRules.setMatchRoles(base, { captain });
    expect(withRoles.ok).toBe(true);
    if (!withRoles.ok) return;
    const swapped = seatRules.swapLineup(withRoles.seat, 0, 11);
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    expect(swapped.seat.team.captain).toBeUndefined();
    expect(seatRules.swapLineup(base, 0, 0).ok).toBe(false);
  });

  it('takers must be outfield starters', () => {
    const base = seat();
    const gk = base.team.players.slice(0, 11).find(card => card.position === 'GK')!;
    const bench = base.team.players[11];
    expect(seatRules.setMatchRoles(base, { penaltyTaker: gk.id }).ok).toBe(false);
    expect(seatRules.setMatchRoles(base, { captain: bench.id }).ok).toBe(false);
    expect(seatRules.setMatchRoles(base, { captain: gk.id }).ok).toBe(true);
    expect(seatRules.setFormation(base, 'not-a-formation').ok).toBe(false);
    expect(seatRules.setPlayStyle(base, 'not-a-tactic').ok).toBe(false);
  });
});

describe('seat rules — event Únicas', () => {
  it('the owner can pick the event card and claim it', () => {
    const opened = seatRules.openUniquePack({ ...seat(5000), eventUniqueIds: ['ganso_unico'] }, open, 'ganso_unico');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.seat.pendingUniquePack?.id).toBe('ganso_unico');
    const claimed = seatRules.claimUniquePack(opened.seat);
    expect(claimed.ok).toBe(true);
    if (claimed.ok) expect(claimed.seat.team.players.some(card => card.id === 'ganso_unico')).toBe(true);
  });

  it('an event Única of another account cannot be picked', () => {
    expect(seatRules.openUniquePack({ ...seat(5000), eventUniqueIds: UNIQUE_CARDS.map(card => card.id) }, open, 'emerson_sheik_unico').ok).toBe(false);
  });
});

describe('seat rules — Escolher Única em competição personalizada', () => {
  const nations = Array.from(new Set(UNIQUE_CARDS.map(card => card.nation)));
  const owned = UNIQUE_CARDS.map(card => card.id);

  it('só deixa escolher Únicas que passam nos filtros de país e de nota das regras', () => {
    const rules = createStandardRules();
    rules.pool.nations = [nations[0]];
    const allowed = seatRules.offerableUniqueIds(owned, rules);
    expect(allowed.length).toBeGreaterThan(0);
    for (const id of allowed) expect(UNIQUE_CARDS.find(card => card.id === id)!.nation).toBe(nations[0]);
    const blocked = UNIQUE_CARDS.find(card => card.nation !== nations[0])!;
    expect(seatRules.openUniquePack({ ...seat(5000), eventUniqueIds: owned }, { ...open, rules }, blocked.id).ok).toBe(false);

    const top = Math.max(...UNIQUE_CARDS.map(card => card.overall));
    rules.pool.nations = [];
    rules.pool.minOverall = Math.min(95, top);
    for (const id of seatRules.offerableUniqueIds(owned, rules)) {
      expect(UNIQUE_CARDS.find(card => card.id === id)!.overall).toBeGreaterThanOrEqual(rules.pool.minOverall);
    }
  });

  it('sem nenhuma Única nos filtros a lista fica vazia, e sem regras nada muda', () => {
    const rules = createStandardRules();
    rules.pool.nations = ['Narnia'];
    expect(seatRules.offerableUniqueIds(owned, rules)).toEqual([]);
    expect(seatRules.offerableUniqueIds(owned, null)).toEqual(owned);
  });
});

describe('seat rules — preço da loja e venda nas regras personalizadas', () => {
  const withPrices = (shop: number, sell: number): seatRules.SeatContext => {
    const rules = createStandardRules();
    rules.economy.shopPricePct = shop;
    rules.economy.sellPricePct = sell;
    return { ...open, rules };
  };

  it('o técnico custa a porcentagem das regras e o oficial segue igual', () => {
    const half = seatRules.changeCoach(seat(), withPrices(50, 100), 'klopp');
    expect(half.ok && half.seat.points).toBe(1000 - Math.round(SHOP_COSTS.changeCoach / 2));
    const double = seatRules.changeCoach(seat(), withPrices(200, 100), 'klopp');
    expect(double.ok && double.seat.points).toBe(1000 - SHOP_COSTS.changeCoach * 2);
    const official = seatRules.changeCoach(seat(), open, 'klopp');
    expect(official.ok && official.seat.points).toBe(1000 - SHOP_COSTS.changeCoach);
  });

  it('o saldo curto para o preço ajustado recusa a compra', () => {
    expect(seatRules.changeCoach(seat(SHOP_COSTS.changeCoach + 5), withPrices(200, 100), 'klopp').ok).toBe(false);
  });

  it('permite uma troca de técnico gratuita com a loja em 0%', () => {
    const result = seatRules.changeCoach(seat(0), withPrices(0, 100), 'klopp');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.seat.points).toBe(0);
  });

  it('a venda de uma reserva paga a porcentagem das regras', () => {
    const base = seat(0);
    const reserve = base.team.players[11];
    const normal = seatRules.sellReserve(base, withPrices(100, 100), {}, reserve.id);
    const half = seatRules.sellReserve(base, withPrices(100, 50), {}, reserve.id);
    expect(normal.ok && half.ok).toBe(true);
    if (!normal.ok || !half.ok) return;
    expect(half.seat.points).toBe(Math.round(normal.seat.points / 2));
  });

  it('recusa um plano de jogo com gatilhos quando as regras desligam o plano', () => {
    const rules = createStandardRules();
    const plan = { triggers: [{ id: 't1', condition: 'losing', minute: 65, action: 'all_out_attack' }] };
    expect(seatRules.setMatchPlan(seat(0), plan, rules).ok).toBe(true);
    rules.match.tacticalPlan = false;
    expect(seatRules.setMatchPlan(seat(0), plan, rules).ok).toBe(false);
    expect(seatRules.setMatchPlan(seat(0), { triggers: [] }, rules).ok).toBe(true);
  });

  it('recusa a venda de reservas quando as regras a desligam', () => {
    const base = seat(0);
    const ctx = withPrices(100, 100);
    ctx.rules!.economy.sellPlayers = false;
    expect(seatRules.sellReserve(base, ctx, {}, base.team.players[11].id).ok).toBe(false);
  });
});
