import type { D1Database } from '@cloudflare/workers-types';
import { evaluateCompetitionEnd, type EvaluationResult } from '../../server/post-competition.js';
import { lambdaDatabase } from '../pg.js';

export interface AchievementsEvent { userId: string; now?: number }

/** Lê o histórico do jogador no RDS, avalia conquistas e objetivos de eventos, grava e devolve o desbloqueado. */
export async function run(db: D1Database, event: AchievementsEvent): Promise<EvaluationResult> {
  if (typeof event?.userId !== 'string' || event.userId.length === 0 || event.userId.length > 100) throw new Error('userId inválido');
  return evaluateCompetitionEnd(db, event.userId, Number.isFinite(event.now) ? Number(event.now) : Date.now());
}

export const handler = (event: AchievementsEvent) => run(lambdaDatabase(), event);
