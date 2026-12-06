/**
 * O que acontece depois que uma competição é gravada: avaliação de conquistas e eventos. Na Cloudflare roda
 * no próprio Worker. Na AWS a EC2 delega a uma função Lambda (`server/aws/lambda-invoker.ts`) e, se a
 * chamada falhar, cai no mesmo código local.
 */
import type { D1Database } from '@cloudflare/workers-types';
import { MAIN_EVENTS } from '../shared/game/mainEvents.js';
import { syncAchievements, type AchievementUnlock } from './achievements.js';
import { syncEventRewards } from './events.js';
import { syncMainEventCompetitionCredits } from './main-events.js';

export type EventRewardsResult = Awaited<ReturnType<typeof syncEventRewards>>;

export interface EvaluationResult {
  achievementsUnlocked: AchievementUnlock[];
  eventRewards: Pick<EventRewardsResult, 'unlocked' | 'cardsUnlocked' | 'coachesUnlocked'> & Partial<EventRewardsResult>;
}

export interface PostCompetition {
  /** Créditos de eventos principais, conquistas e objetivos de eventos. Devolve o que foi desbloqueado. */
  evaluate(userId: string, now: number): Promise<EvaluationResult>;
}

/** Ambiente opcional: sem estes campos, tudo roda localmente como na Cloudflare. */
export interface PostCompetitionEnv {
  DB: D1Database;
  POST_COMPETITION?: PostCompetition;
}

const EMPTY_REWARDS: EvaluationResult['eventRewards'] = { unlocked: [], cardsUnlocked: [], coachesUnlocked: [] };

/** Mesma sequência que existia inline: créditos, conquistas, eventos. Cada etapa falha sem derrubar a gravação. */
export async function evaluateCompetitionEnd(db: D1Database, userId: string, now: number): Promise<EvaluationResult> {
  await Promise.all(MAIN_EVENTS.map(event => syncMainEventCompetitionCredits(db, userId, now, event.id)
    .catch(error => console.error(`[main event] credit sync failed for ${event.id}:`, error))));
  // A failed evaluation is retried on the next profile access.
  const achievementsUnlocked = await syncAchievements(db, userId).catch(error => {
    console.error('[achievements] evaluation after save failed:', error);
    return [] as AchievementUnlock[];
  });
  const eventRewards = await syncEventRewards(db, userId).catch(error => {
    console.error('[events] evaluation after save failed:', error);
    return EMPTY_REWARDS;
  });
  return { achievementsUnlocked, eventRewards };
}

export function localPostCompetition(db: D1Database): PostCompetition {
  return { evaluate: (userId, now) => evaluateCompetitionEnd(db, userId, now) };
}

export function postCompetitionFor(env: PostCompetitionEnv): PostCompetition {
  return env.POST_COMPETITION ?? localPostCompetition(env.DB);
}
