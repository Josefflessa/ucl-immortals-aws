import { isEarnedReactionId, isReactionSet, normalizeReactionSet, ownedReactionIds, type ReactionId } from '../shared/reactions.js';
import { ttlMemo, ttlMemoResponse } from './ttl-cache';
import { DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, isEventProfileAvatarBackground, isProfileAvatarBackgroundKey } from '../shared/profileAppearance';
import { isBuiltInProfileAvatarKey, isProfileAvatarKey, normalizeProfileAvatarKey, profileCrestIdFromAvatarKey, profilePatronGodIdFromAvatarKey, profilePlayerIdFromAvatarKey } from '../shared/profileAvatars.js';
import { PROFILE_COVER_BY_KEY } from '../shared/profileCovers.js';
import { SHOWCASE_MAX_ITEMS, type ShowcaseItem } from '../shared/game/achievements.js';
import { getTeamEffectiveStats, type Team } from '../shared/game/gameEngine.js';
import { ALL_UNIQUE_CARDS, PLAYERS } from '../shared/game/gameData.js';
import { cardCareerStatsView, parseCardCompetitionCareerStats, type CardCareerStatsView, type CardCareerTotals, type CardCompetitionCareerStats } from '../shared/game/cardCareerStats.js';
import { postCompetitionFor, type PostCompetitionEnv } from './post-competition.js';
import { recordPlaytimeHeartbeat } from './playtime.js';
import { cardCareerStatUpserts } from './card-career-stats.js';
import {
  achievementRarity,
  automaticShowcase,
  ensureAchievementsCurrent,
  loadAchievements,
  loadShowcase,
  saveShowcase,
  syncAchievements,
  syncPlaytimeAchievement,
  claimAchievementRewards,
  isKnownAchievement,
  loadAchievementRewardClaims,
  achievementRewardKey,
} from './achievements.js';
import { chooseEventOption, loadOwnedAvatarBackgrounds, loadOwnedClashSkins, loadOwnedEventCards, loadOwnedFrames, loadOwnedGoalSkins, loadOwnedNameStyles, syncEventRewards } from './events.js';
import { isNameStyleKey } from '../shared/game/nameStyles.js';
import { isGoalSkinKey } from '../shared/game/goalSkins.js';
import { isClashSkinKey } from '../shared/game/clashSkins.js';
import { isAvatarFrameKey } from '../shared/game/events.js';
import { isClubRewardKey } from '../shared/game/clubRewards.js';
import { albumSummary, applyCopy, applyCopiesBatch, buyAmulet, buyAvatarFrame, buyDailyBannerCard, buyDailyBannerCards, buyNameStyle, buyPack, buyPitchSkin, buyProfileCover, equipPitchSkin, buyBanner2Card, buyBanner2Cards, buyHalloweenBannerCard, buyHalloweenBannerCards, dailyBannerRotations, ensureAlbum, loadChangedStickerIds, loadEquippedPitch, loadOwnedCovers, loadOwnedPitches, openItems, sellCopies, sellCopiesBatch, setCardMarks, syncAlbum, syncAlbumPagesForCards, syncCampaignGrants, banner2Rotations, halloweenBannerRotations, type ItemGrant } from './album.js';
import { MAX_ALBUM_LEVEL, albumCatalog, albumLevelForCard, isEventUniqueCard } from '../shared/game/album.js';
import { normalizeLastTeam, normalizeLastTeams, sameLastTeam, type LastTeams } from '../shared/game/lastTeam.js';
import { normalizeDreamTeam, type DreamTeam, type DreamTeamAlbumLevel } from '../shared/game/dreamTeam.js';
import { AMULET_SLOTS, amuletById, buildAmuletReport, isAmuletUsable, normalizeAmulets, type AmuletId, type AmuletReport } from '../shared/game/amulets.js';
import { recordSoloEventCardStarts, recordEventCardStartCounts } from './event-card-progression.js';
import { deleteRuleModel, listRuleModels, saveRuleModel } from './rule-models.js';
import { listCustomHistory, saveSoloCustomHistory } from './custom-history.js';
import { historyFilters } from './history-filters.js';
import { armedAmuletsUpdateStatement, loadInventoryItems, loadInventoryNews, loadInventoryNewsCount, markInventorySeen, refundAmulets, spendAmulets, armedWithout, saveArmedAmulets } from './inventory.js';
import { claimDailyReward, dailyRewardsView } from './daily-streak.js';
import { claimPatchNote, loadPatchClaims } from './patch-claims.js';
import { currentSeason, isValidSeason, seasonAt, seasonBounds } from '../shared/game/seasons.js';
import { claimPassLevel, loadSeasonPassState, purchasePassPremium, type SeasonPassError } from './season-pass.js';
import { claimSeasonReward, finalizeEndedSeasons, loadSeasonReward, scoreTotalsBinds, scoreTotalsSql, seasonFromUrl, SCORE_RANKING_ORDER } from './seasons.js';
import { friendRelationAction, friendRequestGate, friendsList, handleSocialRequest } from './social.js';
import { isPushConfigured, isValidPushEndpoint, sendPushToUser, type PushEnvironment, type PushNotice } from './push.js';
import { clearPresence, writePresence, type PresenceStatus } from './presence.js';
import { loadRivalry } from './rivalry.js';
import { choosePanteaoPatron, consecratePanteaoGod, loadPanteaoPatron } from './panteao.js';
import { OLIMPO_FRAME_SET, cardFrameSetFor } from '../shared/game/cardFrameSets.js';
import { drawMainEventCard, GALA_EVENT_ID, getMainEventState, loadMainEventOwnedItems, purchaseMainEventItem, syncMainEventCompetitionCredits } from './main-events.js';
import { MAIN_EVENTS, MAIN_EVENT_BY_ID } from '../shared/game/mainEvents.js';
import {
  competitionStagePoints,
  finishStageFromLegacyPoints,
  isCompetitionFinishStage,
  isRankedDifficulty,
  RANKED_DIFFICULTY_IDS,
  type CompetitionFinishStage,
  type RankedDifficultyId,
} from '../shared/game/competitionRanking.js';

const SESSION_COOKIE = 'ucl_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
// "Visto há X" só precisa de resolução de minutos: uma gravação a cada 5 min por pessoa.
const PRESENCE_LAST_SEEN_WRITE_INTERVAL_MS = 5 * 60_000;
const MAX_BIO_LENGTH = 240;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const KNOWN_CARD_IDS = new Set([...PLAYERS, ...ALL_UNIQUE_CARDS].map(card => card.id));
// Leituras caras que só mudam a exibição ficam em cache curto no Worker (server/ttl-cache.ts).
const PUBLIC_LIST_TTL_MS = 90_000;
const PUBLIC_PROFILE_TTL_MS = 60_000;
const DISPLAY_AGGREGATE_TTL_MS = 10 * 60_000;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
// Cloudflare Workers WebCrypto rejects PBKDF2 counts above 100,000.
const PBKDF2_ITERATIONS = 100_000;
const AUTH_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_LOCKOUT_MS = 5 * 60 * 1000;
const AUTH_MAX_FAILURES = 5;
export const ACCOUNT_PRESENCE_TTL_MS = 150_000;
export const ROOM_INVITATION_TTL_MS = 5 * 60_000;

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

type AccountEnv = PushEnvironment & Omit<PostCompetitionEnv, 'DB'> & {
  ROOM_DIRECTORY?: DurableObjectNamespace;
  RL_AUTH?: RateLimitBinding;
  RL_API_WRITE?: RateLimitBinding;
  RL_SOCIAL?: RateLimitBinding;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
};

type PushExecutionContext = Pick<ExecutionContext, 'waitUntil'>;

function schedulePush(
  env: AccountEnv,
  context: PushExecutionContext | undefined,
  userId: string,
  notice: PushNotice,
  ttlSeconds?: number,
): void {
  if (!context || !isPushConfigured(env)) return;
  context.waitUntil(sendPushToUser(env, userId, notice, ttlSeconds));
}

function parseJsonArray(value: string | null | undefined): unknown {
  try { return value ? JSON.parse(value) : null; } catch { return null; }
}

interface AuthenticatedAccount {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarKey: string;
  avatarBackgroundKey: string;
  /** Event frame drawn around the avatar (null = none). */
  avatarFrameKey: string | null;
  /** Font + effect the display name is shown with (null = default). */
  nameStyleKey: string | null;
  /** Goal screen skin (null = the default screen). */
  goalSkinKey: string | null;
  /** Skin da abertura da partida (null = a abertura padrão). */
  clashSkinKey: string | null;
  /** As 8 reações levadas para a partida, em ordem. */
  reactionKeys: ReactionId[];
  /** Reações ganhas (passe, eventos), além das 8 iniciais. */
  ownedReactionKeys: string[];
  /** Amuletos aplicados no Inventário: valem para a próxima competição salva (até AMULET_SLOTS). */
  armedAmulets: AmuletId[];
  /** Raw profile snapshot used to avoid clearing a newer apply/cancel action during a save. */
  armedAmuletsRaw: string | null;
  /** Último time iniciado, por tipo de competição (oficial e personalizada). */
  lastTeams: LastTeams;
  dreamTeam: DreamTeam | null;
  coverKey: string;
  favoriteCrestId: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  visibility: 'public' | 'friends' | 'private';
  createdAt: number;
  /** Likes other players gave this profile. */
  likeCount: number;
  stats: AccountStats;
}

interface FinishCounts {
  leaguePhase: number;
  playoff: number;
  roundOf16: number;
  quarterfinal: number;
  semifinal: number;
  runnerUp: number;
  champion: number;
}

interface AccountStats {
  competitionsCompleted: number;
  titles: number;
  finishCounts: FinishCounts;
  /** Same counts split by difficulty (only difficulties with campaigns). */
  finishCountsByDifficulty: Partial<Record<RankedDifficultyId, FinishCounts>>;
  wins: number;
  draws: number;
  losses: number;
  goals: number;
  assists: number;
  saves: number;
  highestEffectiveOverall: number;
  highestDifficultyId: string | null;
}

interface UserRow {
  id: string;
  email: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_key: string;
  avatar_background_key: string;
  avatar_frame_key: string | null;
  name_style_key: string | null;
  goal_skin_key?: string | null;
  clash_skin_key?: string | null;
  reaction_keys?: string | null;
  armed_amulets?: string | null;
  last_team?: string | null;
  dream_team?: string | null;
  owned_reactions?: string | null;
  cover_key: string;
  favorite_crest_id: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  visibility: 'public' | 'friends' | 'private';
  created_at: number;
  like_count?: number;
  competitions_completed?: number;
  titles?: number;
  finish_breakdown?: string | null;
  wins?: number;
  draws?: number;
  losses?: number;
  goals?: number;
  assists?: number;
  saves?: number;
  highest_effective_overall?: number;
  highest_difficulty_id?: string | null;
}

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

function randomToken(bytes = 32): string {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return base64url(values);
}

function base64url(value: ArrayBuffer | Uint8Array): string {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

async function sha256(value: string): Promise<string> {
  return base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('cookie') ?? '';
  return Object.fromEntries(header.split(';').map(part => {
    const index = part.indexOf('=');
    if (index < 0) return ['', ''];
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
}

function isLocalRequest(request: Request): boolean {
  // Na AWS sem domínio/HTTPS (demonstração em HTTP no IP da EC2) o cookie não pode ser Secure.
  if ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.ALLOW_INSECURE_COOKIES === '1') return true;
  const hostname = new URL(request.url).hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function sessionCookie(token: string, maxAge = SESSION_TTL_SECONDS, secure = true): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly;${secure ? ' Secure;' : ''} SameSite=Lax`;
}

function normalizeUsername(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .slice(0, 24);
}

async function deriveSecret(secret: string, salt: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return base64url(bits);
}

async function hashSecret(secret: string): Promise<string> {
  const salt = randomToken(16);
  const digest = await deriveSecret(secret, salt);
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${salt}$${digest}`;
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

async function verifySecret(secret: string, encoded: string | null | undefined): Promise<boolean> {
  if (!encoded) return false;
  const [algorithm, iterationsText, salt, expected] = encoded.split('$');
  const iterations = Number(iterationsText);
  if (algorithm !== 'pbkdf2-sha256' || !Number.isSafeInteger(iterations) || !salt || !expected) return false;
  const actual = await deriveSecret(secret, salt, iterations);
  return constantTimeEqual(actual, expected);
}

function passwordError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;
  return null;
}

const FINISH_COUNT_KEY: Record<CompetitionFinishStage, keyof FinishCounts> = {
  champion: 'champion',
  runnerUp: 'runnerUp',
  semifinalist: 'semifinal',
  quarterfinalist: 'quarterfinal',
  roundOf16: 'roundOf16',
  playoff: 'playoff',
  leaguePhase: 'leaguePhase',
};

function emptyFinishCounts(): FinishCounts {
  return { leaguePhase: 0, playoff: 0, roundOf16: 0, quarterfinal: 0, semifinal: 0, runnerUp: 0, champion: 0 };
}

/** Parses the [difficulty, stage, count] triples aggregated by ACCOUNT_SELECT. */
function finishCountsFromBreakdown(raw: string | null | undefined): Pick<AccountStats, 'finishCounts' | 'finishCountsByDifficulty'> {
  const finishCounts = emptyFinishCounts();
  const finishCountsByDifficulty: AccountStats['finishCountsByDifficulty'] = {};
  let entries: unknown = [];
  try {
    entries = raw ? JSON.parse(raw) : [];
  } catch {
    entries = [];
  }
  if (!Array.isArray(entries)) return { finishCounts, finishCountsByDifficulty };
  for (const entry of entries) {
    if (!Array.isArray(entry)) continue;
    const [difficultyId, stage, rawCount] = entry;
    const count = Number(rawCount);
    if (!isCompetitionFinishStage(stage) || !Number.isSafeInteger(count) || count <= 0) continue;
    const key = FINISH_COUNT_KEY[stage];
    finishCounts[key] += count;
    if (isRankedDifficulty(difficultyId)) {
      const perDifficulty = finishCountsByDifficulty[difficultyId] ?? emptyFinishCounts();
      perDifficulty[key] += count;
      finishCountsByDifficulty[difficultyId] = perDifficulty;
    }
  }
  return { finishCounts, finishCountsByDifficulty };
}

function statsFromRow(row: UserRow): AccountStats {
  return {
    competitionsCompleted: Number(row.competitions_completed ?? 0),
    titles: Number(row.titles ?? 0),
    ...finishCountsFromBreakdown(row.finish_breakdown),
    wins: Number(row.wins ?? 0),
    draws: Number(row.draws ?? 0),
    losses: Number(row.losses ?? 0),
    goals: Number(row.goals ?? 0),
    assists: Number(row.assists ?? 0),
    saves: Number(row.saves ?? 0),
    highestEffectiveOverall: Number(row.highest_effective_overall ?? 0),
    highestDifficultyId: row.highest_difficulty_id ?? null,
  };
}

function accountFromRow(row: UserRow): AuthenticatedAccount {
  const ownedReactions = (row.owned_reactions ?? '').split(',').filter(isEarnedReactionId);
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarKey: normalizeProfileAvatarKey(row.avatar_key),
    avatarBackgroundKey: row.avatar_background_key ?? DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY,
    avatarFrameKey: isAvatarFrameKey(row.avatar_frame_key) ? row.avatar_frame_key : null,
    nameStyleKey: isNameStyleKey(row.name_style_key) ? row.name_style_key : null,
    goalSkinKey: isGoalSkinKey(row.goal_skin_key) ? row.goal_skin_key : null,
    clashSkinKey: isClashSkinKey(row.clash_skin_key) ? row.clash_skin_key : null,
    reactionKeys: normalizeReactionSet(parseJsonArray(row.reaction_keys), ownedReactionIds(ownedReactions)),
    ownedReactionKeys: ownedReactions,
    armedAmulets: normalizeAmulets(parseJsonArray(row.armed_amulets)),
    armedAmuletsRaw: row.armed_amulets ?? null,
    lastTeams: normalizeLastTeams(parseJsonArray(row.last_team)),
    dreamTeam: normalizeDreamTeam(parseJsonArray(row.dream_team)),
    coverKey: row.cover_key,
    favoriteCrestId: row.favorite_crest_id,
    avatarUrl: row.avatar_url ?? null,
    coverUrl: row.cover_url ?? null,
    visibility: row.visibility,
    createdAt: Number(row.created_at),
    likeCount: Number(row.like_count ?? 0),
    stats: statsFromRow(row),
  };
}

async function isProfileAvatarUnlocked(db: D1Database, userId: string, avatarKey: string): Promise<boolean> {
  if (isBuiltInProfileAvatarKey(avatarKey)) return true;

  // Foto de patrono: só a do deus que a conta escolheu (uma leitura por chave primária).
  const patronGod = profilePatronGodIdFromAvatarKey(avatarKey);
  if (patronGod) return (await loadPanteaoPatron(db, userId)) === patronGod;

  const playerId = profilePlayerIdFromAvatarKey(avatarKey);
  if (playerId) {
    if (!albumCatalog().stickers.has(playerId)) return false;
    const sticker = await db.prepare(`SELECT s.copies, COALESCE(p.matches, 0) AS event_matches
      FROM user_stickers s
      LEFT JOIN user_event_card_progress p ON p.user_id = s.user_id AND p.card_id = s.card_id
      WHERE s.user_id = ? AND s.card_id = ?`).bind(userId, playerId)
      .first<{ copies: number; event_matches: number }>();
    return !!sticker && albumLevelForCard(playerId, sticker.copies, sticker.event_matches) === MAX_ALBUM_LEVEL;
  }

  const clubId = profileCrestIdFromAvatarKey(avatarKey);
  if (!clubId) return false;
  const page = albumCatalog().pageById.get(`club:${clubId}`);
  if (!page || page.kind !== 'club' || page.clubId !== clubId) return false;
  const completed = await db.prepare('SELECT 1 AS ok FROM user_album_pages WHERE user_id = ? AND page_id = ?')
    .bind(userId, page.id).first<{ ok: number }>();
  return !!completed;
}

const RANKED_DIFFICULTY_SQL = RANKED_DIFFICULTY_IDS.map(id => `'${id}'`).join(', ');

const ACCOUNT_SELECT = (includeFinishBreakdown = true) => `
  SELECT u.id, u.email, p.username, p.display_name, p.bio, p.avatar_key, p.avatar_background_key, p.avatar_frame_key, p.name_style_key, p.goal_skin_key, p.clash_skin_key, p.reaction_keys, p.armed_amulets, p.last_team, p.dream_team,
         (SELECT GROUP_CONCAT(ur.reaction_key) FROM user_reactions ur WHERE ur.user_id = u.id) AS owned_reactions,
         p.cover_key, p.favorite_crest_id, p.avatar_url, p.cover_url, p.visibility, p.created_at,
         (SELECT COUNT(*) FROM profile_likes pl WHERE pl.user_id = u.id) AS like_count,
         COALESCE(s.competitions_completed, 0) AS competitions_completed,
         COALESCE(s.titles, 0) AS titles,
         ${includeFinishBreakdown ? `(SELECT json_group_array(json_array(finishes.difficulty_id, finishes.finish_stage, finishes.finishes))
            FROM (
              SELECT difficulty_id, finish_stage, COUNT(*) AS finishes
                FROM competition_history
               WHERE user_id = u.id AND finish_stage IS NOT NULL
               GROUP BY difficulty_id, finish_stage
            ) finishes) AS finish_breakdown,` : ''}
         COALESCE(s.wins, 0) AS wins,
         COALESCE(s.draws, 0) AS draws,
         COALESCE(s.losses, 0) AS losses,
         COALESCE(s.goals, 0) AS goals,
         COALESCE(s.assists, 0) AS assists,
         COALESCE(s.saves, 0) AS saves,
         COALESCE(s.highest_effective_overall, 0) AS highest_effective_overall,
         s.highest_difficulty_id
    FROM users u
    JOIN profiles p ON p.user_id = u.id
    LEFT JOIN profile_stats s ON s.user_id = u.id
`;

async function accountById(db: D1Database, userId: string): Promise<AuthenticatedAccount | null> {
  const row = await db.prepare(`${ACCOUNT_SELECT()} WHERE u.id = ?`).bind(userId).first<UserRow>();
  return row ? accountFromRow(row) : null;
}

export async function authenticatedAccount(request: Request, env: AccountEnv, includeFinishBreakdown = false): Promise<AuthenticatedAccount | null> {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const tokenHash = await sha256(token);
  const now = Date.now();
  const row = await env.DB.prepare(`${ACCOUNT_SELECT(includeFinishBreakdown)}
    JOIN sessions sess ON sess.user_id = u.id
    WHERE sess.token_hash = ? AND sess.expires_at > ?`).bind(tokenHash, now).first<UserRow>();
  if (!row) return null;
  return accountFromRow(row);
}

async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomToken(32);
  const now = Date.now();
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR user_id = ?').bind(now, userId).run();
  await db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256(token), userId, now + SESSION_TTL_SECONDS * 1000, now, now).run();
  return token;
}

