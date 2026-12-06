// Server side of account events: progress from the stored history and the
// rewards they unlock (avatar frames, event Únicas, pitch skins). As with achievements, the
// history is the only source, so nothing the browser sends can grant a reward.

import {
  AVATAR_FRAME_BY_KEY,
  evaluateGameEvent,
  isAvatarFrameKey,
  eventObjectivesFor,
  GAME_EVENT_BY_ID,
  GAME_EVENTS,
  gameEventStatus,
  type EventObjectiveProgress,
  type GameEventStatus,
} from '../shared/game/events.js';
import { COACHES, EVENT_UNIQUE_CARDS, STORE_UNIQUE_CARDS, UNIQUE_CARDS } from '../shared/game/gameData.js';
import { NATIONAL_TEAM_CRESTS } from '../shared/game/crests.js';
import { isNameStyleKey } from '../shared/game/nameStyles.js';
import { isPitchSkinKey } from '../shared/game/pitchSkins.js';
import { isGoalSkinKey } from '../shared/game/goalSkins.js';
import { isClashSkinKey } from '../shared/game/clashSkins.js';
import { PROFILE_COVER_BY_KEY, isProfileCoverKey } from '../shared/profileCovers.js';
import { isEventProfileAvatarBackground, isProfileAvatarBackgroundKey } from '../shared/profileAppearance.js';
import { loadOwnedCovers } from './album.js';
import { loadCareerInWindow } from './achievements.js';
import { grantItemsOnceStatements } from './inventory.js';
import { loadCheckpoint, saveCheckpoint, signatureOf } from './sync-checkpoint.js';

export interface FrameUnlock {
  frameKey: string;
  eventId: string;
}

export interface AvatarBackgroundUnlock {
  backgroundKey: string;
  eventId: string;
}

export interface ProfileCoverUnlock {
  coverKey: string;
  eventId: string;
}

export interface EventCardUnlock {
  cardId: string;
  eventId: string;
}

export interface EventCrestUnlock {
  crestId: string;
  eventId: string;
}

export interface EventCoachUnlock {
  coachId: string;
  eventId: string;
}

export interface EventChoiceState {
  key: string;
  label: string;
  cardId?: string;
  rewardClashSkinKey?: string;
  clashSkinUnlocked?: boolean;
  crestId: string;
  /** Goals of this option, so the player can compare before choosing. */
  objectives: string[];
}

export interface GameEventState {
  id: string;
  name: string;
  description: string;
  startsAt: number;
  endsAt: number;
  status: GameEventStatus;
  frameKey: string | null;
  rewardProfileCoverKey: string | null;
  coverUnlocked: boolean;
  /** Name style granted automatically on completion (null = not that kind of event). */
  rewardNameStyleKey: string | null;
  nameStyleUnlocked: boolean;
  /** Choice events: the options and the one this account picked. */
  choices: EventChoiceState[] | null;
  /** Choice events: the club picked. Reward-choice events: the name style picked. */
  chosenKey: string | null;
  /** Name styles to pick from once the objectives are done (null = not that kind of event). */
  rewardNameStyles: string[] | null;
  objectives: EventObjectiveProgress[];
  completed: boolean;
  frameUnlocked: boolean;
  /** Regular events that give an event Única (null = not that kind of event). */
  rewardCardId: string | null;
  cardUnlocked: boolean;
  /** National-team crest rewarded by a regular event (null = not that kind of event). */
  rewardCrestId: string | null;
  crestUnlocked: boolean;
  /** Pitch skin rewarded by the event (null = not that kind of event). */
  rewardPitchKey: string | null;
  pitchUnlocked: boolean;
  rewardCoachId: string | null;
  coachUnlocked: boolean;
  /** Skin da abertura da partida dada pelo evento (null = não é esse tipo de evento). */
  rewardClashSkinKey: string | null;
  clashSkinUnlocked: boolean;
}

const ACCOUNT_EXCLUSIVE_CARD_IDS = new Set([...EVENT_UNIQUE_CARDS, ...STORE_UNIQUE_CARDS].map(card => card.id));
const EVENT_COACH_IDS = new Set(COACHES.filter(coach => coach.eventOnly).map(coach => coach.id));

