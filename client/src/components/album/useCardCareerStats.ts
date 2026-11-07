import { useCallback, useEffect, useState } from 'react';
import type { CardCareerStatsView } from '@shared/game/cardCareerStats';
import { useAccount } from '../../contexts/AccountContext';

export type CardStatsStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Career numbers of every card of the account, by card id (a missing id means the card never played).
 * Nothing is fetched until `enabled` (the player picked a career order), and what the account context
 * already holds is shown at once: it only goes to the server when stale or after a competition ended.
 */
export function useCardCareerStats(enabled: boolean) {
  const { account, getCardCareerStats, peekCardCareerStats } = useAccount();
  const accountId = account?.id;
  const [stats, setStats] = useState<Record<string, CardCareerStatsView> | null>(() => peekCardCareerStats());
  const [status, setStatus] = useState<CardStatsStatus>('idle');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || !accountId) return;
    let alive = true;
    const cached = peekCardCareerStats();
    setStats(cached);
    setStatus(cached ? 'ready' : 'loading');
    getCardCareerStats()
      .then(value => { if (alive) { setStats(value); setStatus('ready'); } })
      .catch(() => { if (alive) setStatus('error'); });
    return () => { alive = false; };
  }, [enabled, accountId, attempt, getCardCareerStats, peekCardCareerStats]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { stats, status: enabled ? status : 'idle' as CardStatsStatus, retry };
}