// Corpos JSON comuns são pequenos: o teto evita ler megabytes em memória por requisição (o save solo tem leitura própria).
const MAX_JSON_BODY_BYTES = 256 * 1024;

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = JSON.parse(await readBoundedText(request, MAX_JSON_BODY_BYTES));
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

const SOLO_CAMPAIGN_VERSION = 1;
const MAX_SOLO_CAMPAIGN_JSON_BYTES = 32 * 1024 * 1024;
const MAX_SOLO_CAMPAIGN_COMPRESSED_BYTES = 16 * 1024 * 1024;
const SOLO_CAMPAIGN_CHUNK_BYTES = 900_000;
const SOLO_CAMPAIGN_PHASES = new Set([
  'crest', 'coach', 'formation', 'draft', 'squad_review', 'league', 'knockout', 'match_sim', 'report',
]);

async function readBoundedText(request: Request, maxBytes: number): Promise<string> {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) throw new RangeError('request_too_large');
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new RangeError('request_too_large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function exactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function gzipBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const compressed = new Blob([exactArrayBuffer(bytes)]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(compressed).arrayBuffer());
}

async function gunzipBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const expanded = new Blob([exactArrayBuffer(bytes)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(expanded).arrayBuffer());
}

function splitBytes(bytes: Uint8Array, chunkSize: number): Uint8Array[] {
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += chunkSize) {
    chunks.push(bytes.subarray(offset, Math.min(offset + chunkSize, bytes.byteLength)));
  }
  return chunks;
}

function blobBytes(value: unknown): Uint8Array | null {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}

async function accountSoloCampaign(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const row = await env.DB.prepare(`SELECT version, saved_at, chunk_count
    FROM solo_campaign_saves WHERE user_id = ?`).bind(account.id)
    .first<{ version: number; saved_at: number; chunk_count: number }>();
  if (!row) return json({ campaign: null });
  try {
    const chunkCount = Number(row.chunk_count);
    if (!Number.isSafeInteger(chunkCount) || chunkCount < 1 || chunkCount > 32) {
      return json({ error: 'solo_campaign_unavailable' }, 500);
    }
    const chunkRows = await env.DB.prepare(`SELECT chunk_index, chunk_data
      FROM solo_campaign_save_chunks WHERE user_id = ? AND saved_at = ? ORDER BY chunk_index`)
      .bind(account.id, Number(row.saved_at)).all<{ chunk_index: number; chunk_data: unknown }>();
    if (chunkRows.results.length !== chunkCount) return json({ error: 'solo_campaign_unavailable' }, 500);
    const chunks = chunkRows.results.map((chunk, index) => {
      if (Number(chunk.chunk_index) !== index) throw new Error('missing campaign chunk');
      const bytes = blobBytes(chunk.chunk_data);
      if (!bytes || bytes.byteLength > SOLO_CAMPAIGN_CHUNK_BYTES) throw new Error('invalid campaign chunk');
      return bytes;
    });
    const compressedLength = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
    if (compressedLength > MAX_SOLO_CAMPAIGN_COMPRESSED_BYTES) throw new Error('campaign exceeds compressed limit');
    const compressed = new Uint8Array(compressedLength);
    let compressedOffset = 0;
    for (const chunk of chunks) {
      compressed.set(chunk, compressedOffset);
      compressedOffset += chunk.byteLength;
    }
    const stateBytes = await gunzipBytes(compressed);
    if (stateBytes.byteLength > MAX_SOLO_CAMPAIGN_JSON_BYTES) return json({ error: 'solo_campaign_unavailable' }, 500);
    const state = JSON.parse(new TextDecoder().decode(stateBytes)) as Record<string, unknown>;
    return json({ campaign: { accountId: account.id, version: Number(row.version), savedAt: Number(row.saved_at), state } });
  } catch (error) {
    console.error('[solo-campaign] failed to read saved campaign:', error);
    return json({ error: 'solo_campaign_unavailable' }, 500);
  }
}

async function accountSoloCampaignSave(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  let body: Record<string, unknown> | null;
  try {
    const text = await readBoundedText(request, MAX_SOLO_CAMPAIGN_JSON_BYTES);
    const parsed = JSON.parse(text);
    body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch (error) {
    if (error instanceof RangeError) return json({ error: 'solo_campaign_too_large', message: 'A campanha salva excede o limite.' }, 413);
    return json({ error: 'invalid_json' }, 400);
  }
  const state = body?.state;
  if (!body || body.accountId !== account.id || body.version !== SOLO_CAMPAIGN_VERSION
    || !state || typeof state !== 'object' || Array.isArray(state)) {
    return json({ error: 'invalid_solo_campaign' }, 400);
  }
  const gameState = state as Record<string, unknown>;
  if (gameState.mode !== 'solo' || typeof gameState.phase !== 'string' || !SOLO_CAMPAIGN_PHASES.has(gameState.phase)) {
    return json({ error: 'invalid_solo_campaign' }, 400);
  }
  let stateBytes: Uint8Array;
  try {
    stateBytes = new TextEncoder().encode(JSON.stringify(gameState));
  } catch {
    return json({ error: 'invalid_solo_campaign' }, 400);
  }
  const compressed = await gzipBytes(stateBytes);
  if (compressed.byteLength > MAX_SOLO_CAMPAIGN_COMPRESSED_BYTES) {
    return json({ error: 'solo_campaign_too_large', message: 'A campanha salva excede o limite da conta.' }, 413);
  }
  const chunks = splitBytes(compressed, SOLO_CAMPAIGN_CHUNK_BYTES);
  const now = Date.now();
  const requestedSavedAt = Number(body.savedAt);
  const savedAt = Number.isSafeInteger(requestedSavedAt) && requestedSavedAt > 0
    ? Math.min(requestedSavedAt, now + 5 * 60_000)
    : now;
  const statements = chunks.map((chunk, chunkIndex) => env.DB.prepare(`INSERT INTO solo_campaign_save_chunks
    (user_id, saved_at, chunk_index, chunk_data) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, saved_at, chunk_index) DO UPDATE SET chunk_data = excluded.chunk_data`)
    .bind(account.id, savedAt, chunkIndex, exactArrayBuffer(chunk)));
  statements.push(env.DB.prepare(`INSERT INTO solo_campaign_saves (user_id, version, saved_at, updated_at, chunk_count)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      version = excluded.version,
      saved_at = excluded.saved_at,
      updated_at = excluded.updated_at,
      chunk_count = excluded.chunk_count
    WHERE excluded.saved_at >= solo_campaign_saves.saved_at`)
    .bind(account.id, SOLO_CAMPAIGN_VERSION, savedAt, now, chunks.length));
  statements.push(env.DB.prepare(`DELETE FROM solo_campaign_save_chunks
    WHERE user_id = ? AND saved_at <> (SELECT saved_at FROM solo_campaign_saves WHERE user_id = ?)`)
    .bind(account.id, account.id));
  await env.DB.batch(statements);
  const latest = await env.DB.prepare('SELECT saved_at FROM solo_campaign_saves WHERE user_id = ?')
    .bind(account.id).first<{ saved_at: number }>();
  if (latest && Number(latest.saved_at) > savedAt) {
    return json({ error: 'solo_campaign_conflict', message: 'Outra sessão salvou uma campanha mais recente.' }, 409);
  }
  // Competição personalizada é só diversão: não conta partida de carta de evento.
  if (!gameState.ruleSet) await recordSoloEventCardStarts(env.DB, account.id, gameState);
  return json({ campaign: { accountId: account.id, version: SOLO_CAMPAIGN_VERSION, savedAt, state: gameState } });
}

async function accountSoloCampaignDelete(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM solo_campaign_save_chunks WHERE user_id = ?').bind(account.id),
    env.DB.prepare('DELETE FROM solo_campaign_saves WHERE user_id = ?').bind(account.id),
  ]);
  return json({ ok: true });
}

async function authRateKey(request: Request, username: string): Promise<string> {
  const address = request.headers.get('CF-Connecting-IP') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  return sha256(`password-login:${address}:${username}`);
}

async function rateLimitStatus(db: D1Database, key: string): Promise<{ blocked: boolean; retryAfter: number }> {
  const row = await db.prepare('SELECT blocked_until, window_started_at FROM auth_rate_limits WHERE key = ?').bind(key).first<{ blocked_until: number; window_started_at: number }>();
  if (!row) return { blocked: false, retryAfter: 0 };
  const now = Date.now();
  const blockedUntil = Number(row.blocked_until);
  if (blockedUntil > now) {
    const cappedBlockedUntil = Math.min(blockedUntil, now + AUTH_LOCKOUT_MS);
    if (cappedBlockedUntil !== blockedUntil) {
      await db.prepare('UPDATE auth_rate_limits SET blocked_until = ? WHERE key = ?').bind(cappedBlockedUntil, key).run();
    }
    return { blocked: true, retryAfter: Math.max(1, Math.ceil((cappedBlockedUntil - now) / 1000)) };
  }
  if (blockedUntil > 0 || now - Number(row.window_started_at) >= AUTH_FAILURE_WINDOW_MS) {
    await db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').bind(key).run();
    return { blocked: false, retryAfter: 0 };
  }
  return { blocked: false, retryAfter: 0 };
}

async function registerAuthFailure(db: D1Database, key: string): Promise<void> {
  const now = Date.now();
  const existing = await db.prepare('SELECT failed_count, window_started_at FROM auth_rate_limits WHERE key = ?').bind(key).first<{ failed_count: number; window_started_at: number }>();
  if (!existing || now - Number(existing.window_started_at) >= AUTH_FAILURE_WINDOW_MS) {
    await db.prepare('INSERT OR REPLACE INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 1, ?, 0)')
      .bind(key, now).run();
    return;
  }
  const failedCount = Number(existing.failed_count) + 1;
  const blockedUntil = failedCount >= AUTH_MAX_FAILURES ? now + AUTH_LOCKOUT_MS : 0;
  await db.prepare('UPDATE auth_rate_limits SET failed_count = ?, blocked_until = ? WHERE key = ?')
    .bind(failedCount, blockedUntil, key).run();
}

async function clearAuthFailures(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').bind(key).run();
}

const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const REGISTER_MAX_PER_WINDOW = 10;

/** Cadastros por IP na hora. Sem CF-Connecting-IP (dev local) não limita, para não juntar todo mundo em um balde só. */
async function registerRateExceeded(request: Request, db: D1Database): Promise<boolean> {
  const address = request.headers.get('CF-Connecting-IP');
  if (!address) return false;
  const key = await sha256(`register:${address}`);
  const now = Date.now();
  const row = await db.prepare('SELECT failed_count, window_started_at FROM auth_rate_limits WHERE key = ?')
    .bind(key).first<{ failed_count: number; window_started_at: number }>();
  if (!row || now - Number(row.window_started_at) >= REGISTER_WINDOW_MS) {
    await db.prepare('INSERT OR REPLACE INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 1, ?, 0)')
      .bind(key, now).run();
    return false;
  }
  if (Number(row.failed_count) >= REGISTER_MAX_PER_WINDOW) return true;
  await db.prepare('UPDATE auth_rate_limits SET failed_count = failed_count + 1 WHERE key = ?').bind(key).run();
  return false;
}

export async function checkEdgeRateLimit(
  binding: RateLimitBinding | undefined,
  key: string | null,
): Promise<Response | null> {
  if (!binding || !key) return null;
  const { success } = await binding.limit({ key });
  if (success) return null;
  return json(
    { error: 'rate_limited', message: 'Muitas ações em pouco tempo. Aguarde um instante e tente novamente.' },
    429,
    { 'retry-after': '60' },
  );
}

async function verifyTurnstileToken(secret: string, token: string, ip: string | null): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', ip);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!response.ok) return false;
    const payload = await response.json() as { success?: boolean };
    return payload.success === true;
  } catch {
    return false;
  }
}

async function registerLocalAccount(request: Request, env: AccountEnv): Promise<Response> {
  const ip = request.headers.get('CF-Connecting-IP');
  const limited = await checkEdgeRateLimit(env.RL_AUTH, ip ? `reg:${ip}` : null);
  if (limited) return limited;
  const body = await readJson(request);
  const username = normalizeUsername(String(body?.username ?? ''));
  const displayName = String(body?.displayName ?? username).trim().slice(0, 40) || username;
  const password = String(body?.password ?? '');
  if (!USERNAME_RE.test(username)) return json({ error: 'invalid_username', message: 'Use um nome de usuário com 3 a 24 caracteres: letras, números, ponto, hífen ou sublinhado.' }, 400);
  const passwordMessage = passwordError(password);
  if (passwordMessage) return json({ error: 'invalid_password', message: passwordMessage }, 400);
  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof body?.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
    if (!(await verifyTurnstileToken(env.TURNSTILE_SECRET_KEY, token, ip))) {
      return json({ error: 'turnstile_failed', message: 'Confirme a verificação de segurança antes de criar a conta.' }, 400);
    }
  }
  const existing = await env.DB.prepare('SELECT user_id FROM profiles WHERE username = ?').bind(username).first<{ user_id: string }>();
  if (existing) return json({ error: 'username_taken', message: 'Esse nome de usuário já está em uso.' }, 409);
  if (await registerRateExceeded(request, env.DB)) {
    return json({ error: 'too_many_registrations', message: 'Muitas contas criadas por aqui. Tente de novo mais tarde.' }, 429, { 'retry-after': '3600' });
  }

  const now = Date.now();
  const userId = `usr_${randomToken(12)}`;
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, email, password_hash, created_at, updated_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(userId, `${userId}@local.ucl-immortals.invalid`, await hashSecret(password), now, now, now),
      env.DB.prepare(`INSERT INTO profiles
        (user_id, username, display_name, bio, avatar_key, cover_key, avatar_url, cover_url, favorite_crest_id, visibility, created_at, updated_at)
        VALUES (?, ?, ?, '', 'mark-evans', 'cover-01', NULL, NULL, NULL, 'public', ?, ?)`)
        .bind(userId, username, displayName, now, now),
      env.DB.prepare('INSERT INTO profile_stats (user_id, updated_at) VALUES (?, ?)').bind(userId, now),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[auth] local account creation failed', message);
    if (/unique constraint failed.*profiles\.username|duplicate key.*(profiles|username)/i.test(message)) {
      return json({ error: 'username_taken', message: 'Esse nome de usuário já está em uso.' }, 409);
    }
    return json({ error: 'account_create_failed', message: 'Não foi possível criar a conta agora. Tente novamente.' }, 500);
  }
  return json({ message: 'Conta criada. Agora entre com seu nome de usuário e senha.' }, 201);
}

