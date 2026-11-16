// UCL Immortals — the season pass on the client: the viewer's state from the server and its actions.
// XP, levels, the Imortal track and the missions are computed by the server (server/season-pass.ts).

import { useCallback, useEffect, useState } from 'react';
import { api } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import type { PassReward, PassTrack } from '@shared/game/seasonPass';

export interface SeasonMissionProgress { id: string; extra: boolean; progress: number; target: number; done: boolean }
export interface SeasonMissionPeriod { key: string; start: number; end: number; missions: SeasonMissionProgress[] }

export interface SeasonPassState {
  season: number;
  start: number;
  end: number;
  now: number;
  xp: number;
  level: number;
  premium: boolean;
  claims: { track: PassTrack; level: number }[];
  board: { daily: SeasonMissionPeriod; weekly: SeasonMissionPeriod };
}

interface ApiError extends Error { status?: number }

const readCache = new Map<number, SeasonPassState | 'none'>();

/** The pass of one season: `state` is null while loading, `none` is true for a season without a pass. */
export function useSeasonPass(season: number, enabled = true) {
  const { refresh: refreshAlbum } = useAlbum();
  const cached = readCache.get(season);
  const [state, setState] = useState<SeasonPassState | null>(cached && cached !== 'none' ? cached : null);
  const [none, setNone] = useState(cached === 'none');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api<SeasonPassState>(`/api/account/season-pass?season=${season}`);
      readCache.set(season, next);
      setState(next);
      setNone(false);
      setError('');
    } catch (err) {
      const failure = err as ApiError;
      if (failure.status === 404) {
        readCache.set(season, 'none');
        setState(null);
        setNone(true);
        return;
      }
      setError(failure.message || 'Não foi possível carregar o passe.');
    }
  }, [season]);

  useEffect(() => {
    if (!enabled) return;
    const entry = readCache.get(season);
    setState(entry && entry !== 'none' ? entry : null);
    setNone(entry === 'none');
    void load();
  }, [enabled, load, season]);

  const run = useCallback(async <T,>(path: string, body: Record<string, unknown>): Promise<T> => {
    setBusy(true);
    try {
      const result = await api<T>(path, { method: 'POST', body: JSON.stringify({ season, ...body }) });
      void refreshAlbum();
      return result;
    } finally {
      setBusy(false);
    }
  }, [refreshAlbum, season]);

  const buyPremium = useCallback(async () => {
    const next = await run<SeasonPassState>('/api/account/season-pass/premium', {});
    readCache.set(season, next);
    setState(next);
  }, [run, season]);

  const claim = useCallback(async (track: PassTrack, level: number): Promise<PassReward> => {
    const result = await run<{ reward: PassReward; state: SeasonPassState }>('/api/account/season-pass/claim', { track, level });
    readCache.set(season, result.state);
    setState(result.state);
    return result.reward;
  }, [run, season]);

  return { state, none, error, busy, reload: load, buyPremium, claim };
}