export async function loadOwnedFrames(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT frame_key FROM user_frames WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ frame_key: string }>();
  return rows.results.map(row => row.frame_key).filter(isAvatarFrameKey);
}

/** Profile backgrounds earned from account events. */
export async function loadOwnedAvatarBackgrounds(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT background_key FROM user_avatar_backgrounds WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ background_key: string }>();
  return rows.results.map(row => row.background_key).filter(key => isProfileAvatarBackgroundKey(key) && isEventProfileAvatarBackground(key));
}

/** Exclusive cards this account owns: event Únicas and weekly-store cards. */
export async function loadOwnedEventCards(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT card_id FROM user_event_cards WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ card_id: string }>();
  return rows.results.map(row => row.card_id).filter(id => ACCOUNT_EXCLUSIVE_CARD_IDS.has(id));
}

/**
 * Every Única this account owns: the event and store ones it unlocked plus the general ones it has in its album.
 * Only these can be offered in a competition's Pacote Único (the general ones are no longer handed to everyone).
 */
export async function loadOwnedUniqueCards(db: D1Database, userId: string): Promise<string[]> {
  const [eventCards, stickers] = await Promise.all([
    loadOwnedEventCards(db, userId),
    db.prepare('SELECT card_id FROM user_stickers WHERE user_id = ?').bind(userId).all<{ card_id: string }>(),
  ]);
  const generalIds = new Set(UNIQUE_CARDS.map(card => card.id));
  const owned = new Set(eventCards);
  for (const row of stickers.results) if (generalIds.has(row.card_id)) owned.add(row.card_id);
  return Array.from(owned);
}

/** Coaches permanently unlocked through their dedicated account events. */
export async function loadOwnedEventCoaches(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT coach_id FROM user_event_coaches WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ coach_id: string }>();
  return rows.results.map(row => row.coach_id).filter(id => EVENT_COACH_IDS.has(id));
}

/** National-team crests the account permanently unlocked through events. */
export async function loadOwnedEventCrests(db: D1Database, userId: string): Promise<string[]> {
  const nationalIds = new Set(NATIONAL_TEAM_CRESTS.map(crest => crest.id));
  const rows = await db.prepare('SELECT crest_id FROM user_event_crests WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ crest_id: string }>();
  return rows.results.map(row => row.crest_id).filter(id => nationalIds.has(id));
}

/** Name styles this account unlocked. */
export async function loadOwnedNameStyles(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT style_key FROM user_name_styles WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ style_key: string }>();
  return rows.results.map(row => row.style_key).filter(isNameStyleKey);
}

/** Goal screen skins this account owns (season pass or events). */
/** Skins do Confronto (abertura da partida) da conta. */
export async function loadOwnedClashSkins(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT skin_key FROM user_clash_skins WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ skin_key: string }>();
  return rows.results.map(row => row.skin_key).filter(isClashSkinKey);
}

export async function loadOwnedGoalSkins(db: D1Database, userId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT skin_key FROM user_goal_skins WHERE user_id = ? ORDER BY unlocked_at').bind(userId).all<{ skin_key: string }>();
  return rows.results.map(row => row.skin_key).filter(isGoalSkinKey);
}

async function loadChoices(db: D1Database, userId: string): Promise<Map<string, string>> {
  const rows = await db.prepare('SELECT event_id, choice_key FROM user_event_choices WHERE user_id = ?').bind(userId).all<{ event_id: string; choice_key: string }>();
  return new Map(rows.results.map(row => [row.event_id, row.choice_key]));
}

/**
 * Records the account's option in a choice event. The choice is for good: it
 * can only be made once, while the event is running.
 */