async function loginLocalAccount(request: Request, env: AccountEnv): Promise<Response> {
  const ip = request.headers.get('CF-Connecting-IP');
  const limited = await checkEdgeRateLimit(env.RL_AUTH, ip ? `login:${ip}` : null);
  if (limited) return limited;
  const body = await readJson(request);
  const username = normalizeUsername(String(body?.username ?? ''));
  const password = String(body?.password ?? '');
  const genericError = { error: 'invalid_credentials', message: 'Nome de usuário ou senha incorretos.' };
  if (!USERNAME_RE.test(username) || !password) return json(genericError, 401);
  const key = await authRateKey(request, username);
  const rate = await rateLimitStatus(env.DB, key);
  if (rate.blocked) return json({ error: 'too_many_attempts', message: 'Muitas tentativas. Aguarde até 5 minutos e tente novamente.' }, 429, { 'retry-after': String(rate.retryAfter) });
  const row = await env.DB.prepare(`SELECT u.id, u.password_hash
    FROM users u JOIN profiles p ON p.user_id = u.id WHERE p.username = ?`).bind(username).first<{ id: string; password_hash: string | null }>();
  if (!row || !(await verifySecret(password, row.password_hash))) {
    await registerAuthFailure(env.DB, key);
    return json(genericError, 401);
  }
  await clearAuthFailures(env.DB, key);
  const now = Date.now();
  await env.DB.prepare('UPDATE users SET updated_at = ?, last_seen_at = ? WHERE id = ?').bind(now, now, row.id).run();
  const session = await createSession(env.DB, row.id);
  return json({ account: await accountById(env.DB, row.id) }, 200, { 'set-cookie': sessionCookie(session, SESSION_TTL_SECONDS, !isLocalRequest(request)) });
}

function publicAccount(account: AuthenticatedAccount): Record<string, unknown> {
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    bio: account.bio,
    avatarKey: account.avatarKey,
    avatarBackgroundKey: account.avatarBackgroundKey,
    avatarFrameKey: account.avatarFrameKey,
    nameStyleKey: account.nameStyleKey,
    goalSkinKey: account.goalSkinKey,
    clashSkinKey: account.clashSkinKey,
    reactionKeys: account.reactionKeys,
    ownedReactionKeys: account.ownedReactionKeys,
    armedAmulets: account.armedAmulets,
    lastTeams: account.lastTeams,
    dreamTeam: account.dreamTeam,
    coverKey: account.coverKey,
    avatarUrl: account.avatarUrl,
    coverUrl: account.coverUrl,
    favoriteCrestId: account.favoriteCrestId,
    createdAt: account.createdAt,
    likeCount: account.likeCount,
    stats: account.stats,
  };
}

async function profileUpdate(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  if (body.username !== undefined && normalizeUsername(String(body.username)) !== account.username) {
    return json({ error: 'username_immutable', message: 'O nome de usuário não pode ser alterado após o cadastro.' }, 400);
  }
  const displayName = body.displayName === undefined ? account.displayName : String(body.displayName).trim().slice(0, 40);
  const bio = body.bio === undefined ? account.bio : String(body.bio).trim().slice(0, MAX_BIO_LENGTH);
  const avatarKey = body.avatarKey === undefined ? account.avatarKey : String(body.avatarKey).trim();
  const avatarBackgroundKey = body.avatarBackgroundKey === undefined ? account.avatarBackgroundKey : String(body.avatarBackgroundKey).trim();
  const coverKey = body.coverKey === undefined ? account.coverKey : String(body.coverKey).trim();
  const avatarUrl = body.avatarUrl === undefined
    ? (body.avatarKey !== undefined && avatarKey !== account.avatarKey ? null : account.avatarUrl)
    : (body.avatarUrl ? String(body.avatarUrl).slice(0, 500) : null);
  const coverUrl = body.coverUrl === undefined
    ? (body.coverKey !== undefined && coverKey !== account.coverKey ? null : account.coverUrl)
    : (body.coverUrl ? String(body.coverUrl).slice(0, 500) : null);
  const favoriteCrestId = body.favoriteCrestId === undefined ? account.favoriteCrestId : (body.favoriteCrestId ? String(body.favoriteCrestId).slice(0, 80) : null);
  if (!displayName) return json({ error: 'invalid_display_name' }, 400);
  let avatarFrameKey = account.avatarFrameKey;
  if (body.avatarFrameKey !== undefined) {
    avatarFrameKey = body.avatarFrameKey ? String(body.avatarFrameKey) : null;
    if (avatarFrameKey && !(await loadOwnedFrames(env.DB, account.id)).includes(avatarFrameKey)) return json({ error: 'frame_not_owned' }, 403);
  }
  let nameStyleKey = account.nameStyleKey;
  if (body.nameStyleKey !== undefined) {
    nameStyleKey = body.nameStyleKey ? String(body.nameStyleKey) : null;
    if (nameStyleKey && !(await loadOwnedNameStyles(env.DB, account.id)).includes(nameStyleKey)) return json({ error: 'name_style_not_owned' }, 403);
  }
  let goalSkinKey = account.goalSkinKey;
  if (body.goalSkinKey !== undefined) {
    goalSkinKey = body.goalSkinKey ? String(body.goalSkinKey) : null;
    if (goalSkinKey && (!isGoalSkinKey(goalSkinKey) || !(await loadOwnedGoalSkins(env.DB, account.id)).includes(goalSkinKey))) return json({ error: 'goal_skin_not_owned' }, 403);
  }
  let clashSkinKey = account.clashSkinKey;
  if (body.clashSkinKey !== undefined) {
    clashSkinKey = body.clashSkinKey ? String(body.clashSkinKey) : null;
    if (clashSkinKey && (!isClashSkinKey(clashSkinKey) || !(await loadOwnedClashSkins(env.DB, account.id)).includes(clashSkinKey))) return json({ error: 'clash_skin_not_owned' }, 403);
  }
  // As 8 iniciais são de todos. As ganhas (passe, eventos) só entram no conjunto de quem as tem.
  let reactionKeys = account.reactionKeys;
  if (body.reactionKeys !== undefined) {
    if (!isReactionSet(body.reactionKeys, ownedReactionIds(account.ownedReactionKeys))) return json({ error: 'invalid_reaction_set' }, 400);
    reactionKeys = body.reactionKeys;
  }
  if (!isProfileAvatarKey(avatarKey) || !/^[a-z0-9-]{3,40}$/.test(coverKey) || !isProfileAvatarBackgroundKey(avatarBackgroundKey)) return json({ error: 'invalid_profile_asset' }, 400);
  if (!(await isProfileAvatarUnlocked(env.DB, account.id, avatarKey))) {
    return json({ error: 'profile_avatar_not_owned', message: 'Você ainda não desbloqueou essa foto de perfil.' }, 403);
  }
  if (isEventProfileAvatarBackground(avatarBackgroundKey) && !(await loadOwnedAvatarBackgrounds(env.DB, account.id)).includes(avatarBackgroundKey)) {
    return json({ error: 'avatar_background_not_owned' }, 403);
  }
  // A club's cover is earned in the album: only an account that completed the club may use it.
  if (coverKey !== account.coverKey && isClubRewardKey(coverKey) && !(await loadOwnedCovers(env.DB, account.id)).includes(coverKey)) return json({ error: 'cover_not_owned' }, 403);
  const coverPreset = PROFILE_COVER_BY_KEY.get(coverKey);
  if ((coverPreset?.shopPrice !== undefined || coverPreset?.rewardOnly) && coverKey !== account.coverKey && !(await loadOwnedCovers(env.DB, account.id)).includes(coverKey)) return json({ error: 'cover_not_owned' }, 403);
  await env.DB.prepare(`UPDATE profiles SET display_name = ?, bio = ?, avatar_key = ?, avatar_background_key = ?, avatar_frame_key = ?, name_style_key = ?, goal_skin_key = ?, clash_skin_key = ?, reaction_keys = ?, cover_key = ?, avatar_url = ?, cover_url = ?, favorite_crest_id = ?, updated_at = ? WHERE user_id = ?`)
    .bind(displayName, bio, avatarKey, avatarBackgroundKey, avatarFrameKey, nameStyleKey, goalSkinKey, clashSkinKey, JSON.stringify(reactionKeys), coverKey, avatarUrl, coverUrl, favoriteCrestId, Date.now(), account.id).run();
  const updated = await accountById(env.DB, account.id);
  return updated ? json({ account: publicAccount(updated) }) : json({ error: 'account_not_found' }, 404);
}

async function historyList(env: AccountEnv, account: AuthenticatedAccount, requestedPage: number, season: number | null = null, params?: URLSearchParams): Promise<Response> {
  const pageSize = 10;
  const bounds = season === null ? null : seasonBounds(season);
  const seasonSql = bounds ? ' AND completed_at >= ? AND completed_at < ?' : '';
  const seasonBinds = bounds ? [bounds.start, bounds.end] : [];
  const filter = historyFilters(params);
  const count = await env.DB.prepare(`SELECT COUNT(*) AS total FROM competition_history WHERE user_id = ?${seasonSql}${filter.sql}`)
    .bind(account.id, ...seasonBinds, ...filter.binds).first<{ total: number }>();
  const total = Number(count?.total ?? 0);
  const totalPages = Math.ceil(total / pageSize);
  const page = totalPages === 0 ? 1 : Math.min(Math.max(1, requestedPage), totalPages);
  const offset = (page - 1) * pageSize;
  const rows = await env.DB.prepare(`SELECT id, mode, difficulty_id, format_id, team_name, crest_id, coach_id,
      champion, placement, competition_points, finish_stage, report_json, completed_at, favorite
    FROM competition_history
    WHERE user_id = ?${seasonSql}${filter.sql}
    ORDER BY ${filter.order}
    LIMIT ? OFFSET ?`).bind(account.id, ...seasonBinds, ...filter.binds, pageSize, offset).all();
  return json({
    history: rows.results.map(row => ({ ...row, report: JSON.parse(String((row as any).report_json ?? '{}')) })),
    page,
    pageSize,
    total,
    totalPages,
  });
}

/** The columns summed over difficulties, shared by the one-card and the all-cards reads. */
const CAREER_SUM_COLUMNS = `SUM(matches_played) AS matches_played,
      SUM(goals) AS goals,
      SUM(assists) AS assists,
      SUM(rating_sum_centi) AS rating_sum_centi,
      SUM(shots) AS shots,
      SUM(shots_on_target) AS shots_on_target,
      SUM(key_passes) AS key_passes,
      SUM(tackles) AS tackles,
      SUM(interceptions) AS interceptions,
      SUM(saves) AS saves,
      SUM(fouls) AS fouls,
      SUM(yellow_cards) AS yellow_cards,
      SUM(red_cards) AS red_cards`;

function careerTotalsFromRow(row: Record<string, unknown> | null | undefined): CardCareerTotals {
  const count = (key: string) => {
    const value = Number(row?.[key] ?? 0);
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  };
  return {
    matchesPlayed: count('matches_played'),
    goals: count('goals'),
    assists: count('assists'),
    ratingSumCenti: count('rating_sum_centi'),
    shots: count('shots'),
    shotsOnTarget: count('shots_on_target'),
    keyPasses: count('key_passes'),
    tackles: count('tackles'),
    interceptions: count('interceptions'),
    saves: count('saves'),
    fouls: count('fouls'),
    yellowCards: count('yellow_cards'),
    redCards: count('red_cards'),
  };
}

async function accountCardCareerStats(env: AccountEnv, account: AuthenticatedAccount, url: URL): Promise<Response> {
  const cardId = (url.searchParams.get('cardId') ?? '').trim();
  const difficulty = url.searchParams.get('difficulty') ?? 'all';
  if (!cardId || cardId.length > 100) return json({ error: 'invalid_card_id' }, 400);
  if (difficulty !== 'all' && !isRankedDifficulty(difficulty)) return json({ error: 'invalid_difficulty' }, 400);

  const difficultyClause = difficulty === 'all' ? '' : ' AND difficulty_id = ?';
  const statement = env.DB.prepare(`SELECT ${CAREER_SUM_COLUMNS}
    FROM player_card_career_stats
    WHERE user_id = ? AND card_id = ?${difficultyClause}`);
  const row = difficulty === 'all'
    ? await statement.bind(account.id, cardId).first<Record<string, unknown>>()
    : await statement.bind(account.id, cardId, difficulty).first<Record<string, unknown>>();
  return json({ cardId, difficulty, stats: cardCareerStatsView(careerTotalsFromRow(row)) });
}

/**
 * Every card of the account that has played, summed over difficulties: what the album's "Minhas cartas"
 * orders by (goals, assists...). One read of the account's own rows (the primary key starts with
 * user_id) and no writes. Cards that never played are left out, so the client treats a missing id as zero.
 */
async function accountAllCardCareerStats(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const rows = await env.DB.prepare(`SELECT card_id, ${CAREER_SUM_COLUMNS}
    FROM player_card_career_stats
    WHERE user_id = ?
    GROUP BY card_id
    HAVING SUM(matches_played) > 0`).bind(account.id).all<Record<string, unknown>>();
  const stats: Record<string, CardCareerStatsView> = {};
  for (const row of rows.results) stats[String(row.card_id)] = cardCareerStatsView(careerTotalsFromRow(row));
  return json({ stats });
}

/**
 * Applies or cancels amulets from the Inventory: the list sent replaces the applied one. They must be known, usable now,
 * and no more copies of each than the account holds. Costs one inventory read (at most 2 keys) and one write.
 */
async function applyAmulets(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const requested = body?.amulets;
  if (!Array.isArray(requested) || requested.length > AMULET_SLOTS) return json({ error: 'invalid_amulets' }, 400);
  const armed = normalizeAmulets(requested);
  if (armed.length !== requested.length) return json({ error: 'invalid_amulets' }, 400);
  const now = Date.now();
  if (armed.some(id => !isAmuletUsable(amuletById(id)!, now))) return json({ error: 'amulet_unavailable' }, 409);
  const keys = Array.from(new Set(armed.map(id => amuletById(id)!.key)));
  if (keys.length > 0) {
    const rows = await env.DB.prepare(`SELECT item_key, quantity FROM user_inventory WHERE user_id = ? AND item_key IN (${keys.map(() => '?').join(', ')})`)
      .bind(account.id, ...keys).all<{ item_key: string; quantity: number }>();
    const stock = new Map(rows.results.map(row => [row.item_key, row.quantity]));
    for (const key of keys) {
      const wanted = armed.filter(id => amuletById(id)!.key === key).length;
      if (wanted > (stock.get(key) ?? 0)) return json({ error: 'amulet_not_owned' }, 409);
    }
  }
  await saveArmedAmulets(env.DB, account.id, armed);
  return json({ armed });
}

/**
 * Guarda o último time iniciado (um por tipo de competição). O time é validado contra os catálogos; posse de técnico de evento
 * e regras do modelo são conferidas na hora de usar (cliente) e na sala (submit_setup), então aqui só vale o formato.
 * Custo: nenhuma leitura (a conta já veio na autenticação) e uma escrita só quando algo mudou.
 */
async function saveLastTeam(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const slot = body?.slot === 'custom' ? 'custom' : body?.slot === 'official' ? 'official' : null;
  const team = normalizeLastTeam(body?.team);
  if (!slot || !team) return json({ error: 'invalid_team' }, 400);
  if (sameLastTeam(account.lastTeams[slot], team)) return json({ lastTeams: account.lastTeams });
  const lastTeams: LastTeams = { ...account.lastTeams, [slot]: team };
  await env.DB.prepare('UPDATE profiles SET last_team = ? WHERE user_id = ?').bind(JSON.stringify(lastTeams), account.id).run();
  return json({ lastTeams });
}

/**
 * Salva ou limpa o Time dos Sonhos da conta. Confere posse das 11 cartas no Álbum em uma única query
 * indexada e grava os níveis de estrela autoritativamente no servidor.
 */
async function saveDreamTeam(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  if (body.team === null) {
    await env.DB.prepare('UPDATE profiles SET dream_team = NULL WHERE user_id = ?').bind(account.id).run();
    return json({ dreamTeam: null });
  }
  const team = normalizeDreamTeam(body.team);
  if (!team) return json({ error: 'invalid_dream_team', message: 'Escolha um nome válido e 11 titulares diferentes.' }, 400);

  const placeholders = team.playerIds.map(() => '?').join(',');
  const { results } = await env.DB.prepare(`
    SELECT s.card_id, s.copies, COALESCE(p.matches, 0) AS event_matches
    FROM user_stickers s
    LEFT JOIN user_event_card_progress p ON p.user_id = s.user_id AND p.card_id = s.card_id
    WHERE s.user_id = ? AND s.copies > 0 AND s.card_id IN (${placeholders})
  `).bind(account.id, ...team.playerIds).all<{ card_id: string; copies: number; event_matches: number }>();

  const owned = new Map((results ?? []).map(r => [r.card_id, r]));
  const missing = team.playerIds.filter(id => !owned.has(id));
  if (missing.length > 0) {
    return json({ error: 'cards_not_owned', message: 'Todas as 11 cartas precisam estar no seu Álbum.' }, 400);
  }

  const albumLevels: Partial<Record<string, DreamTeamAlbumLevel>> = {};
  for (const id of team.playerIds) {
    const row = owned.get(id)!;
    const lvl = albumLevelForCard(id, Number(row.copies), Number(row.event_matches));
    if (lvl >= 2 && lvl <= 5) albumLevels[id] = lvl as DreamTeamAlbumLevel;
  }

  const stored: DreamTeam = {
    ...team,
    albumLevels: Object.keys(albumLevels).length > 0 ? albumLevels : undefined,
    updatedAt: Date.now(),
  };
  await env.DB.prepare('UPDATE profiles SET dream_team = ? WHERE user_id = ?').bind(JSON.stringify(stored), account.id).run();
  return json({ dreamTeam: stored });
}

