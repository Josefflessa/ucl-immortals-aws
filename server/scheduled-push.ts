import { GAME_EVENTS, type GameEvent } from '../shared/game/events.js';
import { isWeekendCompetitionCoinBonusActive } from '../shared/game/competitionRanking.js';
import { MAIN_EVENTS, type MainEventDefinition } from '../shared/game/mainEvents.js';
import { PATCH_NOTES, PATCH_NOTE_PUSH_WINDOW_MS, patchNotePublishedAt, type PatchNoteVersion } from '../shared/patchNotes.js';
import { isPushConfigured, sendPushToUser, type PushEnvironment, type PushNotice } from './push.js';

const EVENT_START_LOOKBACK_MS = 30 * 60_000;
const SAO_PAULO_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export interface ScheduledPushNotice extends PushNotice {
  dispatchKey: string;
}

function saoPauloDateParts(timestamp: number): Record<string, string> {
  return Object.fromEntries(SAO_PAULO_DATE.formatToParts(new Date(timestamp))
    .filter(part => part.type !== 'literal')
    .map(part => [part.type, part.value]));
}

/** Notices that began recently enough to be announced by the 15-minute Worker cron. */
export function buildScheduledPushNotices(
  now = Date.now(),
  events: readonly GameEvent[] = GAME_EVENTS,
  mainEvents: readonly MainEventDefinition[] = MAIN_EVENTS,
  versions: readonly PatchNoteVersion[] = PATCH_NOTES,
): ScheduledPushNotice[] {
  if (!Number.isFinite(now) || Number.isNaN(new Date(now).getTime())) return [];

  const notices: ScheduledPushNotice[] = events
    .filter(event => event.startsAt <= now
      && event.startsAt > now - EVENT_START_LOOKBACK_MS
      && event.endsAt > now)
    .map(event => ({
      dispatchKey: `event-start:${event.id}`,
      title: 'Novo evento disponível',
      body: `${event.name} começou. Confira os objetivos e as recompensas por tempo limitado.`,
      url: '/?open=events',
      tag: `event-start:${event.id}`,
    }));

  for (const event of mainEvents) {
    if (event.startsAt <= now && event.startsAt > now - EVENT_START_LOOKBACK_MS && event.endsAt > now) {
      notices.push({
        dispatchKey: `main-event-start:${event.id}`,
        title: 'Novo evento principal disponível',
        body: `${event.name} começou. Confira as atividades, a loja e o banner da campanha.`,
        url: '/?open=events',
        tag: `main-event-start:${event.id}`,
      });
    }
  }

  // Novidades: uma versão com destaque e `publicadaEm` manda um único push. A janela é de dias (não de minutos) porque a data é
  // preenchida ao fechar a versão e o deploy pode vir horas depois. A chave única em D1 garante um envio só.
  for (const version of versions) {
    const publishedAt = patchNotePublishedAt(version);
    if (!version.destaque || publishedAt === null || publishedAt > now || publishedAt <= now - PATCH_NOTE_PUSH_WINDOW_MS) continue;
    const first = version.itens[0]?.texto;
    notices.push({
      dispatchKey: `patch-notes:${version.id}`,
      title: 'Novidades no UCL Immortals',
      body: first ? (first.length > 110 ? `${first.slice(0, 107).trimEnd()}...` : first) : 'Veja o que mudou no jogo.',
      url: '/?open=novidades',
      tag: `patch-notes:${version.id}`,
    });
  }

  const parts = saoPauloDateParts(now);
  const bonusJustStarted = isWeekendCompetitionCoinBonusActive(now)
    && !isWeekendCompetitionCoinBonusActive(now - EVENT_START_LOOKBACK_MS);
  if (parts.weekday === 'Fri' && bonusJustStarted) {
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    notices.push({
      dispatchKey: `weekend-bonus:${date}`,
      title: 'Bônus de fim de semana começou',
      body: 'Conclua competições até domingo e ganhe moedas em dobro.',
      url: '/',
      tag: `weekend-bonus:${date}`,
    });
  }

  return notices;
}

type PushDelivery = typeof sendPushToUser;

/**
 * Broadcasts newly due notices once. The unique D1 key makes overlapping or
 * retried cron runs idempotent; users without a current subscription are not
 * sent a catch-up notification later.
 */
export async function dispatchScheduledPushNotices(
  env: PushEnvironment,
  now = Date.now(),
  deliver: PushDelivery = sendPushToUser,
  events: readonly GameEvent[] = GAME_EVENTS,
  mainEvents: readonly MainEventDefinition[] = MAIN_EVENTS,
  versions: readonly PatchNoteVersion[] = PATCH_NOTES,
): Promise<void> {
  if (!isPushConfigured(env)) return;
  const notices = buildScheduledPushNotices(now, events, mainEvents, versions);
  if (notices.length === 0) return;

  try {
    // Primeiro reclama a chave de cada aviso (1 gravação, idempotente). Só quem reclamou lê a lista de inscritos: um aviso de janela
    // longa, como o de novidades, não pode ler todos os inscritos a cada 15 minutos durante dias.
    const claimed: ScheduledPushNotice[] = [];
    for (const notice of notices) {
      const claim = await env.DB.prepare(`INSERT OR IGNORE INTO push_dispatches (dispatch_key, dispatched_at)
        VALUES (?, ?)`)
        .bind(notice.dispatchKey, now)
        .run();
      if ((claim.meta?.changes ?? 0) === 1) claimed.push(notice);
    }
    if (claimed.length === 0) return;

    const subscribers = await env.DB.prepare('SELECT DISTINCT user_id FROM push_subscriptions ORDER BY user_id')
      .all<{ user_id: string }>();
    const userIds = (subscribers.results ?? []).map(row => row.user_id);

    for (const notice of claimed) {
      const { dispatchKey: _dispatchKey, ...payload } = notice;
      await Promise.allSettled(userIds.map(userId => deliver(env, userId, payload)));
    }
  } catch {
    // Scheduled notifications are best-effort and must not affect other Worker jobs.
    console.warn('Falha ao processar notificações programadas.');
  }
}