export async function chooseEventOption(db: D1Database, userId: string, eventId: string, choiceKey: unknown, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  const event = GAME_EVENT_BY_ID.get(eventId);
  if (event?.rewardNameStyles) {
    // The reward is picked after the objectives are done, so it can still be
    // picked after the event ended (only competitions inside the window count).
    if (typeof choiceKey !== 'string' || !event.rewardNameStyles.includes(choiceKey)) return { error: 'invalid_choice' };
    if (gameEventStatus(event, now) === 'upcoming') return { error: 'event_not_active' };
    if (!evaluateGameEvent(event, await loadCareerInWindow(db, userId, event.startsAt, event.endsAt)).completed) return { error: 'event_not_completed' };
    const result = await db.prepare('INSERT OR IGNORE INTO user_event_choices (user_id, event_id, choice_key, chosen_at) VALUES (?, ?, ?, ?)')
      .bind(userId, eventId, choiceKey, now).run();
    if ((result.meta?.changes ?? 0) === 0) return { error: 'already_chosen' };
    await db.prepare('INSERT OR IGNORE INTO user_name_styles (user_id, style_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)')
      .bind(userId, choiceKey, eventId, now).run();
    return { ok: true };
  }
  if (!event?.choices) return { error: 'event_not_found' };
  if (gameEventStatus(event, now) !== 'active') return { error: 'event_not_active' };
  if (typeof choiceKey !== 'string' || !event.choices.some(choice => choice.key === choiceKey)) return { error: 'invalid_choice' };
  const result = await db.prepare('INSERT OR IGNORE INTO user_event_choices (user_id, event_id, choice_key, chosen_at) VALUES (?, ?, ?, ?)')
    .bind(userId, eventId, choiceKey, now).run();
  if ((result.meta?.changes ?? 0) === 0) return { error: 'already_chosen' };
  return { ok: true };
}

type EventEvaluation = ReturnType<typeof evaluateGameEvent>;

/** Reads the evaluations stored with a checkpoint; anything unexpected means "evaluate again". */
function parseEvaluations(payload: string | null, started: readonly (typeof GAME_EVENTS)[number][]): Record<string, EventEvaluation> | null {
  if (!payload) return null;
  try {
    const parsed: unknown = JSON.parse(payload);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const stored = parsed as Record<string, EventEvaluation>;
    // An event that has started must have a stored evaluation, and its shape must be the current one.
    const valid = started.every(event => Array.isArray(stored[event.id]?.objectives) && typeof stored[event.id]?.completed === 'boolean');
    return valid ? stored : null;
  } catch {
    return null;
  }
}

/** Bump when the career facts events read change in a way event definitions cannot show. */
const EVENT_SYNC_REVISION = 3;

let definitionsMemo: { count: number; signature: string } | null = null;
/** Digest of what the started events grant and require (objective functions included), memoized per started count. */
function eventDefinitionsSignature(started: readonly (typeof GAME_EVENTS)[number][]): string {
  if (definitionsMemo?.count !== started.length) definitionsMemo = { count: started.length, signature: signatureOf(started) };
  return definitionsMemo.signature;
}

/**
 * Evaluates every started event and grants the rewards whose objectives are
 * all done. Only competitions inside each window count, so checking after the
 * end still rewards what was achieved in time. Returns what was unlocked now.
 */