async function historyCreate(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  const mode = body.mode === 'online' ? 'online' : body.mode === 'solo' ? 'solo' : null;
  const difficultyId = String(body.difficultyId ?? '').trim().slice(0, 40);
  if (difficultyId && !isRankedDifficulty(difficultyId)) {
    return json({ error: 'invalid_difficulty', message: 'Dificuldade desconhecida.' }, 400);
  }
  const formatId = String(body.formatId ?? '').trim().slice(0, 60);
  const teamName = String(body.teamName ?? '').trim().slice(0, 80);
  const report = body.report;
  const sourceKey = body.sourceKey ? String(body.sourceKey).trim().slice(0, 160) || null : null;
  const submittedRecords = Array.isArray(body.records) ? body.records : [];
  if (!mode || !difficultyId || !formatId || !teamName || !report || typeof report !== 'object' || Array.isArray(report)) {
    return json({ error: 'invalid_history' }, 400);
  }
  if (mode !== 'solo') return json({ error: 'online_history_server_authoritative', message: 'Resultados online são registrados pelo servidor da sala.' }, 400);
  const champion = body.champion ? 1 : 0;
  // The client only states how far the campaign went; the points are always
  // derived here from that stage and the difficulty. Older clients send the
  // full-table points instead, which still identify the stage.
  const finishStage: CompetitionFinishStage | null = champion
    ? 'champion'
    : isCompetitionFinishStage(body.finishStage) && body.finishStage !== 'champion'
      ? body.finishStage
      : finishStageFromLegacyPoints(body.competitionPoints);
  const competitionPoints = finishStage && isRankedDifficulty(difficultyId)
    ? competitionStagePoints(finishStage, difficultyId)
    : 0;
  const reportValues = report as Record<string, unknown>;
  const hasCardCareerStats = Object.prototype.hasOwnProperty.call(reportValues, 'cardCareerStats');
  let safeCardCareerStats: CardCompetitionCareerStats[] = [];
  if (hasCardCareerStats) {
    if (!sourceKey) return json({ error: 'card_stats_require_source_key' }, 400);
    const parsed = parseCardCompetitionCareerStats(reportValues.cardCareerStats, KNOWN_CARD_IDS);
    if (!parsed) return json({ error: 'invalid_card_stats' }, 400);
    safeCardCareerStats = parsed;
  }
  let reportJson: string;
  let reportBase: Record<string, unknown>;
  try {
    // `amulets` is always decided here (spent from the inventory below), never taken from the client report.
    const { cardCareerStats: _discardedCardStats, amulets: _discardedAmulets, ...reportForStorage } = reportValues;
    reportBase = { ...reportForStorage, competitionPoints, finishStage };
    reportJson = JSON.stringify(reportBase);
  } catch {
    return json({ error: 'invalid_history' }, 400);
  }
  const safeStat = (key: string, max: number) => {
    const value = Number(reportValues[key]);
    return Number.isSafeInteger(value) ? Math.max(0, Math.min(max, value)) : 0;
  };
  if (reportJson.length > 180_000) return json({ error: 'history_too_large' }, 413);
  if (submittedRecords.length > 4) return json({ error: 'too_many_records' }, 400);
  const allowedCategories = new Set(['goals', 'assists', 'saves', 'effective_overall']);
  const recordCategories = new Set<string>();
  const safeRecords: Array<{ category: string; playerId: string; playerName: string; playerPhotoUrl: string | null; value: number }> = [];
  for (const candidate of submittedRecords) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return json({ error: 'invalid_record' }, 400);
    const record = candidate as Record<string, unknown>;
    const category = String(record.category ?? '');
    const playerId = String(record.playerId ?? '').trim().slice(0, 100);
    const playerName = String(record.playerName ?? '').trim().slice(0, 100);
    const playerPhotoUrl = record.playerPhotoUrl ? String(record.playerPhotoUrl).slice(0, 500) : null;
    const value = Number(record.value);
    if (mode !== 'solo' || !allowedCategories.has(category) || recordCategories.has(category) || !playerId || !playerName || !Number.isSafeInteger(value)) {
      return json({ error: 'invalid_record' }, 400);
    }
    const maxValue = 9_999;
    if (value < 1 || value > maxValue) {
      const categoryLabel = category === 'goals' ? 'gols'
        : category === 'assists' ? 'assistências'
          : category === 'saves' ? 'defesas'
            : 'overall efetivo';
      return json({
        error: 'invalid_record_value',
        message: `O recorde de ${categoryLabel} (${value}) precisa ficar entre 1 e ${maxValue}.`,
      }, 400);
    }
    recordCategories.add(category);
    safeRecords.push({ category, playerId, playerName, playerPhotoUrl, value });
  }
  const id = `cmp_${randomToken(12)}`;
  const now = Date.now();
  // Ensure campaign rewards are active before saving this result. This must not depend on a
  // visit to the album screen; the saved result uses the same timestamp and is immediately eligible.
  await ensureAlbum(env.DB, account.id, now);
  const eventProgress = (report as Record<string, unknown>).eventCardProgress as { campaignId?: unknown; starts?: unknown; startsBase?: unknown } | undefined;
  const games = Number((report as Record<string, unknown>).games);
  const claimedStarts = eventProgress && typeof eventProgress.campaignId === 'string' && eventProgress.campaignId.length <= 100
    && eventProgress.starts && typeof eventProgress.starts === 'object' && !Array.isArray(eventProgress.starts)
    ? Object.entries(eventProgress.starts).filter(([, n]) => typeof n === 'number' && n > 0) as [string, number][]
    : [];
  // Amulets (docs/design/features/amuletos-de-competicao.md): the ones applied in the Inventory are spent here, and only
  // the ones that pay in this competition. The rest stay applied for the next one. The client never sends them.
  const requestedAmulets = account.armedAmulets;
  const usedAmulets = requestedAmulets.length === 0 ? [] : await spendAmulets(env.DB, account.id, requestedAmulets, {
    difficultyId,
    goals: safeStat('goals', 9999),
    wins: safeStat('wins', 999),
    eventStarts: claimedStarts.some(([cardId]) => isEventUniqueCard(cardId)),
    now,
  }, now);
  const amuletReport: AmuletReport = buildAmuletReport(usedAmulets);
  if (usedAmulets.length > 0) {
    reportBase.amulets = amuletReport;
    reportJson = JSON.stringify(reportBase);
    if (reportJson.length > 180_000) {
      await refundAmulets(env.DB, account.id, usedAmulets, now);
      return json({ error: 'history_too_large' }, 413);
    }
  }
  try {
    await ensureAchievementsCurrent(env.DB, account.id);
    if (eventProgress && claimedStarts.length > 0) {
      // Titularidade em Dobro: the client sends plain counts (`startsBase`) and the multiplier comes only from the amulet
      // actually spent here. Older bundles still send the doubled counts, so their cap grows by that factor instead.
      const startsBase = eventProgress.startsBase === true;
      const startsCap = startsBase ? games : games * amuletReport.starts;
      const counts = new Map(claimedStarts.filter(([, n]) => n <= startsCap).map(([cardId, n]) => [cardId, startsBase ? n * amuletReport.starts : n] as [string, number]));
      await recordEventCardStartCounts(env.DB, account.id, `solo:${String(eventProgress.campaignId)}`, counts);
    }
  } catch (error) {
    if (usedAmulets.length > 0) await refundAmulets(env.DB, account.id, usedAmulets, now).catch(refundError => console.error('[amulets] refund failed:', refundError));
    throw error;
  }
  const placement = body.placement == null ? null : Math.max(1, Math.min(999, Number(body.placement)) || 1);
  const crestId = body.crestId ? String(body.crestId).slice(0, 80) : null;
  const coachId = body.coachId ? String(body.coachId).slice(0, 80) : null;
  const statements = [env.DB.prepare(`INSERT INTO competition_history
      (id, user_id, mode, difficulty_id, format_id, team_name, crest_id, coach_id, champion, placement, competition_points, finish_stage, report_json, source_key, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, account.id, mode, difficultyId, formatId, teamName, crestId, coachId, champion, placement, competitionPoints, finishStage, reportJson, sourceKey, now)];
  statements.push(...cardCareerStatUpserts(env.DB, account.id, difficultyId as RankedDifficultyId, safeCardCareerStats, now));
  const persistedRecords = safeRecords.map(record => {
    const playerCard = recordPlayerCard(reportJson, record.playerId);
    const effectiveCardStats = playerCard?.effectiveStats && typeof playerCard.effectiveStats === 'object'
      ? playerCard.effectiveStats as Record<string, unknown>
      : null;
    const value = record.category === 'effective_overall'
      && typeof effectiveCardStats?.overall === 'number'
      && Number.isSafeInteger(effectiveCardStats.overall)
      && effectiveCardStats.overall >= 1
      ? effectiveCardStats.overall
      : record.value;
    return { ...record, value, playerCard };
  });
  for (const record of persistedRecords) {
    statements.push(env.DB.prepare(`INSERT INTO competition_records
      (id, competition_id, user_id, category, difficulty_id, player_id, player_name, player_photo_url, value,
       username_snapshot, team_name_snapshot, crest_id_snapshot, mode, format_id, completed_at, player_card_json, verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
      .bind(`rec_${randomToken(12)}`, id, account.id, record.category, difficultyId, record.playerId, record.playerName,
        record.playerPhotoUrl, record.value, account.username, teamName, crestId, mode, formatId, now,
        record.playerCard ? JSON.stringify(record.playerCard) : null, now));
  }
  const effectiveRecord = persistedRecords.find(record => record.category === 'effective_overall');
  statements.push(env.DB.prepare(`INSERT INTO profile_stats
    (user_id, competitions_completed, titles, wins, draws, losses, goals, assists, saves, highest_effective_overall, highest_difficulty_id, updated_at)
    VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      competitions_completed = profile_stats.competitions_completed + 1,
      titles = profile_stats.titles + excluded.titles,
      wins = profile_stats.wins + excluded.wins,
      draws = profile_stats.draws + excluded.draws,
      losses = profile_stats.losses + excluded.losses,
      goals = profile_stats.goals + excluded.goals,
      assists = profile_stats.assists + excluded.assists,
      saves = profile_stats.saves + excluded.saves,
      highest_effective_overall = MAX(profile_stats.highest_effective_overall, excluded.highest_effective_overall),
      highest_difficulty_id = CASE WHEN excluded.highest_effective_overall > profile_stats.highest_effective_overall THEN excluded.highest_difficulty_id ELSE profile_stats.highest_difficulty_id END,
      updated_at = excluded.updated_at`)
    .bind(account.id, champion, safeStat('wins', 999), safeStat('draws', 999), safeStat('losses', 999), safeStat('goals', 9999), safeStat('assists', 9999), safeStat('saves', 9999), effectiveRecord?.value ?? 0, effectiveRecord ? difficultyId : null, now));
  if (usedAmulets.length > 0) {
    // Keep the report and the applied-list cleanup in the same commit. Compare against the
    // profile snapshot so a newer apply/cancel action is not overwritten by this save.
    statements.push(armedAmuletsUpdateStatement(env.DB, account.id, account.armedAmuletsRaw, armedWithout(requestedAmulets, usedAmulets)));
  }
  let remainingArmed = armedWithout(account.armedAmulets, usedAmulets);
  let batchResults: Awaited<ReturnType<D1Database['batch']>>;
  try {
    // History, record entries, and profile aggregates must commit together so
    // an automatic retry cannot leave partial competition data behind.
    batchResults = await env.DB.batch(statements);
  } catch (error) {
    // Nothing was saved, so the amulets spent for it go back to the inventory (and stay applied).
    if (usedAmulets.length > 0) await refundAmulets(env.DB, account.id, usedAmulets, now).catch(refundError => console.error('[amulets] refund failed:', refundError));
    if (sourceKey) {
      const existing = await env.DB.prepare('SELECT id FROM competition_history WHERE user_id = ? AND source_key = ?')
        .bind(account.id, sourceKey).first<{ id: string }>();
      if (existing) {
        return json({ id: existing.id, duplicate: true, achievementsUnlocked: [], armed: account.armedAmulets });
      }
    }
    throw error;
  }
  if (usedAmulets.length > 0 && batchResults[batchResults.length - 1]?.meta?.changes === 0) {
    // A newer apply/cancel action won the compare-and-swap. Return that state to the client
    // instead of replacing its account cache with the older save snapshot.
    try {
      const current = await env.DB.prepare('SELECT armed_amulets FROM profiles WHERE user_id = ?')
        .bind(account.id).first<{ armed_amulets: string | null }>();
      remainingArmed = normalizeAmulets(parseJsonArray(current?.armed_amulets));
    } catch (error) {
      console.error('[amulets] reloading the applied list after a concurrent update failed:', error);
    }
  }
  // A avaliação roda na Lambda quando configurada (senão, localmente). A gravação já está feita: falha aqui
  // nunca vira erro de campanha salva, e a avaliação é refeita no próximo acesso ao perfil.
  const { achievementsUnlocked, eventRewards } = await postCompetitionFor(env).evaluate(account.id, now);
  // Album packs for campaigns saved since this account's album rewards were initialized.
  const albumGrants = await grantCampaignRewards(env, account.id);
  return json({ id, duplicate: false, achievementsUnlocked, framesUnlocked: eventRewards.unlocked, eventCardsUnlocked: eventRewards.cardsUnlocked, eventCoachesUnlocked: eventRewards.coachesUnlocked, albumGrants, amulets: usedAmulets, armed: remainingArmed }, 201);
}

async function publicRecords(env: AccountEnv, url: URL): Promise<Response> {
  const category = url.searchParams.get('category');
  const difficulty = url.searchParams.get('difficulty');
  const allowed = new Set(['goals', 'assists', 'saves', 'effective_overall']);
  if (category && !allowed.has(category)) return json({ error: 'invalid_category' }, 400);
  if (difficulty && !isRankedDifficulty(difficulty)) return json({ error: 'invalid_difficulty' }, 400);
  const { bounds, invalid } = seasonFromUrl(url);
  if (invalid) return json({ error: 'invalid_season' }, 400);
  const clauses: string[] = ['r.completed_at >= ?', 'r.completed_at < ?'];
  const binds: unknown[] = [bounds.start, bounds.end];
  if (category) { clauses.push('r.category = ?'); binds.push(category); }
  if (difficulty) { clauses.push('r.difficulty_id = ?'); binds.push(difficulty); }
  const where = ['r.verified = 1', ...clauses].join(' AND ');
  const rows = await env.DB.prepare(`WITH ranked_records AS (
    SELECT r.id, r.user_id, r.category, r.difficulty_id, r.player_id, r.player_name, r.player_photo_url, r.value,
        r.username_snapshot, r.team_name_snapshot, r.crest_id_snapshot, r.created_at, r.competition_id,
        r.mode, r.format_id, r.completed_at, r.player_card_json,
        ROW_NUMBER() OVER (
          PARTITION BY r.difficulty_id, r.category
          ORDER BY r.value DESC, r.created_at ASC, r.id ASC
        ) AS ranking_position
      FROM competition_records r
      WHERE ${where}
    )
    SELECT r.id, r.category, r.difficulty_id, r.player_id, r.player_name, r.player_photo_url, r.value,
      r.username_snapshot, r.team_name_snapshot, r.crest_id_snapshot, r.created_at,
      CASE WHEN p.visibility = 'public' THEN p.display_name ELSE NULL END AS profile_display_name,
      CASE WHEN p.visibility = 'public' THEN p.avatar_key ELSE NULL END AS profile_avatar_key,
      CASE WHEN p.visibility = 'public' THEN p.avatar_background_key ELSE NULL END AS profile_avatar_background_key,
      CASE WHEN p.visibility = 'public' THEN p.avatar_url ELSE NULL END AS profile_avatar_url,
      CASE WHEN p.visibility = 'public' THEN p.avatar_frame_key ELSE NULL END AS profile_avatar_frame_key,
      r.mode, r.format_id, r.completed_at, r.player_card_json,
      ${RECORD_CARD_EFFECTIVE_OVERALL_SQL} AS effective_overall_snapshot,
      ${RECORD_CARD_CONTEXT_SQL} AS player_card_context, r.ranking_position
    FROM ranked_records r
    LEFT JOIN profiles p ON p.user_id = r.user_id
    WHERE r.ranking_position <= 10
    ORDER BY r.difficulty_id, r.category, r.ranking_position`).bind(...binds).all();
  const records = rows.results.map((row: any) => {
    const { player_card_json: playerCardJson, effective_overall_snapshot: effectiveOverallSnapshot, player_card_context: playerCardContext, ...record } = row;
    const contextStats = effectiveCardStatsFromContext(playerCardContext, String(row.player_id));
    const effectiveOverall = normalizedRecordOverall(effectiveOverallSnapshot) ?? contextStats?.overall ?? null;
    const cardData = storedRecordCardData(playerCardJson, effectiveOverall, contextStats);
    return {
      ...record,
      season: seasonAt(Number(record.completed_at)),
      ...(record.category === 'effective_overall' && effectiveOverall !== null ? { value: effectiveOverall } : {}),
      rank_position: Number(row.ranking_position),
      ...cardData,
    };
  });
  return json({ records, season: bounds.season });
}

function recordPlayerCard(reportJson: unknown, playerId: string): Record<string, unknown> | null {
  try {
    const report: unknown = JSON.parse(String(reportJson ?? ''));
    if (!report || typeof report !== 'object' || Array.isArray(report)) return null;
    const snapshot = (report as Record<string, unknown>).historySnapshot;
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
    const team = (snapshot as Record<string, unknown>).playerTeam;
    if (!team || typeof team !== 'object' || Array.isArray(team)) return null;
    const players = (team as Record<string, unknown>).players;
    if (!Array.isArray(players)) return null;
    // A record holder sold before the end is not on the final roster: the report carries its card apart.
    const recordCards = (snapshot as Record<string, unknown>).recordCards;
    const player = [...players, ...(Array.isArray(recordCards) ? recordCards : [])].find(candidate => candidate && typeof candidate === 'object'
      && !Array.isArray(candidate) && (candidate as Record<string, unknown>).id === playerId) as Record<string, unknown> | undefined;
    if (!player) return null;

    const validPlayer = validatedRecordPlayerCard(player);
    if (!validPlayer) return null;

    const effectiveOverallByPlayerId = (snapshot as Record<string, unknown>).effectiveOverallByPlayerId;
    const savedEffectiveOverall = effectiveOverallByPlayerId && typeof effectiveOverallByPlayerId === 'object' && !Array.isArray(effectiveOverallByPlayerId)
      ? (effectiveOverallByPlayerId as Record<string, unknown>)[playerId]
      : null;
    const effectiveStatsByPlayerId = (snapshot as Record<string, unknown>).effectiveStatsByPlayerId;
    const savedEffectiveStats = effectiveStatsByPlayerId && typeof effectiveStatsByPlayerId === 'object' && !Array.isArray(effectiveStatsByPlayerId)
      ? normalizedEffectiveCardStats((effectiveStatsByPlayerId as Record<string, unknown>)[playerId])
      : null;
    const effectiveStats = savedEffectiveStats
      ?? legacyEffectiveCardStats(report as Record<string, unknown>, snapshot as Record<string, unknown>, team as Record<string, unknown>, playerId);
    const effectiveOverall = effectiveStats?.overall ?? (typeof savedEffectiveOverall === 'number' && Number.isFinite(savedEffectiveOverall)
      ? Math.round(savedEffectiveOverall)
      : legacyEffectiveOverall(report as Record<string, unknown>, snapshot as Record<string, unknown>, team as Record<string, unknown>, playerId));
    return effectiveOverall !== null && Number.isSafeInteger(effectiveOverall) && effectiveOverall >= 1
      ? {
          ...validPlayer,
          effectiveStats: {
            overall: effectiveOverall,
            pace: effectiveStats?.pace ?? validPlayer.pace,
            shooting: effectiveStats?.shooting ?? validPlayer.shooting,
            passing: effectiveStats?.passing ?? validPlayer.passing,
            dribbling: effectiveStats?.dribbling ?? validPlayer.dribbling,
            defending: effectiveStats?.defending ?? validPlayer.defending,
            physical: effectiveStats?.physical ?? validPlayer.physical,
            vision: effectiveStats?.vision ?? validPlayer.vision,
            composure: effectiveStats?.composure ?? validPlayer.composure,
          },
        }
      : validPlayer;
  } catch {
    return null;
  }
}

