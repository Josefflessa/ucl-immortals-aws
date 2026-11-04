import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { RANKED_DIFFICULTY_IDS, type RankedDifficultyId } from '@shared/game/competitionRanking';
import { DIFFICULTY_LEVELS, getRarityColor } from '@shared/game/gameData';
import type { CardCareerStatsView } from '@shared/game/cardCareerStats';
import { api, useAccount } from '../../contexts/AccountContext';
import DifficultyEmblem from '../game/DifficultyEmblem';
import SelectMenu, { type SelectMenuOption } from '../account/SelectMenu';
import { Button, Metric } from '../../design-system';

type DifficultyFilterValue = RankedDifficultyId | 'all';

const DIFFICULTY_OPTIONS: SelectMenuOption<DifficultyFilterValue>[] = [
  { value: 'all', text: 'Todas', label: <><Layers size={17} aria-hidden="true" />Todas</> },
  ...RANKED_DIFFICULTY_IDS.map(id => ({
    value: id,
    text: DIFFICULTY_LEVELS.find(level => level.id === id)?.name ?? id,
    color: getRarityColor(id),
    label: <><DifficultyEmblem difficulty={id} size={24} />{DIFFICULTY_LEVELS.find(level => level.id === id)?.name ?? id}</>,
  })),
];

const STAT_METRICS: Array<{ key: keyof CardCareerStatsView; label: string }> = [
  { key: 'matchesPlayed', label: 'Partidas' },
  { key: 'goals', label: 'Gols' },
  { key: 'assists', label: 'Assistências' },
  { key: 'ratingAverage', label: 'Nota média' },
  { key: 'shots', label: 'Chutes' },
  { key: 'shotsOnTarget', label: 'No alvo' },
  { key: 'keyPasses', label: 'Passes-chave' },
  { key: 'tackles', label: 'Desarmes' },
  { key: 'interceptions', label: 'Interceptações' },
  { key: 'saves', label: 'Defesas' },
  { key: 'fouls', label: 'Faltas' },
  { key: 'yellowCards', label: 'Amarelos' },
  { key: 'redCards', label: 'Vermelhos' },
];

function formatValue(value: number | null): string {
  if (value === null) return '—';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value);
}

export default function CardCareerStatsPanel({ cardId }: { cardId: string }) {
  const { account } = useAccount();
  const [difficulty, setDifficulty] = useState<DifficultyFilterValue>('all');
  const [stats, setStats] = useState<CardCareerStatsView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!account) {
      setStats(null);
      setLoading(false);
      setError(false);
      return;
    }
    let active = true;
    const query = new URLSearchParams({ cardId, difficulty });
    setLoading(true);
    setError(false);
    void api<{ stats: CardCareerStatsView }>(`/api/account/card-stats?${query.toString()}`)
      .then(result => { if (active) setStats(result.stats); })
      .catch(() => { if (active) { setStats(null); setError(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account, cardId, difficulty, retry]);

  return (
    <section aria-labelledby={`card-career-stats-title-${cardId}`} className="mt-6 border-t border-[var(--ui-line-subtle)] pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 id={`card-career-stats-title-${cardId}`} className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--ui-text-soft)]">Carreira desta carta</h3>
          <p className="mt-1 text-caption leading-relaxed text-[var(--ui-text-muted)]">Números acumulados desta versão exata do jogador.</p>
        </div>
        {account ? (
          <SelectMenu
            label="Dificuldade das estatísticas"
            value={difficulty}
            options={DIFFICULTY_OPTIONS}
            onChange={setDifficulty}
            className="shrink-0"
            buttonClassName="min-h-11"
          />
        ) : null}
      </div>

      {!account ? (
        <p className="mt-4 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-sm leading-relaxed text-[var(--ui-text-muted)]">
          Entre na sua conta para acompanhar as partidas, gols e assistências que esta carta acumular.
        </p>
      ) : loading ? (
        <div role="status" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-label="Carregando estatísticas" aria-busy="true">
          {STAT_METRICS.slice(0, 8).map(metric => <div key={metric.key} className="ui-panel ui-panel--inset h-[76px] animate-pulse rounded-lg" />)}
        </div>
      ) : error ? (
        <div className="mt-4 flex flex-col items-start gap-2 rounded-lg border border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)] p-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-[var(--ui-text-soft)]">Não foi possível carregar as estatísticas desta carta.</p>
          <Button type="button" intent="secondary" size="small" className="min-h-11" onClick={() => setRetry(value => value + 1)}>TENTAR DE NOVO</Button>
        </div>
      ) : stats && stats.matchesPlayed > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {STAT_METRICS.map(metric => (
            <Metric key={metric.key} label={metric.label} value={formatValue(stats[metric.key])} />
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-sm leading-relaxed text-[var(--ui-text-muted)]">
          Ainda não há partidas registradas para esta carta nessa dificuldade.
        </p>
      )}
      {account ? <p className="mt-3 text-caption leading-relaxed text-[var(--ui-text-faint)]">Campanhas salvas antes desta atualização não têm dados detalhados por jogador.</p> : null}
    </section>
  );
}