export async function syncEventRewards(db: D1Database, userId: string, now = Date.now()): Promise<{ states: GameEventState[]; unlocked: FrameUnlock[]; backgroundsUnlocked: AvatarBackgroundUnlock[]; avatarBackgrounds: string[]; covers: string[]; coversUnlocked: ProfileCoverUnlock[]; cardsUnlocked: EventCardUnlock[]; crests: string[]; crestsUnlocked: EventCrestUnlock[]; pitchesUnlocked: Array<{ pitchKey: string; eventId: string }>; eventCoaches: string[]; coachesUnlocked: EventCoachUnlock[] }> {
  const started = GAME_EVENTS.filter(event => event.startsAt <= now);
  const [ownedFrameList, ownedBackgroundList, ownedCoverList, ownedCardList, ownedCrestList, choices, ownedPitchRows, ownedCoachList, ownedNameStyleList, ownedClashSkinList, checkpoint] = await Promise.all([
    loadOwnedFrames(db, userId),
    loadOwnedAvatarBackgrounds(db, userId),
    loadOwnedCovers(db, userId),
    loadOwnedEventCards(db, userId),
    loadOwnedEventCrests(db, userId),
    loadChoices(db, userId),
    db.prepare('SELECT pitch_key FROM user_pitches WHERE user_id = ?').bind(userId).all<{ pitch_key: string }>(),
    loadOwnedEventCoaches(db, userId),
    loadOwnedNameStyles(db, userId),
    loadOwnedClashSkins(db, userId),
    loadCheckpoint(db, userId, 'events'),
  ]);
  // Objectives read only the saved competitions and the account's choices. With the same event
  // definitions, counter and choices, the evaluation stored by the last full pass is still exact (and
  // it already granted everything), so the whole history is not read again. Unlocks below are still
  // derived from it, so a missing grant is repaired either way.
  const signature = checkpoint.competitions === null ? null : signatureOf([
    EVENT_SYNC_REVISION, eventDefinitionsSignature(started), checkpoint.competitions, Array.from(choices).sort(),
  ]);
  const cached = signature !== null && checkpoint.signature === signature ? parseEvaluations(checkpoint.payload, started) : null;
  const evaluations: Record<string, EventEvaluation> = {};
  const ownedPitches = new Set(ownedPitchRows.results.map(row => row.pitch_key));
  const pitchesUnlocked: Array<{ pitchKey: string; eventId: string }> = [];
  const ownedFrames = new Set(ownedFrameList);
  const ownedBackgrounds = new Set(ownedBackgroundList);
  const ownedCovers = new Set(ownedCoverList);
  const ownedCards = new Set(ownedCardList);
  const ownedCrests = new Set(ownedCrestList);
  const ownedCoaches = new Set(ownedCoachList);
  const ownedNameStyles = new Set(ownedNameStyleList);
  const ownedClashSkins = new Set(ownedClashSkinList);
  const clashSkinsUnlocked: Array<{ skinKey: string; eventId: string }> = [];
  const nameStylesUnlocked: Array<{ styleKey: string; eventId: string }> = [];
  const career = started.length > 0 && !cached
    ? await loadCareerInWindow(db, userId, Math.min(...started.map(event => event.startsAt)), Math.max(...started.map(event => event.endsAt)))
    : [];
  const unlocked: FrameUnlock[] = [];
  const backgroundsUnlocked: AvatarBackgroundUnlock[] = [];
  const coversUnlocked: ProfileCoverUnlock[] = [];
  const cardsUnlocked: EventCardUnlock[] = [];
  const crestsUnlocked: EventCrestUnlock[] = [];
  const coachesUnlocked: EventCoachUnlock[] = [];
  const itemGrants: ReturnType<D1Database['prepare']>[] = [];
  const revokedEventGrants: ReturnType<D1Database['prepare']>[] = [];
  const states: GameEventState[] = GAME_EVENTS.map(event => {
    const status = gameEventStatus(event, now);
    const chosenKey = event.choices || event.rewardNameStyles ? choices.get(event.id) ?? null : null;
    const chosen = event.choices?.find(choice => choice.key === chosenKey) ?? null;
    const evaluation: EventEvaluation = status === 'upcoming'
      ? { objectives: eventObjectivesFor(event, chosenKey).map(o => ({ id: o.id, label: o.label, progress: 0, target: o.target, done: false })), completed: false }
      : cached?.[event.id] ?? evaluateGameEvent(event, career, chosenKey);
    if (status !== 'upcoming') evaluations[event.id] = evaluation;
    const rewardCard = chosen?.cardId ?? event.rewardCardId ?? null;
    const rewardClashSkin = chosen?.rewardClashSkinKey ?? event.rewardClashSkinKey ?? null;
    if (event.id === 'noites-de-neon-2026' && !evaluation.completed
      && (ownedFrames.has(event.frameKey ?? '') || ownedCovers.has(event.rewardProfileCoverKey ?? '')
        || ownedCards.has(rewardCard ?? '') || ownedNameStyles.has(event.rewardNameStyleKey ?? ''))) {
      // A corrected event rule must also remove its old bundle and stop rendering equipped rewards.
      if (event.frameKey) {
        ownedFrames.delete(event.frameKey);
        revokedEventGrants.push(db.prepare('DELETE FROM user_frames WHERE user_id = ? AND frame_key = ? AND event_id = ?')
          .bind(userId, event.frameKey, event.id));
      }
      if (event.rewardProfileCoverKey) {
        ownedCovers.delete(event.rewardProfileCoverKey);
        revokedEventGrants.push(db.prepare('DELETE FROM user_covers WHERE user_id = ? AND cover_key = ? AND source = ?')
          .bind(userId, event.rewardProfileCoverKey, 'event'));
      }
      if (event.rewardNameStyleKey) {
        ownedNameStyles.delete(event.rewardNameStyleKey);
        revokedEventGrants.push(db.prepare('DELETE FROM user_name_styles WHERE user_id = ? AND style_key = ? AND event_id = ?')
          .bind(userId, event.rewardNameStyleKey, event.id));
      }
      if (rewardCard) {
        ownedCards.delete(rewardCard);
        revokedEventGrants.push(db.prepare(`DELETE FROM user_stickers WHERE user_id = ? AND card_id = ? AND copies = 1 AND spare = 0
          AND first_at = (SELECT unlocked_at FROM user_event_cards WHERE user_id = ? AND card_id = ? AND event_id = ?)`)
          .bind(userId, rewardCard, userId, rewardCard, event.id));
        revokedEventGrants.push(db.prepare('DELETE FROM user_event_cards WHERE user_id = ? AND card_id = ? AND event_id = ?')
          .bind(userId, rewardCard, event.id));
      }
      revokedEventGrants.push(db.prepare(`UPDATE profiles SET
        avatar_frame_key = CASE WHEN avatar_frame_key = ? THEN NULL ELSE avatar_frame_key END,
        name_style_key = CASE WHEN name_style_key = ? THEN NULL ELSE name_style_key END,
        cover_url = CASE WHEN cover_key = ? THEN NULL ELSE cover_url END,
        cover_key = CASE WHEN cover_key = ? THEN 'cover-01' ELSE cover_key END,
        updated_at = ?
        WHERE user_id = ? AND (avatar_frame_key = ? OR name_style_key = ? OR cover_key = ?)`)
        .bind(event.frameKey ?? '', event.rewardNameStyleKey ?? '', event.rewardProfileCoverKey ?? '',
          event.rewardProfileCoverKey ?? '', now, userId, event.frameKey ?? '', event.rewardNameStyleKey ?? '', event.rewardProfileCoverKey ?? ''));
    }
    if (evaluation.completed && event.frameKey && !ownedFrames.has(event.frameKey)) {
      unlocked.push({ frameKey: event.frameKey, eventId: event.id });
      ownedFrames.add(event.frameKey);
    }
    if (evaluation.completed && event.rewardProfileCoverKey
      && isProfileCoverKey(event.rewardProfileCoverKey)
      && PROFILE_COVER_BY_KEY.get(event.rewardProfileCoverKey)?.rewardOnly
      && !ownedCovers.has(event.rewardProfileCoverKey)) {
      coversUnlocked.push({ coverKey: event.rewardProfileCoverKey, eventId: event.id });
      ownedCovers.add(event.rewardProfileCoverKey);
    }
    if (evaluation.completed && event.rewardNameStyleKey && isNameStyleKey(event.rewardNameStyleKey) && !ownedNameStyles.has(event.rewardNameStyleKey)) {
      nameStylesUnlocked.push({ styleKey: event.rewardNameStyleKey, eventId: event.id });
      ownedNameStyles.add(event.rewardNameStyleKey);
    }
    // The Única of the event: the chosen option's, or the event's own.
    if (evaluation.completed && rewardCard && !ownedCards.has(rewardCard)) {
      cardsUnlocked.push({ cardId: rewardCard, eventId: event.id });
      ownedCards.add(rewardCard);
    }
    if (evaluation.completed && event.rewardPitchKey && isPitchSkinKey(event.rewardPitchKey) && !ownedPitches.has(event.rewardPitchKey)) {
      pitchesUnlocked.push({ pitchKey: event.rewardPitchKey, eventId: event.id });
      ownedPitches.add(event.rewardPitchKey);
    }
    if (evaluation.completed && rewardClashSkin && isClashSkinKey(rewardClashSkin) && !ownedClashSkins.has(rewardClashSkin)) {
      clashSkinsUnlocked.push({ skinKey: rewardClashSkin, eventId: event.id });
      ownedClashSkins.add(rewardClashSkin);
    }
    if (evaluation.completed && event.rewardCrestId && !ownedCrests.has(event.rewardCrestId)) {
      crestsUnlocked.push({ crestId: event.rewardCrestId, eventId: event.id });
      ownedCrests.add(event.rewardCrestId);
    }
    // Stackable items have no ownership key of their own: the grant reference keeps them to one per account.
    if (evaluation.completed && event.rewardItems?.length) {
      itemGrants.push(...grantItemsOnceStatements(db, userId, `event:${event.id}`, event.rewardItems, now));
    }
    if (evaluation.completed && event.rewardCoachId && EVENT_COACH_IDS.has(event.rewardCoachId) && !ownedCoaches.has(event.rewardCoachId)) {
      coachesUnlocked.push({ coachId: event.rewardCoachId, eventId: event.id });
      ownedCoaches.add(event.rewardCoachId);
    }
    return {
      id: event.id,
      name: event.name,
      description: event.description,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      status,
      frameKey: event.frameKey ?? null,
      rewardProfileCoverKey: event.rewardProfileCoverKey ?? null,
      coverUnlocked: !!event.rewardProfileCoverKey && ownedCovers.has(event.rewardProfileCoverKey),
      rewardNameStyleKey: event.rewardNameStyleKey ?? null,
      nameStyleUnlocked: !!event.rewardNameStyleKey && ownedNameStyles.has(event.rewardNameStyleKey),
      choices: event.choices?.map(choice => ({
        key: choice.key, label: choice.label, cardId: choice.cardId, rewardClashSkinKey: choice.rewardClashSkinKey,
        clashSkinUnlocked: !!choice.rewardClashSkinKey && ownedClashSkins.has(choice.rewardClashSkinKey),
        crestId: choice.crestId, objectives: choice.objectives.map(o => o.label),
      })) ?? null,
      chosenKey,
      rewardNameStyles: event.rewardNameStyles ? [...event.rewardNameStyles] : null,
      ...evaluation,
      frameUnlocked: !!event.frameKey && ownedFrames.has(event.frameKey),
      rewardCardId: event.rewardCardId ?? null,
      cardUnlocked: !!rewardCard && ownedCards.has(rewardCard),
      rewardCrestId: event.rewardCrestId ?? null,
      crestUnlocked: !!event.rewardCrestId && ownedCrests.has(event.rewardCrestId),
      rewardPitchKey: event.rewardPitchKey ?? null,
      pitchUnlocked: !!event.rewardPitchKey && ownedPitches.has(event.rewardPitchKey),
      rewardCoachId: event.rewardCoachId ?? null,
      coachUnlocked: !!event.rewardCoachId && ownedCoaches.has(event.rewardCoachId),
      rewardClashSkinKey: event.rewardClashSkinKey ?? null,
      clashSkinUnlocked: !!rewardClashSkin && ownedClashSkins.has(rewardClashSkin),
    };
  });
  const writes = [
    ...revokedEventGrants,
    ...unlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_frames (user_id, frame_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.frameKey, unlock.eventId, now)),
    ...coversUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_covers (user_id, cover_key, source, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.coverKey, 'event', now)),
    ...cardsUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.cardId, unlock.eventId, now)),
    ...pitchesUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_pitches (user_id, pitch_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.pitchKey, unlock.eventId, now)),
    ...clashSkinsUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_clash_skins (user_id, skin_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.skinKey, unlock.eventId, now)),
    ...crestsUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_event_crests (user_id, crest_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.crestId, unlock.eventId, now)),
    ...nameStylesUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_name_styles (user_id, style_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.styleKey, unlock.eventId, now)),
    ...coachesUnlocked.map(unlock => db.prepare(
      'INSERT OR IGNORE INTO user_event_coaches (user_id, coach_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)',
    ).bind(userId, unlock.coachId, unlock.eventId, now)),
    ...cardsUnlocked.map(unlock => db.prepare(`INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at)
      VALUES (?, ?, 1, 0, ?, ?) ON CONFLICT(user_id, card_id) DO NOTHING`).bind(userId, unlock.cardId, now, now)),
    ...itemGrants,
  ];
  if (writes.length > 0) await db.batch(writes);
  if (signature !== null && !cached) await saveCheckpoint(db, userId, 'events', signature, now, JSON.stringify(evaluations));
  return { states, unlocked, backgroundsUnlocked, avatarBackgrounds: Array.from(ownedBackgrounds), covers: Array.from(ownedCovers), coversUnlocked, cardsUnlocked, crests: Array.from(ownedCrests), crestsUnlocked, pitchesUnlocked, eventCoaches: Array.from(ownedCoaches), coachesUnlocked };
}