function validatedRecordPlayerCard(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const player = value as Record<string, unknown>;
  const stringFields = ['id', 'shortName', 'fullName', 'position', 'nation', 'club', 'season'];
  const numberFields = ['overall', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'composure', 'vision'];
  const validRarities = new Set(['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique']);
  if (!stringFields.every(field => typeof player[field] === 'string')
    || !numberFields.every(field => typeof player[field] === 'number' && Number.isFinite(player[field]))
    || !Array.isArray(player.traits) || !player.traits.every(trait => typeof trait === 'string')
    || typeof player.rarity !== 'string' || !validRarities.has(player.rarity)
    || (player.photoUrl !== undefined && player.photoUrl !== null && typeof player.photoUrl !== 'string')) return null;
  return player;
}

function storedRecordPlayerCard(playerCardJson: unknown): Record<string, unknown> | null {
  try {
    return validatedRecordPlayerCard(JSON.parse(String(playerCardJson ?? '')));
  } catch {
    return null;
  }
}

function normalizedRecordOverall(value: unknown): number | null {
  const overall = typeof value === 'number' ? value : value == null ? NaN : Number(value);
  return Number.isSafeInteger(overall) && overall >= 1 ? overall : null;
}

const EFFECTIVE_RECORD_CARD_FIELDS = [
  'overall', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'vision', 'composure',
] as const;

function normalizedEffectiveCardStats(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const stats = value as Record<string, unknown>;
  const normalized: Record<string, number> = {};
  for (const field of EFFECTIVE_RECORD_CARD_FIELDS) {
    const stat = normalizedRecordOverall(stats[field]);
    if (stat === null) return null;
    normalized[field] = stat;
  }
  return normalized;
}

function effectiveCardStatsFromContext(contextJson: unknown, playerId: string): Record<string, number> | null {
  try {
    const report: unknown = JSON.parse(String(contextJson ?? ''));
    if (!report || typeof report !== 'object' || Array.isArray(report)) return null;
    const reportRecord = report as Record<string, unknown>;
    const snapshot = reportRecord.historySnapshot;
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
    const snapshotRecord = snapshot as Record<string, unknown>;
    const savedStats = snapshotRecord.effectiveStatsByPlayerId;
    if (savedStats && typeof savedStats === 'object' && !Array.isArray(savedStats)) {
      const normalized = normalizedEffectiveCardStats((savedStats as Record<string, unknown>)[playerId]);
      if (normalized) return normalized;
    }
    const team = snapshotRecord.playerTeam;
    return team && typeof team === 'object' && !Array.isArray(team)
      ? legacyEffectiveCardStats(reportRecord, snapshotRecord, team as Record<string, unknown>, playerId)
      : null;
  } catch {
    return null;
  }
}

function storedRecordCardData(
  playerCardJson: unknown,
  effectiveOverall: number | null,
  contextEffectiveStats: Record<string, number> | null,
): { player_card: Record<string, unknown> | null; player_effective_stats: Record<string, number> | null } {
  const stored = storedRecordPlayerCard(playerCardJson);
  if (!stored) return { player_card: null, player_effective_stats: null };
  const { effectiveStats: embeddedStats, ...player } = stored;
  const effectiveStats = contextEffectiveStats ?? normalizedEffectiveCardStats(embeddedStats);
  const overall = effectiveOverall ?? effectiveStats?.overall ?? null;
  const displayedStats: Record<string, number> | null = effectiveStats
    ? { ...effectiveStats, ...(overall !== null ? { overall } : {}) }
    : overall !== null
      ? {
          overall,
          pace: Number(player.pace),
          shooting: Number(player.shooting),
          passing: Number(player.passing),
          dribbling: Number(player.dribbling),
          defending: Number(player.defending),
          physical: Number(player.physical),
          vision: Number(player.vision),
          composure: Number(player.composure),
        }
      : null;
  return { player_card: player, player_effective_stats: displayedStats };
}

// Use one campaign snapshot for every category card. The saved per-player map is
// authoritative; an effective-overall record is a fallback for archived legacy
// snapshots (competitions older than the 20th, archived before 2026-11-20, when archiving stopped).
const RECORD_CARD_EFFECTIVE_OVERALL_SQL = `COALESCE(
  (SELECT CAST(player_overall.value AS INTEGER)
     FROM competition_history h
     JOIN json_each(CASE WHEN json_valid(h.report_json)
       THEN COALESCE(json_extract(h.report_json, '$.historySnapshot.effectiveOverallByPlayerId'), '{}')
       ELSE '{}'
     END) player_overall ON player_overall.key = r.player_id
    WHERE h.id = r.competition_id
      AND player_overall.type IN ('integer', 'real')
      AND CAST(player_overall.value AS INTEGER) >= 1
    LIMIT 1),
  (SELECT MAX(e.value)
     FROM competition_records e
    WHERE e.competition_id = r.competition_id
      AND e.player_id = r.player_id
      AND e.category = 'effective_overall'),
  CASE WHEN r.category = 'effective_overall' THEN r.value END
)`;

const RECORD_CARD_CONTEXT_SQL = `(SELECT json_object(
  'source', json_extract(h.report_json, '$.source'),
  'historySnapshot', json_object(
    'playerTeam', CASE WHEN json_type(h.report_json, '$.historySnapshot.playerTeam') = 'object'
      THEN json(json_extract(h.report_json, '$.historySnapshot.playerTeam')) ELSE NULL END,
    'effectiveStatsByPlayerId', CASE WHEN json_type(h.report_json, '$.historySnapshot.effectiveStatsByPlayerId') = 'object'
      THEN json(json_extract(h.report_json, '$.historySnapshot.effectiveStatsByPlayerId')) ELSE NULL END,
    'effectiveOverallByPlayerId', CASE WHEN json_type(h.report_json, '$.historySnapshot.effectiveOverallByPlayerId') = 'object'
      THEN json(json_extract(h.report_json, '$.historySnapshot.effectiveOverallByPlayerId')) ELSE NULL END,
    'formatId', json_extract(h.report_json, '$.historySnapshot.formatId'),
    'finalResult', CASE WHEN json_type(h.report_json, '$.historySnapshot.finalResult') = 'object'
      THEN json(json_extract(h.report_json, '$.historySnapshot.finalResult')) ELSE NULL END,
    'playStyle', json_extract(h.report_json, '$.historySnapshot.playStyle'),
    'championId', json_extract(h.report_json, '$.historySnapshot.championId')
  )
)
FROM competition_history h
WHERE h.id = r.competition_id
  AND json_valid(h.report_json)
  AND json_type(h.report_json, '$.historySnapshot') = 'object')`;

function legacyEffectiveOverall(
  report: Record<string, unknown>,
  snapshot: Record<string, unknown>,
  teamRecord: Record<string, unknown>,
  playerId: string,
): number | null {
  const season = report.season;
  if (season && typeof season === 'object' && !Array.isArray(season)) {
    const highest = (season as Record<string, unknown>).highestEffectiveOverall;
    if (highest && typeof highest === 'object' && !Array.isArray(highest)) {
      const saved = highest as Record<string, unknown>;
      if (saved.playerId === playerId && typeof saved.value === 'number' && Number.isFinite(saved.value)) return Math.round(saved.value);
    }
  }

  return legacyEffectiveCardStats(report, snapshot, teamRecord, playerId)?.overall ?? null;
}

function legacyEffectiveCardStats(
  report: Record<string, unknown>,
  snapshot: Record<string, unknown>,
  teamRecord: Record<string, unknown>,
  playerId: string,
): Record<string, number> | null {
  const players = teamRecord.players;
  if (!Array.isArray(players) || players.length > 40) return null;

  const teamId = typeof teamRecord.id === 'string' ? teamRecord.id : '';
  const formatId = typeof snapshot.formatId === 'string' ? snapshot.formatId : '';
  const finalResult = snapshot.finalResult && typeof snapshot.finalResult === 'object' && !Array.isArray(snapshot.finalResult)
    ? snapshot.finalResult as Record<string, unknown>
    : null;
  const finalIncludesTeam = Boolean(finalResult && (finalResult.homeTeamId === teamId || finalResult.awayTeamId === teamId));
  const isServerRecord = report.source === 'server';
  const isLosing = isServerRecord
    ? snapshot.championId !== teamId
    : finalIncludesTeam && (finalResult!.homeTeamId === teamId
      ? Number(finalResult!.homeGoals) < Number(finalResult!.awayGoals)
      : Number(finalResult!.awayGoals) < Number(finalResult!.homeGoals));

  try {
    const effective = getTeamEffectiveStats(teamRecord as unknown as Team, {
      playStyle: typeof snapshot.playStyle === 'string' ? snapshot.playStyle : undefined,
      isKnockout: formatId !== 'league',
      isFinal: isServerRecord || finalIncludesTeam,
      isLosing,
    });
    const stats = effective[playerId];
    if (!stats) return null;
    return normalizedEffectiveCardStats(stats);
  } catch {
    return null;
  }
}

async function loadRecordHighlights(env: AccountEnv, userId: string): Promise<Record<string, unknown>[]> {
  // Avoid scanning the global rank index before the per-user window has filtered its rows.
  const rows = await env.DB.prepare(`WITH user_records AS MATERIALIZED (
      SELECT r.id, r.user_id, r.category, r.difficulty_id, r.player_id, r.player_name, r.player_photo_url, r.value,
             r.team_name_snapshot, r.crest_id_snapshot, r.created_at, r.competition_id,
             r.mode, r.format_id, r.completed_at, r.player_card_json
        FROM competition_records r INDEXED BY idx_competition_records_user
       WHERE r.user_id = ? AND r.verified = 1
         AND r.difficulty_id IN (${RANKED_DIFFICULTY_SQL})
         AND r.category IN ('goals', 'assists', 'saves', 'effective_overall')
    ), ranked_user_records AS (
      SELECT r.*,
             ROW_NUMBER() OVER (
               PARTITION BY r.difficulty_id, r.category
               ORDER BY r.value DESC, r.created_at ASC, r.id ASC
             ) AS user_record_rank
        FROM user_records r
    ), personal_records AS MATERIALIZED (
      SELECT * FROM ranked_user_records WHERE user_record_rank = 1
    )
    SELECT r.category, r.difficulty_id, r.player_id, r.player_name, r.player_photo_url, r.value,
           r.team_name_snapshot, r.crest_id_snapshot,
           p.display_name AS profile_display_name, p.avatar_key AS profile_avatar_key,
           p.avatar_background_key AS profile_avatar_background_key, p.avatar_url AS profile_avatar_url,
           p.avatar_frame_key AS profile_avatar_frame_key,
           r.mode, r.format_id, r.completed_at,
           r.player_card_json, ${RECORD_CARD_EFFECTIVE_OVERALL_SQL} AS effective_overall_snapshot,
           ${RECORD_CARD_CONTEXT_SQL} AS player_card_context,
           1
             + (SELECT COUNT(*) FROM competition_records ahead
                 WHERE ahead.verified = 1 AND ahead.difficulty_id = r.difficulty_id
                   AND ahead.category = r.category AND ahead.value > r.value)
             + (SELECT COUNT(*) FROM competition_records ahead
                 WHERE ahead.verified = 1 AND ahead.difficulty_id = r.difficulty_id
                   AND ahead.category = r.category AND ahead.value = r.value
                   AND ahead.created_at < r.created_at)
             + (SELECT COUNT(*) FROM competition_records ahead
                 WHERE ahead.verified = 1 AND ahead.difficulty_id = r.difficulty_id
                   AND ahead.category = r.category AND ahead.value = r.value
                   AND ahead.created_at = r.created_at AND ahead.id < r.id) AS rank_position
      FROM personal_records r
      LEFT JOIN profiles p ON p.user_id = r.user_id
     ORDER BY r.difficulty_id, CASE r.category WHEN 'goals' THEN 1 WHEN 'assists' THEN 2 WHEN 'saves' THEN 3 ELSE 4 END`)
    .bind(userId).all();
  return rows.results.map((row: any) => {
    const { player_card_json: playerCardJson, effective_overall_snapshot: effectiveOverallSnapshot, player_card_context: playerCardContext, ...record } = row;
    const contextStats = effectiveCardStatsFromContext(playerCardContext, String(row.player_id));
    const effectiveOverall = normalizedRecordOverall(effectiveOverallSnapshot) ?? contextStats?.overall ?? null;
    const cardData = storedRecordCardData(playerCardJson, effectiveOverall, contextStats);
    return {
      ...record,
      ...(record.category === 'effective_overall' && effectiveOverall !== null ? { value: effectiveOverall } : {}),
      rank_position: Number(row.rank_position),
      ...cardData,
    };
  });
}

async function achievementsPayload(env: AccountEnv, userId: string, records?: Array<Record<string, unknown>>) {
  await ensureAchievementsCurrent(env.DB, userId);
  const [achievements, claimedRewards, rarity, chosen, recordRows] = await Promise.all([
    loadAchievements(env.DB, userId),
    loadAchievementRewardClaims(env.DB, userId),
    achievementRarity(env.DB),
    loadShowcase(env.DB, userId),
    records
      ? Promise.resolve(records)
      : ttlMemo(env.DB, `record-keys:${userId}`, DISPLAY_AGGREGATE_TTL_MS, () => env.DB.prepare(`SELECT DISTINCT difficulty_id, category FROM competition_records WHERE user_id = ? AND verified = 1`)
        .bind(userId).all<Record<string, unknown>>().then(result => result.results)),
  ]);
  const recordKeys = recordRows.map(row => ({ difficultyId: String(row.difficulty_id), category: String(row.category) }));
  // A pinned achievement stays on the mural only while it is unlocked (a rule change can lock it again).
  const levels = new Map(achievements.map(state => [state.id, state.level]));
  const cardIds = chosen.filter((item): item is Extract<ShowcaseItem, { type: 'card' }> => item.type === 'card').map(item => item.cardId);
  const cardRows = cardIds.length > 0
    ? await env.DB.prepare(`SELECT s.card_id, s.copies, COALESCE(p.matches, 0) AS event_matches
      FROM user_stickers s LEFT JOIN user_event_card_progress p ON p.user_id = s.user_id AND p.card_id = s.card_id
      WHERE s.user_id = ? AND s.copies > 0 AND s.card_id IN (${cardIds.map(() => '?').join(',')})`)
      .bind(userId, ...cardIds).all<{ card_id: string; copies: number; event_matches: number }>()
    : { results: [] as { card_id: string; copies: number; event_matches: number }[] };
  const cardLevels = new Map(cardRows.results.map(row => [row.card_id, albumLevelForCard(row.card_id, Number(row.copies), row.event_matches)]));
  const pinned = chosen.flatMap<ShowcaseItem>(item => {
    if (item.type === 'achievement') return (levels.get(item.id) ?? 0) > 0 ? [item] : [];
    if (item.type === 'card') {
      const albumLevel = cardLevels.get(item.cardId);
      return albumLevel ? [{ ...item, albumLevel: albumLevel as 1 | 2 | 3 | 4 | 5 }] : [];
    }
    return [item];
  });
  const automatic = pinned.length === 0;
  const items = automatic
    ? automaticShowcase(achievements, rarity, recordKeys, await ttlMemo(env.DB, `best-cards:${userId}`, DISPLAY_AGGREGATE_TTL_MS, () => bestAlbumCards(env.DB, userId, SHOWCASE_MAX_ITEMS)))
    : pinned;
  const hasKaneFrameInShowcase = items.some(item => item.type === 'card' && item.cardId === 'kane_ballon_dor_2026_unico' && (item.albumLevel ?? 1) >= 2);
  const galaFrameSetOwned = hasKaneFrameInShowcase
    ? Boolean(await env.DB.prepare(`SELECT 1 AS owned FROM main_event_items WHERE user_id = ? AND event_id = ? AND item_id = ? LIMIT 1`)
      .bind(userId, GALA_EVENT_ID, 'kane-card-frame-set').first())
    : undefined;
  // Mbappé e Maradona (conjunto de molduras do Olimpo): uma leitura só quando algum deles está na vitrine com ★2 ou mais.
  const hasOlimpoFrameInShowcase = items.some(item => item.type === 'card' && cardFrameSetFor(item.cardId)?.itemId === OLIMPO_FRAME_SET.itemId && (item.albumLevel ?? 1) >= 2);
  const olimpoFrameSetOwned = hasOlimpoFrameInShowcase
    ? Boolean(await env.DB.prepare(`SELECT 1 AS owned FROM main_event_items WHERE user_id = ? AND event_id = ? AND item_id = ? LIMIT 1`)
      .bind(userId, OLIMPO_FRAME_SET.eventId, OLIMPO_FRAME_SET.itemId).first())
    : undefined;
  return {
    achievements,
    claimedRewards,
    rarity,
    showcase: { items, automatic, ...(galaFrameSetOwned === undefined ? {} : { galaFrameSetOwned }), ...(olimpoFrameSetOwned === undefined ? {} : { olimpoFrameSetOwned }) },
  };
}

/** The account's best album cards (rarest first, then highest level), as mural items. */
async function bestAlbumCards(db: D1Database, userId: string, limit: number): Promise<Array<Extract<ShowcaseItem, { type: 'card' }>>> {
  const rows = await db.prepare(`SELECT s.card_id, s.copies, COALESCE(p.matches, 0) AS event_matches
    FROM user_stickers s LEFT JOIN user_event_card_progress p ON p.user_id = s.user_id AND p.card_id = s.card_id
    WHERE s.user_id = ? AND s.copies > 0`).bind(userId).all<{ card_id: string; copies: number; event_matches: number }>();
  const order: Record<string, number> = { unique: 0, immortal: 1, legendary: 2, gold: 3, silver: 4, bronze: 5 };
  const catalog = albumCatalog().stickers;
  return rows.results
    .flatMap(row => {
      const sticker = catalog.get(row.card_id);
      const level = albumLevelForCard(row.card_id, Number(row.copies), row.event_matches);
      return sticker && level ? [{ cardId: row.card_id, albumLevel: level as 1 | 2 | 3 | 4 | 5, rank: order[sticker.rarity] ?? 9, number: sticker.number }] : [];
    })
    .sort((a, b) => a.rank - b.rank || b.albumLevel - a.albumLevel || a.number - b.number)
    .slice(0, limit)
    .map(({ cardId, albumLevel }) => ({ type: 'card' as const, cardId, albumLevel }));
}

async function accountAchievements(env: AccountEnv, account: AuthenticatedAccount, url: URL): Promise<Response> {
  const payload = await achievementsPayload(env, account.id);
  // Levels reached at or after "since" (e.g. while an online report was open).
  const since = Number(url.searchParams.get('since'));
  const recentlyUnlocked = Number.isFinite(since) && since > 0
    ? payload.achievements.filter(state => state.level > 0 && (state.unlockedAt ?? 0) >= since).map(state => ({ id: state.id, level: state.level }))
    : [];
  return json({ ...payload, recentlyUnlocked });
}

/** Collects achievement packs: one reward ({ id, level }) or every pending one ({ all: true }). */
async function claimAchievementRewardsResponse(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const wanted = body?.all === true ? 'all' as const
    : typeof body?.id === 'string' && isKnownAchievement(body.id) && Number.isInteger(body.level) && achievementRewardKey(Number(body.level))
      ? [{ id: body.id, level: Number(body.level) }] : null;
  if (!wanted) return json({ error: 'invalid_claim', message: 'Prêmio inválido.' }, 400);
  await ensureAchievementsCurrent(env.DB, account.id);
  const claimed = await claimAchievementRewards(env.DB, account.id, wanted);
  const payload = await achievementsPayload(env, account.id);
  return json({ claimed: claimed.map(reward => ({ ...reward, key: achievementRewardKey(reward.level) })), ...payload });
}

async function updateShowcase(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  await ensureAchievementsCurrent(env.DB, account.id);
  const result = await saveShowcase(env.DB, account.id, body.items);
  if ('error' in result) {
    const message = result.error === 'showcase_item_not_owned'
      ? 'Só é possível fixar conquistas desbloqueadas, recordes seus e cartas do Álbum que você possui.'
      : 'Mural inválido.';
    return json({ error: result.error, message }, 400);
  }
  return json({ showcase: { items: result.items, automatic: result.items.length === 0 } });
}

async function accountRecordHighlights(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const records = await loadRecordHighlights(env, account.id);
  return json({ records });
}

/** Optional difficulty filter of the score ranking: null = overall. */
function scoreDifficultyFilter(url: URL): { difficulty: RankedDifficultyId | null; error?: Response } {
  const raw = url.searchParams.get('difficulty');
  if (!raw || raw === 'all') return { difficulty: null };
  if (!isRankedDifficulty(raw)) return { difficulty: null, error: json({ error: 'invalid_difficulty' }, 400) };
  return { difficulty: raw };
}

async function scoreLeaderboard(env: AccountEnv, url: URL): Promise<Response> {
  const { difficulty, error } = scoreDifficultyFilter(url);
  if (error) return error;
  const { bounds, invalid } = seasonFromUrl(url);
  if (invalid) return json({ error: 'invalid_season' }, 400);
  await finalizeEndedSeasons(env.DB);
  const rows = await env.DB.prepare(`WITH totals AS (
      ${scoreTotalsSql(difficulty)}
    )
    SELECT p.username, p.display_name, p.avatar_key, p.avatar_background_key, p.avatar_url, p.avatar_frame_key, p.name_style_key, p.cover_key, p.cover_url,
      latest.team_name AS team_name_snapshot, latest.crest_id AS crest_id_snapshot,
      totals.points, totals.scored_competitions, totals.titles
    FROM totals
    JOIN profiles p ON p.user_id = totals.user_id
    LEFT JOIN competition_history latest ON latest.id = (
      SELECT h.id FROM competition_history h
      WHERE h.user_id = totals.user_id
      ORDER BY h.completed_at DESC, h.id DESC
      LIMIT 1
    )
    WHERE p.visibility = 'public' AND totals.points > 0
    ORDER BY ${SCORE_RANKING_ORDER}
    LIMIT 10`).bind(...scoreTotalsBinds(bounds, difficulty)).all();
  const ranking = rows.results.map((row: any) => ({
    ...row,
    points: Number(row.points ?? 0),
    scored_competitions: Number(row.scored_competitions ?? 0),
    titles: Number(row.titles ?? 0),
  }));
  return json({ ranking, difficulty, season: bounds.season, seasonStart: bounds.start, seasonEnd: bounds.end });
}

async function getScoreLeaderboardPosition(env: AccountEnv, account: AuthenticatedAccount, difficulty: RankedDifficultyId | null = null, bounds = seasonBounds(currentSeason())) {
  const row = await env.DB.prepare(`WITH totals AS (
      ${scoreTotalsSql(difficulty)}
    ), ranked AS (
      SELECT p.user_id,
        ROW_NUMBER() OVER (
          ORDER BY ${SCORE_RANKING_ORDER}
        ) AS position
      FROM totals
      JOIN profiles p ON p.user_id = totals.user_id
      WHERE p.visibility = 'public' AND totals.points > 0
    )
    SELECT ranked.position,
      COALESCE(totals.points, 0) AS points,
      COALESCE(totals.scored_competitions, 0) AS scored_competitions,
      COALESCE(totals.titles, 0) AS titles,
      (SELECT COUNT(*) FROM ranked) AS participants
    FROM (SELECT ? AS user_id) viewer
    LEFT JOIN totals ON totals.user_id = viewer.user_id
    LEFT JOIN ranked ON ranked.user_id = viewer.user_id`).bind(...scoreTotalsBinds(bounds, difficulty), account.id).first<{
      position: number | null;
      points: number;
      scored_competitions: number;
      titles: number;
      participants: number;
    }>();

  const position = row?.position == null ? null : Number(row.position);
  const isListed = account.visibility === 'public';
  return {
    position,
    participants: Number(row?.participants ?? 0),
    points: Number(row?.points ?? 0),
    scored_competitions: Number(row?.scored_competitions ?? 0),
    titles: Number(row?.titles ?? 0),
    status: !isListed ? 'profile_not_public' : position === null ? 'no_points' : 'ranked',
  } as const;
}

async function scoreLeaderboardPosition(env: AccountEnv, account: AuthenticatedAccount, url: URL): Promise<Response> {
  const { difficulty, error } = scoreDifficultyFilter(url);
  if (error) return error;
  const { bounds, invalid } = seasonFromUrl(url);
  if (invalid) return json({ error: 'invalid_season' }, 400);
  await finalizeEndedSeasons(env.DB);
  const [position, reward] = await Promise.all([
    ttlMemo(env.DB, `score-position:${account.id}:${difficulty ?? 'all'}:${bounds.season}`, 30_000, () => getScoreLeaderboardPosition(env, account, difficulty, bounds)),
    loadSeasonReward(env.DB, account.id, bounds.season),
  ]);
  return json({ ...position, difficulty, season: bounds.season, reward });
}

async function claimSeasonRewardResponse(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const season = Number(body?.season);
  // Only a closed season can be claimed.
  if (!Number.isSafeInteger(season) || season < 0 || season >= currentSeason()) return json({ error: 'invalid_season' }, 400);
  const reward = await claimSeasonReward(env.DB, account.id, season);
  if (!reward) return json({ error: 'no_season_reward' }, 404);
  return json({ reward });
}

const SEASON_PASS_MESSAGE: Record<SeasonPassError, string> = {
  no_pass: 'Esta temporada não tem passe.',
  season_not_started: 'Esta temporada ainda não começou.',
  season_over: 'Esta temporada já terminou.',
  invalid_claim: 'Recompensa inválida.',
  level_locked: 'Você ainda não chegou a este nível.',
  premium_required: 'Compre a trilha Premium para resgatar esta recompensa.',
  already_owned: 'Você já tem a trilha Premium desta temporada.',
  already_claimed: 'Esta recompensa já foi resgatada.',
  not_enough_coins: 'Moedas insuficientes.',
};

const SEASON_PASS_ERROR_STATUS: Record<SeasonPassError, number> = {
  no_pass: 404, season_not_started: 409, season_over: 409, invalid_claim: 400, level_locked: 409,
  premium_required: 409, already_owned: 409, already_claimed: 409, not_enough_coins: 409,
};

/** `?season=N` of the pass routes: the current season by default. */
function passSeasonFrom(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return currentSeason();
  const season = Number(value);
  return Number.isSafeInteger(season) && season >= 0 && season <= currentSeason() ? season : null;
}

async function seasonPassResponse(url: URL, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const season = passSeasonFrom(url.searchParams.get('season'));
  if (season === null) return json({ error: 'invalid_season' }, 400);
  const state = await loadSeasonPassState(env.DB, account.id, season);
  return state ? json(state) : json({ error: 'no_pass' }, 404);
}

async function seasonPassPremiumResponse(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const season = passSeasonFrom(body?.season);
  if (season === null) return json({ error: 'invalid_season' }, 400);
  const result = await purchasePassPremium(env.DB, account.id, season);
  if (!result.ok) return json({ error: result.error, message: SEASON_PASS_MESSAGE[result.error] }, SEASON_PASS_ERROR_STATUS[result.error]);
  return seasonPassResponse(new URL(`https://pass.local/?season=${season}`), env, account);
}

async function seasonPassClaimResponse(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const season = passSeasonFrom(body?.season);
  if (season === null) return json({ error: 'invalid_season' }, 400);
  const result = await claimPassLevel(env.DB, account.id, season, body?.track, body?.level);
  if (!result.ok) return json({ error: result.error, message: SEASON_PASS_MESSAGE[result.error] }, SEASON_PASS_ERROR_STATUS[result.error]);
  const state = await loadSeasonPassState(env.DB, account.id, season);
  return json({ reward: result.value.reward, state });
}

async function updatePresence(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const body = await readJson(request);
  const presenceId = typeof body?.presenceId === 'string' ? body.presenceId : '';
  const status = body?.status;
  const revision = Number(body?.revision);
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(presenceId)
    || !['available', 'busy', 'away'].includes(String(status))
    || !Number.isSafeInteger(revision) || revision < 1) {
    return json({ error: 'invalid_presence' }, 400);
  }

  const now = Date.now();
  const changed = await writePresence(env, account.id, presenceId, status as PresenceStatus, revision, now, ACCOUNT_PRESENCE_TTL_MS);
  // "Visto há X" for friends: the last moment the app was open and active.
  if (status !== 'away') await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ? AND last_seen_at <= ?')
    .bind(now, account.id, now - PRESENCE_LAST_SEEN_WRITE_INTERVAL_MS).run();
  if (body?.statusChanged === true && status === 'busy' && changed) {
    await env.DB.prepare(`UPDATE room_invitations SET status = 'expired', updated_at = ?
      WHERE invitee_user_id = ? AND status = 'pending'`)
      .bind(now, account.id).run();
  }
  return json({ ok: true });
}

async function roomInvitationsList(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const now = Date.now();
  await env.DB.prepare(`UPDATE room_invitations SET status = 'expired', updated_at = ?
    WHERE invitee_user_id = ? AND status = 'pending' AND (expires_at <= ? OR created_at <= ?)`)
    .bind(now, account.id, now, now - ROOM_INVITATION_TTL_MS).run();
  const rows = await env.DB.prepare(`SELECT i.id, i.room_code, i.inviter_user_id, i.created_at, i.expires_at,
      p.username AS inviter_username, p.display_name AS inviter_display_name, p.avatar_key AS inviter_avatar_key,
      p.avatar_background_key AS inviter_avatar_background_key
    FROM room_invitations i
    JOIN profiles p ON p.user_id = i.inviter_user_id
    WHERE i.invitee_user_id = ? AND i.status = 'pending' AND i.expires_at > ? AND i.created_at > ?
    ORDER BY i.created_at DESC LIMIT 50`).bind(account.id, now, now - ROOM_INVITATION_TTL_MS).all();
  return json({ invitations: rows.results });
}

async function pushSubscription(request: Request, env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  if (request.method === 'GET') {
    const enabled = isPushConfigured(env);
    return json({ enabled, publicKey: enabled ? env.VAPID_PUBLIC_KEY ?? null : null });
  }

  const body = await readJson(request);
  if (request.method === 'DELETE') {
    if (!isValidPushEndpoint(body?.endpoint)) return json({ error: 'invalid_push_endpoint' }, 400);
    await env.DB.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?')
      .bind(account.id, body.endpoint).run();
    return json({ ok: true });
  }

  if (request.method !== 'PUT') return json({ error: 'method_not_allowed' }, 405);
  if (!isPushConfigured(env)) return json({ error: 'push_not_configured' }, 503);

  const endpoint = body?.endpoint;
  const rawKeys = body?.keys;
  const keys = rawKeys && typeof rawKeys === 'object' && !Array.isArray(rawKeys)
    ? rawKeys as Record<string, unknown>
    : {};
  const p256dh = typeof keys.p256dh === 'string' ? keys.p256dh : '';
  const auth = typeof keys.auth === 'string' ? keys.auth : '';
  const base64UrlKey = /^[A-Za-z0-9_-]+$/;
  if (!isValidPushEndpoint(endpoint)
    || p256dh.length < 40 || p256dh.length > 200 || !base64UrlKey.test(p256dh)
    || auth.length < 16 || auth.length > 100 || !base64UrlKey.test(auth)) {
    return json({ error: 'invalid_push_subscription' }, 400);
  }

  const now = Date.now();
  await env.DB.prepare(`INSERT INTO push_subscriptions
      (endpoint, user_id, p256dh, auth, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      updated_at = excluded.updated_at`)
    .bind(endpoint, account.id, p256dh, auth, now, now).run();
  await env.DB.prepare(`DELETE FROM push_subscriptions
    WHERE user_id = ? AND endpoint NOT IN (
      SELECT endpoint FROM push_subscriptions WHERE user_id = ?
      ORDER BY updated_at DESC LIMIT 8
    )`).bind(account.id, account.id).run();
  return json({ ok: true });
}

async function friendCreate(
  request: Request,
  env: AccountEnv,
  account: AuthenticatedAccount,
  context?: PushExecutionContext,
): Promise<Response> {
  const body = await readJson(request);
  const username = normalizeUsername(String(body?.username ?? ''));
  if (!USERNAME_RE.test(username)) return json({ error: 'invalid_friend_username' }, 400);
  if (username === account.username) return json({ error: 'cannot_add_self' }, 400);
  const target = await env.DB.prepare('SELECT user_id FROM profiles WHERE username = ?').bind(username).first<{ user_id: string }>();
  if (!target) return json({ error: 'user_not_found' }, 404);
  const existing = await env.DB.prepare(`SELECT id, requester_id, addressee_id, status, blocked_by FROM friendships
    WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`)
    .bind(account.id, target.user_id, target.user_id, account.id).first<{ id: string; requester_id: string; addressee_id: string; status: string; blocked_by: string | null }>();
  const now = Date.now();
  const gate = await friendRequestGate(env, account.id, existing);
  if (gate) return gate;
  if (existing?.status === 'accepted') return json({ error: 'already_friends' }, 409);
  const shouldNotify = !existing
    || existing.status !== 'pending'
    || existing.requester_id !== account.id
    || existing.addressee_id !== target.user_id;
  let friendshipId: string;
  if (existing) {
    friendshipId = existing.id;
    await env.DB.prepare('UPDATE friendships SET requester_id = ?, addressee_id = ?, status = \'pending\', updated_at = ? WHERE id = ?')
      .bind(account.id, target.user_id, now, existing.id).run();
  } else {
    friendshipId = `fr_${randomToken(12)}`;
    await env.DB.prepare('INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES (?, ?, ?, \'pending\', ?, ?)')
      .bind(friendshipId, account.id, target.user_id, now, now).run();
  }
  if (shouldNotify) schedulePush(env, context, target.user_id, {
    title: 'Novo pedido de amizade',
    body: `${account.displayName} enviou um pedido de amizade.`,
    url: '/?open=notifications',
    tag: `friend-request:${friendshipId}`,
  });
  return json({ ok: true });
}

async function friendUpdate(
  request: Request,
  env: AccountEnv,
  account: AuthenticatedAccount,
  id: string,
  context?: PushExecutionContext,
): Promise<Response> {
  const body = await readJson(request);
  const action = String(body?.action ?? '');
  const row = await env.DB.prepare('SELECT * FROM friendships WHERE id = ? AND (requester_id = ? OR addressee_id = ?)')
    .bind(id, account.id, account.id).first<{ id: string; requester_id: string; addressee_id: string; status: string; blocked_by: string | null }>();
  if (!row) return json({ error: 'friendship_not_found' }, 404);
  const now = Date.now();
  const relation = await friendRelationAction(env, account, row, action, now);
  if (relation) return relation;
  if (action === 'accept' && row.addressee_id === account.id) {
    await env.DB.prepare('UPDATE friendships SET status = \'accepted\', updated_at = ? WHERE id = ?').bind(now, id).run();
    if (row.status === 'pending') schedulePush(env, context, row.requester_id, {
      title: 'Pedido de amizade aceito',
      body: `${account.displayName} aceitou seu pedido de amizade.`,
      url: '/?open=friends',
      tag: `friend-accepted:${id}`,
    });
  } else if (action === 'decline' && row.addressee_id === account.id) {
    await env.DB.prepare('UPDATE friendships SET status = \'declined\', updated_at = ? WHERE id = ?').bind(now, id).run();
  } else if (action === 'remove') {
    const friendId = row.requester_id === account.id ? row.addressee_id : row.requester_id;
    await env.DB.batch([
      // A removed friend should no longer have an active conversation or an offer in flight.
      env.DB.prepare('DELETE FROM friend_messages WHERE friendship_id = ?').bind(id),
      env.DB.prepare('DELETE FROM album_friend_trades WHERE friendship_id = ?').bind(id),
      // Remove the like this account gave the friend; incoming likes are independent.
      env.DB.prepare('DELETE FROM profile_likes WHERE user_id = ? AND liker_id = ?').bind(friendId, account.id),
      env.DB.prepare('DELETE FROM friendships WHERE id = ?').bind(id),
    ]);
  } else {
    return json({ error: 'invalid_friend_action' }, 400);
  }
  return json({ ok: true });
}

/** A chat and trades are available only while this friendship is accepted. */
async function acceptedFriendship(env: AccountEnv, account: AuthenticatedAccount, friendshipId: string): Promise<{ id: string; requester_id: string; addressee_id: string } | null> {
  return env.DB.prepare(`SELECT id, requester_id, addressee_id FROM friendships
    WHERE id = ? AND status = 'accepted' AND (requester_id = ? OR addressee_id = ?) LIMIT 1`)
    .bind(friendshipId, account.id, account.id)
    .first<{ id: string; requester_id: string; addressee_id: string }>();
}

const FRIEND_MESSAGE_TTL_MS = 24 * 60 * 60 * 1000;
const FRIEND_MESSAGE_MAX_LENGTH = 500;

async function loadFriendMessages(env: AccountEnv, friendshipId: string, now: number) {
  const rows = await env.DB.prepare(`SELECT id, sender_id, body, created_at, expires_at
    FROM friend_messages WHERE friendship_id = ? AND expires_at > ?
    ORDER BY created_at DESC, id DESC LIMIT 200`).bind(friendshipId, now).all();
  return [...rows.results].reverse();
}

async function friendMessages(
  request: Request,
  env: AccountEnv,
  account: AuthenticatedAccount,
  friendshipId: string,
  context?: PushExecutionContext,
): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return json({ error: 'friendship_not_found' }, 404);
  const now = Date.now();
  // Expiration is enforced on every read and send; cleanup is shared across conversations.
  await env.DB.prepare('DELETE FROM friend_messages WHERE expires_at <= ?').bind(now).run();
  if (request.method === 'GET') {
    return json({ messages: await loadFriendMessages(env, friendshipId, now) });
  }
  const body = await readJson(request);
  const text = typeof body?.body === 'string' ? body.body.trim() : '';
  if (!text || text.length > FRIEND_MESSAGE_MAX_LENGTH) return json({ error: 'invalid_message' }, 400);
  const message = {
    id: `msg_${randomToken(12)}`,
    sender_id: account.id,
    body: text,
    created_at: now,
    expires_at: now + FRIEND_MESSAGE_TTL_MS,
  };
  await env.DB.prepare(`INSERT INTO friend_messages (id, friendship_id, sender_id, body, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)`).bind(message.id, friendshipId, account.id, text, now, message.expires_at).run();
  const recipientId = friendship.requester_id === account.id ? friendship.addressee_id : friendship.requester_id;
  const preview = text.length > 120 ? `${text.slice(0, 117)}...` : text;
  schedulePush(env, context, recipientId, {
    title: `Mensagem de ${account.displayName}`,
    body: preview,
    url: `/?open=chat&friendship=${encodeURIComponent(friendshipId)}`,
    tag: `friend-message:${friendshipId}`,
  }, Math.max(60, Math.floor((message.expires_at - now) / 1000)));
  return json({ message }, 201);
}

async function friendMessagesRead(env: AccountEnv, account: AuthenticatedAccount, friendshipId: string): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return json({ error: 'friendship_not_found' }, 404);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM friend_messages WHERE expires_at <= ?').bind(now),
    env.DB.prepare(`UPDATE friend_messages SET read_at = ?
      WHERE friendship_id = ? AND sender_id <> ? AND read_at IS NULL AND expires_at > ?`)
      .bind(now, friendshipId, account.id, now),
  ]);
  return json({ messages: await loadFriendMessages(env, friendshipId, now) });
}

/** Events with the account's progress, plus its frames and exclusive cards. */
async function accountEvents(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  const { states, unlocked, backgroundsUnlocked, avatarBackgrounds, covers, coversUnlocked, cardsUnlocked, crests, crestsUnlocked, eventCoaches, coachesUnlocked } = await syncEventRewards(env.DB, account.id);
  return json({
    events: states,
    frames: await loadOwnedFrames(env.DB, account.id),
    avatarBackgrounds,
    covers,
    eventCards: await loadOwnedEventCards(env.DB, account.id),
    eventCoaches,
    nameStyles: await loadOwnedNameStyles(env.DB, account.id),
    equippedFrame: account.avatarFrameKey,
    equippedCover: account.coverKey,
    unlocked,
    backgroundsUnlocked,
    coversUnlocked,
    cardsUnlocked,
    crests,
    crestsUnlocked,
    coachesUnlocked,
  });
}

/** Picks the account's option in a choice event (for good). */
async function chooseEvent(request: Request, env: AccountEnv, account: AuthenticatedAccount, eventId: string): Promise<Response> {
  const body = await readJson(request);
  const result = await chooseEventOption(env.DB, account.id, eventId, body?.choice);
  if ('error' in result) return json(result, result.error === 'already_chosen' ? 409 : 400);
  return accountEvents(env, account);
}

/** Album and coin rewards due for finished campaigns; never turns a saved campaign into an error. */
async function grantCampaignRewards(env: AccountEnv, userId: string): Promise<ItemGrant[]> {
  try {
    const album = await env.DB.prepare('SELECT created_at FROM user_album WHERE user_id = ?').bind(userId).first<{ created_at: number }>();
    return album ? await syncCampaignGrants(env.DB, userId, album.created_at) : [];
  } catch (error) {
    console.error('[album] grants after save failed:', error);
    return [];
  }
}

const ALBUM_ERROR_STATUS: Record<string, number> = {
  invalid_item: 400, invalid_card: 400, invalid_quantity: 400, not_for_sale: 400,
  item_not_owned: 409, not_enough_items: 409, no_spare_copy: 409, max_level: 409, card_locked: 409, already_owned: 409, not_enough_coins: 409, banner_unavailable: 503,
  banner_purchase_in_progress: 409, operation_failed: 500, invalid_pitch: 400, pitch_not_owned: 409, amulet_unavailable: 409,
};

/** The album state (after granting what is due) and the profile covers it won, plus whatever the operation returned. */
async function albumResponse(env: AccountEnv, userId: string, extra: Record<string, unknown> = {}, stickerIds?: string[]): Promise<Response> {
  const [{ state, grants }, covers, pitches, pitchKey] = await Promise.all([
    syncAlbum(env.DB, userId, Date.now(), stickerIds), loadOwnedCovers(env.DB, userId), loadOwnedPitches(env.DB, userId), loadEquippedPitch(env.DB, userId),
  ]);
  const inventoryNewCount = await loadInventoryNewsCount(env.DB, userId);
  const stickers = stickerIds === undefined ? undefined : new Map(state.stickers.map(([id, copies, spare, eventMatches = 0, marks = 0]) => [id, (marks ? [copies, spare, eventMatches, marks] : [copies, spare, eventMatches]) as readonly number[]]));
  const stickerChanges = stickerIds?.map(id => [id, stickers?.get(id) ?? null]);
  return json({
    ...state,
    ...(stickerIds === undefined ? {} : { stickers: undefined, stickerChanges }),
    grants, covers, pitches, pitchKey, inventoryNewCount, ...extra,
  });
}

/** Folga ao devolver `syncedAt`, para não perder uma gravação que terminou depois do início desta leitura. */
const ALBUM_SYNC_MARGIN_MS = 60_000;

/**
 * Leitura do Álbum. Sem `since` devolve a coleção inteira. Com `since` (o `syncedAt` da resposta anterior) devolve só as
 * cartas alteradas, no mesmo formato `stickerChanges` das ações, e o resto do estado (moedas, itens, páginas) como sempre.
 */
async function albumRead(env: AccountEnv, userId: string, url: URL): Promise<Response> {
  const startedAt = Date.now();
  const since = Number(url.searchParams.get('since'));
  const changed = Number.isFinite(since) && since > 0 && since <= startedAt ? await loadChangedStickerIds(env.DB, userId, since) : undefined;
  return albumResponse(env, userId, { syncedAt: startedAt - ALBUM_SYNC_MARGIN_MS }, changed);
}

function albumActionStickerIds(action: string, body: Record<string, unknown>, result: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  const add = (value: unknown) => { if (typeof value === 'string' && value.length > 0) ids.add(value); };
  if (action === 'open' && Array.isArray(result.cards)) {
    for (const card of result.cards) if (card && typeof card === 'object' && 'id' in card) add(card.id);
  } else if (action.startsWith('buy-') && action.includes('banner')) {
    const draws = Array.isArray(result.cards) ? result.cards : [result];
    for (const draw of draws) {
      if (!draw || typeof draw !== 'object' || !('card' in draw)) continue;
      const card = draw.card;
      if (card && typeof card === 'object' && 'id' in card) add(card.id);
    }
  } else if (action === 'apply' || action === 'sell') {
    add(body.cardId);
  } else if (action === 'apply-batch' || action === 'sell-batch') {
    const entries = action === 'apply-batch' ? body.applications : body.sales;
    if (Array.isArray(entries)) for (const entry of entries) {
      if (entry && typeof entry === 'object' && 'cardId' in entry) add(entry.cardId);
    }
  }
  return Array.from(ids);
}

/**
 * The account inventory: stackable items and what is new since the last visit.
 * The client refreshes the album first (campaign and achievement packs); event rewards sync here.
 */
async function accountInventory(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  await ensureAlbum(env.DB, account.id);
  await Promise.all(MAIN_EVENTS.map(event => syncMainEventCompetitionCredits(env.DB, account.id, Date.now(), event.id)
    .catch(error => console.error(`[main event] inventory sync failed for ${event.id}:`, error))));
  await syncEventRewards(env.DB, account.id);
  const loadedAt = Date.now();
  const [items, news] = await Promise.all([loadInventoryItems(env.DB, account.id), loadInventoryNews(env.DB, account.id, loadedAt)]);
  return json({ items, news, loadedAt });
}

/** Everything the account owns in cosmetics: the profile's "Personalizar" (frames, covers, name styles) and the Inventory's Cosméticos tab (also pitches, the equipped pitch and goal skins). */
async function accountAppearance(env: AccountEnv, account: AuthenticatedAccount): Promise<Response> {
  await ensureAlbum(env.DB, account.id);
  const { avatarBackgrounds, covers } = await syncEventRewards(env.DB, account.id);
  const [frames, nameStyles, goalSkins, clashSkins, pitches, pitchKey, patron] = await Promise.all([
    loadOwnedFrames(env.DB, account.id),
    loadOwnedNameStyles(env.DB, account.id),
    loadOwnedGoalSkins(env.DB, account.id),
    loadOwnedClashSkins(env.DB, account.id),
    loadOwnedPitches(env.DB, account.id),
    loadEquippedPitch(env.DB, account.id),
    loadPanteaoPatron(env.DB, account.id),
  ]);
  return json({ frames, covers, nameStyles, goalSkins, clashSkins, pitches, avatarBackgrounds, pitchKey, patron });
}

async function albumAction(request: Request, env: AccountEnv, account: AuthenticatedAccount, action: string): Promise<Response> {
  const body = await readJson(request) ?? {};
  if (action === 'mark') {
    // A light answer (just the marks): no wallet, no grants, no full album reload.
    const marked = await setCardMarks(env.DB, account.id, Array.isArray(body.cardIds) ? body.cardIds.map(String) : [],
      { locked: typeof body.locked === 'boolean' ? body.locked : undefined, favorite: typeof body.favorite === 'boolean' ? body.favorite : undefined });
    return 'error' in marked ? json(marked, ALBUM_ERROR_STATUS[marked.error] ?? 400) : json(marked);
  }
  await ensureAlbum(env.DB, account.id);
  let result: Record<string, unknown>;
  switch (action) {
    case 'open': result = await openItems(env.DB, account.id, String(body.item ?? ''), Number(body.quantity ?? 1)) as unknown as Record<string, unknown>; break;
    case 'apply': result = await applyCopy(env.DB, account.id, String(body.cardId ?? ''), Number(body.quantity ?? 1)); break;
    case 'apply-batch': result = await applyCopiesBatch(env.DB, account.id, Array.isArray(body.applications) ? body.applications.map((application: unknown) => ({
      cardId: typeof application === 'object' && application !== null && 'cardId' in application ? String(application.cardId) : '',
      quantity: typeof application === 'object' && application !== null && 'quantity' in application ? Number(application.quantity) : 0,
    })) : []); break;
    case 'sell': result = await sellCopies(env.DB, account.id, String(body.cardId ?? ''), Number(body.quantity ?? 1)); break;
    case 'sell-batch': result = await sellCopiesBatch(env.DB, account.id, Array.isArray(body.sales) ? body.sales.map((sale: unknown) => ({
      cardId: typeof sale === 'object' && sale !== null && 'cardId' in sale ? String(sale.cardId) : '',
      quantity: typeof sale === 'object' && sale !== null && 'quantity' in sale ? Number(sale.quantity) : 0,
    })) : []); break;
    case 'buy-pack': result = await buyPack(env.DB, account.id, String(body.tier ?? ''), Number(body.quantity ?? 1)); break;
    case 'buy-amulet': result = await buyAmulet(env.DB, account.id, body.amulet, Number(body.quantity ?? 1)); break;
    case 'buy-frame': result = await buyAvatarFrame(env.DB, account.id, String(body.frameKey ?? '')); break;
    case 'buy-cover': result = await buyProfileCover(env.DB, account.id, String(body.coverKey ?? '')); break;
    case 'buy-name-style': result = await buyNameStyle(env.DB, account.id, String(body.styleKey ?? '')); break;
    case 'buy-pitch': result = await buyPitchSkin(env.DB, account.id, String(body.pitchKey ?? '')); break;
    case 'equip-pitch': result = await equipPitchSkin(env.DB, account.id, String(body.pitchKey ?? '')); break;
    case 'buy-daily-banner': result = { ...await buyDailyBannerCard(env.DB, account.id) }; break;
    case 'buy-banner-2': result = { ...await buyBanner2Card(env.DB, account.id) }; break;
    case 'buy-halloween-banner': result = { ...await buyHalloweenBannerCard(env.DB, account.id) }; break;
    case 'buy-daily-banner-batch': result = { ...await buyDailyBannerCards(env.DB, account.id, Number(body.quantity ?? 1)) }; break;
    case 'buy-banner-2-batch': result = { ...await buyBanner2Cards(env.DB, account.id, Number(body.quantity ?? 1)) }; break;
    case 'buy-halloween-banner-batch': result = { ...await buyHalloweenBannerCards(env.DB, account.id, Number(body.quantity ?? 1)) }; break;
    default: return json({ error: 'not_found' }, 404);
  }
  if ('error' in result) return json(result, ALBUM_ERROR_STATUS[String(result.error)] ?? 400);
  return albumResponse(env, account.id, { result }, albumActionStickerIds(action, body, result));
}

async function dailyRewardsResponse(env: AccountEnv, accountId: string, now: number): Promise<Response> {
  return json(await dailyRewardsView(env.DB, accountId, now));
}

async function claimDailyStreakReward(env: AccountEnv, accountId: string): Promise<Response> {
  const now = Date.now();
  const result = await claimDailyReward(env.DB, accountId, now);
  if (!result.ok) return json({ error: result.error, message: 'A recompensa de hoje já foi resgatada.' }, 409);
  return dailyRewardsResponse(env, accountId, now);
}

/** Whether the viewer may see this profile: public, their own, or a friend's "friends only". */
async function canViewProfile(env: AccountEnv, viewer: AuthenticatedAccount | null, account: AuthenticatedAccount): Promise<boolean> {
  if (viewer?.id === account.id || account.visibility === 'public') return true;
  if (account.visibility === 'private' || !viewer) return false;
  const friendship = await env.DB.prepare(`SELECT id FROM friendships
    WHERE status = 'accepted'
      AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))
    LIMIT 1`).bind(viewer.id, account.id, account.id, viewer.id).first<{ id: string }>();
  return Boolean(friendship);
}

/** Like (PUT) or unlike (DELETE) another player's profile. */
async function profileLike(request: Request, env: AccountEnv, username: string): Promise<Response> {
  const viewer = await authenticatedAccount(request, env);
  if (!viewer) return json({ error: 'authentication_required' }, 401);
  const row = await env.DB.prepare(`${ACCOUNT_SELECT(false)} WHERE p.username = ?`).bind(normalizeUsername(username)).first<UserRow>();
  if (!row) return json({ error: 'user_not_found' }, 404);
  const account = accountFromRow(row);
  if (account.id === viewer.id) return json({ error: 'cannot_like_self' }, 400);
  if (!(await canViewProfile(env, viewer, account))) return json({ error: 'profile_private' }, 403);
  const liked = request.method === 'PUT';
  if (liked) {
    await env.DB.prepare('INSERT OR IGNORE INTO profile_likes (user_id, liker_id, created_at) VALUES (?, ?, ?)').bind(account.id, viewer.id, Date.now()).run();
  } else {
    await env.DB.prepare('DELETE FROM profile_likes WHERE user_id = ? AND liker_id = ?').bind(account.id, viewer.id).run();
  }
  const count = await env.DB.prepare('SELECT COUNT(*) AS like_count FROM profile_likes WHERE user_id = ?').bind(account.id).first<{ like_count: number }>();
  return json({ liked, likeCount: Number(count?.like_count ?? 0) });
}

async function publicProfile(request: Request, env: AccountEnv, username: string): Promise<Response> {
  const row = await env.DB.prepare(`${ACCOUNT_SELECT()} WHERE p.username = ?`).bind(normalizeUsername(username)).first<UserRow>();
  if (!row) return json({ error: 'user_not_found' }, 404);
  const account = accountFromRow(row);
  const viewer = await authenticatedAccount(request, env);
  if (!(await canViewProfile(env, viewer, account))) return json({ error: 'profile_private' }, 403);
  const [likedByViewer, rivalry] = viewer && viewer.id !== account.id
    ? await Promise.all([
        env.DB.prepare('SELECT 1 AS liked FROM profile_likes WHERE user_id = ? AND liker_id = ?').bind(account.id, viewer.id).first().then(Boolean),
        loadRivalry(env.DB, viewer.id, account.id).catch(() => null),
      ])
    : [false, null];
  // Quem olha o perfil de outra pessoa lê tudo isso de um cache de 60 s. A própria pessoa sempre lê fresco.
  const loadHeavy = async () => {
    const [records, scorePosition, friendCountRow] = await Promise.all([
      loadRecordHighlights(env, account.id),
      getScoreLeaderboardPosition(env, account),
      env.DB.prepare(`SELECT COUNT(*) AS friend_count FROM friendships
        WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)`).bind(account.id, account.id).first<{ friend_count: number }>(),
    ]);
    const achievements = await achievementsPayload(env, account.id, records);
    const album = await albumSummary(env.DB, account.id).catch(() => null);
    return { records, scorePosition, friendCountRow, achievements, album };
  };
  const { records, scorePosition, friendCountRow, achievements, album } = viewer?.id === account.id
    ? await loadHeavy()
    : await ttlMemo(env.DB, `public-profile:${account.id}`, PUBLIC_PROFILE_TTL_MS, loadHeavy);
  const visibleScorePosition = account.visibility === 'public'
    ? scorePosition
    : { ...scorePosition, position: null, points: 0, scored_competitions: 0, titles: 0 };
  return json({
    profile: publicAccount(account),
    album,
    records,
    achievements,
    scorePosition: visibleScorePosition,
    friendCount: Number(friendCountRow?.friend_count ?? 0),
    likedByViewer,
    rivalry,
  });
}

export async function handleAccountRequest(
  request: Request,
  env: AccountEnv,
  context?: PushExecutionContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return null;
  if (url.pathname === '/api/auth/config' && request.method === 'GET') {
    return json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY?.trim() || null });
  }
  if (url.pathname === '/api/auth/register' && request.method === 'POST') return registerLocalAccount(request, env);
  if (url.pathname === '/api/auth/login' && request.method === 'POST') return loginLocalAccount(request, env);
  if (url.pathname === '/api/auth/me' && request.method === 'GET') {
    const account = await authenticatedAccount(request, env, true);
    // Opening the app freezes the standings of any season that closed meanwhile (throttled, idempotent).
    if (account) await finalizeEndedSeasons(env.DB).catch(error => console.error('season_finalize_failed', error));
    return json({ account: account ? publicAccount(account) : null });
  }
  if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) {
      const tokenHash = await sha256(token);
      const session = await env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash = ?').bind(tokenHash).first<{ user_id: string }>();
      if (session) {
        await clearPresence(env, session.user_id);
        await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(Date.now(), session.user_id).run();
      }
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    }
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0, !isLocalRequest(request)) });
  }
  if (url.pathname === '/api/records' && request.method === 'GET') return ttlMemoResponse(env.DB, `records${url.search}`, PUBLIC_LIST_TTL_MS, () => publicRecords(env, url));
  if (url.pathname === '/api/leaderboards/score' && request.method === 'GET') return ttlMemoResponse(env.DB, `score${url.search}`, PUBLIC_LIST_TTL_MS, () => scoreLeaderboard(env, url));
  const likeRoute = /^\/api\/users\/([^/]+)\/like$/.exec(url.pathname);
  if (likeRoute && (request.method === 'PUT' || request.method === 'DELETE')) return profileLike(request, env, decodeURIComponent(likeRoute[1]));
  if (url.pathname.startsWith('/api/users/') && request.method === 'GET') return publicProfile(request, env, decodeURIComponent(url.pathname.slice('/api/users/'.length)));

  if (url.pathname.startsWith('/api/account')) {
    const account = await authenticatedAccount(request, env, url.pathname === '/api/account/profile' && request.method === 'GET');
    if (!account) return json({ error: 'authentication_required' }, 401);
    if (request.method !== 'GET' && request.method !== 'HEAD'
      && url.pathname !== '/api/account/presence'
      && url.pathname !== '/api/account/playtime/heartbeat') {
      const isSocial = url.pathname.startsWith('/api/account/friends') || url.pathname.startsWith('/api/account/trades');
      const limited = await checkEdgeRateLimit(
        isSocial ? env.RL_SOCIAL : env.RL_API_WRITE,
        `${isSocial ? 'social' : 'write'}:${account.id}`,
      );
      if (limited) return limited;
    }
    if (url.pathname === '/api/account/playtime/heartbeat' && request.method === 'POST') {
      const body = await readJson(request) as { active?: unknown } | null;
      if (!body || typeof body.active !== 'boolean') return json({ error: 'invalid_playtime_heartbeat' }, 400);
      const totalSeconds = await recordPlaytimeHeartbeat(env.DB, account.id, Date.now(), body.active);
      if (body.active) {
        const hours = Math.floor(totalSeconds / 3600);
        const progress = await env.DB.prepare(`SELECT progress FROM user_achievements
          WHERE user_id = ? AND achievement_id = 'hours_on_the_pitch'`).bind(account.id).first<{ progress: number }>();
        if (hours > Number(progress?.progress ?? 0)) {
          await syncPlaytimeAchievement(env.DB, account.id, totalSeconds).catch(error => {
            console.error('[achievements] playtime evaluation failed:', error);
            return [];
          });
        }
      }
      return json({ totalSeconds });
    }
    if (url.pathname === '/api/account/profile' && request.method === 'GET') return json({ account: publicAccount(account) });
    if (url.pathname === '/api/account/profile' && request.method === 'PATCH') return profileUpdate(request, env, account);
    if (url.pathname === '/api/account/push/subscription'
      && (request.method === 'GET' || request.method === 'PUT' || request.method === 'DELETE')) {
      return pushSubscription(request, env, account);
    }
    if (url.pathname === '/api/account/rule-models' && request.method === 'GET') return json({ models: await listRuleModels(env.DB, account.id) });
    const ruleModelRoute = /^\/api\/account\/rule-models\/([^/]+)$/.exec(url.pathname);
    if (ruleModelRoute && request.method === 'PUT') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_json' }, 400);
      const saved = await saveRuleModel(env.DB, account.id, ruleModelRoute[1], body.name, body.rules);
      if (!saved.ok) return json({ error: saved.error, message: saved.message }, saved.error === 'too_many_models' ? 409 : 400);
      return json({ model: saved.model });
    }
    if (ruleModelRoute && request.method === 'DELETE') {
      if (!await deleteRuleModel(env.DB, account.id, ruleModelRoute[1])) return json({ error: 'invalid_id' }, 400);
      return json({ ok: true });
    }
    if (url.pathname === '/api/account/solo-campaign' && request.method === 'GET') return accountSoloCampaign(env, account);
    if (url.pathname === '/api/account/solo-campaign' && request.method === 'PUT') return accountSoloCampaignSave(request, env, account);
    if (url.pathname === '/api/account/solo-campaign' && request.method === 'DELETE') return accountSoloCampaignDelete(env, account);
    if (url.pathname === '/api/account/leaderboards/score-position' && request.method === 'GET') return scoreLeaderboardPosition(env, account, url);
    if (url.pathname === '/api/account/seasons/claim' && request.method === 'POST') return claimSeasonRewardResponse(request, env, account);
    if (url.pathname === '/api/account/season-pass' && request.method === 'GET') return seasonPassResponse(url, env, account);
    if (url.pathname === '/api/account/season-pass/premium' && request.method === 'POST') return seasonPassPremiumResponse(request, env, account);
    if (url.pathname === '/api/account/season-pass/claim' && request.method === 'POST') return seasonPassClaimResponse(request, env, account);
    if (url.pathname === '/api/account/records' && request.method === 'GET') return accountRecordHighlights(env, account);
    if (url.pathname === '/api/account/achievements/claim' && request.method === 'POST') return claimAchievementRewardsResponse(request, env, account);
    if (url.pathname === '/api/account/achievements' && request.method === 'GET') return accountAchievements(env, account, url);
    if (url.pathname === '/api/account/showcase' && request.method === 'PUT') return updateShowcase(request, env, account);
    if (url.pathname === '/api/account/events' && request.method === 'GET') return accountEvents(env, account);
    if (url.pathname === '/api/account/main-event' && request.method === 'GET') {
      const eventId = url.searchParams.get('eventId') ?? GALA_EVENT_ID;
      if (!MAIN_EVENT_BY_ID.has(eventId)) return json({ error: 'invalid_event' }, 404);
      return json(await getMainEventState(env.DB, account.id, Date.now(), eventId));
    }
    if (url.pathname === '/api/account/main-event/items' && request.method === 'GET') {
      const eventId = url.searchParams.get('eventId') ?? GALA_EVENT_ID;
      if (!MAIN_EVENT_BY_ID.has(eventId)) return json({ error: 'invalid_event' }, 404);
      return json({ ownedItems: await loadMainEventOwnedItems(env.DB, account.id, eventId) });
    }
    if (url.pathname === '/api/account/main-event/purchase' && request.method === 'POST') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_request' }, 400);
      const result = await purchaseMainEventItem(env.DB, account.id, body.itemId, body.requestId, Date.now(), typeof body.eventId === 'string' ? body.eventId : GALA_EVENT_ID);
      if ('error' in result && result.error === 'invalid_event') return json(result, 404);
      if ('error' in result) return json(result, ['event_not_active', 'insufficient_balance', 'item_already_owned', 'operation_in_progress', 'idempotency_conflict'].includes(result.error) ? 409 : 400);
      return json(result);
    }
    if (url.pathname === '/api/account/main-event/patron' && request.method === 'POST') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_request' }, 400);
      const result = await choosePanteaoPatron(env.DB, account.id, body.godId);
      if ('error' in result) return json(result, result.error === 'event_not_active' ? 409 : 400);
      return json(result);
    }
    if (url.pathname === '/api/account/main-event/consecrate' && request.method === 'POST') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_request' }, 400);
      const result = await consecratePanteaoGod(env.DB, account.id, body.godId);
      if ('error' in result) return json(result, result.error === 'invalid_god' ? 400 : 409);
      return json(result);
    }
    if (url.pathname === '/api/account/main-event/draw' && request.method === 'POST') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_request' }, 400);
      const result = await drawMainEventCard(env.DB, account.id, body.requestId, Date.now(), undefined, typeof body.eventId === 'string' ? body.eventId : GALA_EVENT_ID, body.quantity ?? 1);
      if ('error' in result && result.error === 'invalid_event') return json(result, 404);
      if ('error' in result) return json(result, ['event_not_active', 'insufficient_balance', 'operation_in_progress', 'idempotency_conflict'].includes(result.error) ? 409 : 400);
      return json(result);
    }
    if (url.pathname === '/api/account/daily-rewards' && request.method === 'GET') return dailyRewardsResponse(env, account.id, Date.now());
    if (url.pathname === '/api/account/daily-rewards/claim' && request.method === 'POST') return claimDailyStreakReward(env, account.id);
    if (url.pathname === '/api/account/album/daily-banner' && request.method === 'GET') return json(dailyBannerRotations());
    if (url.pathname === '/api/account/album/banner-2' && request.method === 'GET') return json(banner2Rotations());
    if (url.pathname === '/api/account/album/halloween-banner' && request.method === 'GET') return json(halloweenBannerRotations());
    if (url.pathname === '/api/account/album' && request.method === 'GET') return albumRead(env, account.id, url);
    if (url.pathname === '/api/account/inventory' && request.method === 'GET') return accountInventory(env, account);
    if (url.pathname === '/api/account/appearance' && request.method === 'GET') return accountAppearance(env, account);
    if (url.pathname === '/api/account/card-stats' && request.method === 'GET') return accountCardCareerStats(env, account, url);
    if (url.pathname === '/api/account/card-stats/all' && request.method === 'GET') return accountAllCardCareerStats(env, account);
    if (url.pathname === '/api/account/amulets' && request.method === 'PUT') return applyAmulets(request, env, account);
    if (url.pathname === '/api/account/last-team' && request.method === 'PUT') return saveLastTeam(request, env, account);
    if (url.pathname === '/api/account/dream-team' && request.method === 'PUT') return saveDreamTeam(request, env, account);
    if (url.pathname === '/api/account/patch-claims' && request.method === 'GET') return json({ claimed: await loadPatchClaims(env.DB, account.id) });
    if (url.pathname === '/api/account/patch-notes/claim' && request.method === 'POST') {
      const body = await readJson(request);
      const claim = await claimPatchNote(env.DB, account.id, String(body?.versionId ?? '').slice(0, 80), String(body?.itemId ?? '').slice(0, 80));
      return 'error' in claim ? json(claim, 404) : json({ ok: true, claimed: claim.claimed });
    }
    if (url.pathname === '/api/account/inventory/seen' && request.method === 'POST') {
      // Up to when the client loaded the inventory: anything granted after that stays new.
      const now = Date.now();
      const at = Number((await readJson(request))?.at);
      return json({ seenAt: await markInventorySeen(env.DB, account.id, Number.isSafeInteger(at) && at > 0 ? Math.min(at, now) : now) });
    }
    const albumRoute = url.pathname.match(/^\/api\/account\/album\/(open|apply|apply-batch|sell|sell-batch|mark|buy-pack|buy-amulet|buy-frame|buy-cover|buy-name-style|buy-pitch|equip-pitch|buy-daily-banner|buy-banner-2|buy-halloween-banner|buy-daily-banner-batch|buy-banner-2-batch|buy-halloween-banner-batch)$/);
    if (albumRoute && request.method === 'POST') return albumAction(request, env, account, albumRoute[1]);
    const eventChoice = url.pathname.match(/^\/api\/account\/events\/([a-z0-9-]+)\/choice$/);
    if (eventChoice && request.method === 'POST') return chooseEvent(request, env, account, eventChoice[1]);
    if (url.pathname === '/api/account/history' && request.method === 'GET') {
      const requestedPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
      // `?season=N` limits the list to the competitions completed inside that season. Absent or invalid: every season.
      const rawSeason = url.searchParams.get('season');
      const season = rawSeason !== null && rawSeason !== '' && isValidSeason(Number(rawSeason)) ? Number(rawSeason) : null;
      return historyList(env, account, Number.isFinite(requestedPage) ? requestedPage : 1, season, url.searchParams);
    }
    if (url.pathname === '/api/account/history' && request.method === 'POST') return historyCreate(request, env, account);
    const historyFavorite = url.pathname.match(/^\/api\/account\/(history|custom-history)\/([a-zA-Z0-9_-]+)\/favorite$/);
    if (historyFavorite && request.method === 'PUT') {
      const body = await readJson(request);
      if (typeof body?.favorite !== 'boolean') return json({ error: 'invalid_favorite' }, 400);
      const table = historyFavorite[1] === 'history' ? 'competition_history' : 'custom_competition_history';
      const existing = await env.DB.prepare(`SELECT favorite FROM ${table} WHERE id = ? AND user_id = ?`).bind(historyFavorite[2], account.id).first();
      if (!existing) return json({ error: 'history_not_found' }, 404);
      await env.DB.prepare(`UPDATE ${table} SET favorite = ? WHERE id = ? AND user_id = ? AND favorite != ?`).bind(body.favorite ? 1 : 0, historyFavorite[2], account.id, body.favorite ? 1 : 0).run();
      return json({ ok: true });
    }
    if (url.pathname === '/api/account/custom-history' && request.method === 'GET') {
      const requestedPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
      const rawSeason = url.searchParams.get('season');
      const season = rawSeason !== null && rawSeason !== '' && isValidSeason(Number(rawSeason)) ? Number(rawSeason) : null;
      return json(await listCustomHistory(env.DB, account.id, Number.isFinite(requestedPage) ? requestedPage : 1, season, url.searchParams));
    }
    if (url.pathname === '/api/account/custom-history' && request.method === 'POST') {
      const body = await readJson(request);
      if (!body) return json({ error: 'invalid_json' }, 400);
      const saved = await saveSoloCustomHistory(env.DB, account.id, body);
      return saved.ok ? json({ ok: true }) : json({ error: saved.error }, saved.status);
    }
    if (url.pathname === '/api/account/presence' && request.method === 'POST') return updatePresence(request, env, account);
    const social = await handleSocialRequest(request, env, account, url, context, ACCOUNT_PRESENCE_TTL_MS);
    if (social) return social;
    if (url.pathname === '/api/account/friends' && request.method === 'GET') return friendsList(env, account, ACCOUNT_PRESENCE_TTL_MS);
    if (url.pathname === '/api/account/friends' && request.method === 'POST') return friendCreate(request, env, account, context);
    const friendMessagesReadMatch = url.pathname.match(/^\/api\/account\/friends\/([^/]+)\/messages\/read$/);
    if (friendMessagesReadMatch && request.method === 'POST') {
      return friendMessagesRead(env, account, decodeURIComponent(friendMessagesReadMatch[1]));
    }
    const friendMessagesMatch = url.pathname.match(/^\/api\/account\/friends\/([^/]+)\/messages$/);
    if (friendMessagesMatch && (request.method === 'GET' || request.method === 'POST')) {
      return friendMessages(request, env, account, decodeURIComponent(friendMessagesMatch[1]), context);
    }
    if (url.pathname === '/api/account/room-invitations' && request.method === 'GET') return roomInvitationsList(env, account);
    // PATCH /api/account/room-invitations/:id (accept/decline) is handled by the
    // Worker (cloudflare-worker.ts), because it must validate against the room DO.
    const friendMatch = url.pathname.match(/^\/api\/account\/friends\/([^/]+)$/);
    if (friendMatch && request.method === 'PATCH') return friendUpdate(request, env, account, friendMatch[1], context);
    return json({ error: 'not_found' }, 404);
  }
  return null;
}
