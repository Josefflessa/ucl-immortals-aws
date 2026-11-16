// The phone's difficulty step: the five levels as a row of emblems to tap, and below it the chosen one on a
// stage (big emblem, how strong the bots are, and its rewards when there is an account).
// Same shape as the formation step: a selector row, then what you are choosing.
import { Info } from 'lucide-react';
import { DIFFICULTY_LEVELS, getRarityColor, type Rarity } from '@shared/game/gameData';
import { ALBUM_TIER_META, type AlbumItemKey } from '@shared/game/album';
import { competitionCoinReward, competitionStagePoints, type RankedDifficultyId } from '@shared/game/competitionRanking';
import { CoinAmount, ItemArt } from '../../album/AlbumPieces';
import DifficultyEmblem from '../DifficultyEmblem';
import { Button } from '../../../design-system';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

interface DifficultyPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  /** Present when the account can see the rewards of each level. */
  onShowRewards?: (id: string) => void;
}

export default function DifficultyPicker({ selectedId, onSelect, onShowRewards }: DifficultyPickerProps) {
  const levels = DIFFICULTY_LEVELS;
  const selectedIndex = Math.max(0, levels.findIndex(level => level.id === selectedId));
  const selected = levels[selectedIndex];
  const color = getRarityColor(selected.id as Rarity);

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Níveis de dificuldade" className="grid grid-cols-5 gap-1.5 px-4">
        {levels.map(level => {
          const levelColor = getRarityColor(level.id as Rarity);
          const active = level.id === selectedId;
          return (
            <button
              key={level.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(level.id)}
              className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition-[transform,border-color,background]', active ? '-translate-y-0.5' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}
              style={active ? { borderColor: levelColor, background: `${levelColor}1A`, boxShadow: `0 0 14px ${levelColor}44` } : undefined}
            >
              <DifficultyEmblem difficulty={level.id} size={46} className={cn(!active && 'opacity-70')} />
              <span className="w-full truncate text-center text-[10px] font-bold uppercase leading-none tracking-wide" style={{ ...GAME, color: active ? levelColor : 'var(--ui-text-muted)' }}>{level.name}</span>
            </button>
          );
        })}
      </div>

      <DifficultyStage selectedId={selected.id} onShowRewards={onShowRewards} />
    </div>
  );
}

/** The chosen level on a stage: emblem, bot strength and (with an account) its rewards. `flat` is the desktop side panel. */
export function DifficultyStage({ selectedId, onShowRewards, flat = false }: { selectedId: string; onShowRewards?: (id: string) => void; flat?: boolean }) {
  const levels = DIFFICULTY_LEVELS;
  const selectedIndex = Math.max(0, levels.findIndex(level => level.id === selectedId));
  const selected = levels[selectedIndex];
  const color = getRarityColor(selected.id as Rarity);
  return (
    <section aria-label={`Dificuldade ${selected.name}`} className={cn('flex flex-col items-center gap-3 rounded-2xl border px-4 pb-4 pt-5 text-center', flat ? 'ui-panel' : 'mx-4')} style={flat ? { borderColor: `${color}55` } : { borderColor: `${color}55`, background: `radial-gradient(90% 70% at 50% 0%, ${color}26 0%, transparent 70%), var(--ui-surface-1)` }}>
      <DifficultyEmblem difficulty={selected.id} size={116} />
      <h2 className="font-display text-[34px] uppercase leading-none tracking-caps" style={{ color }}>{selected.name}</h2>
      <div className="w-full" style={GAME}>
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-black tracking-[0.12em] text-[var(--ui-text-faint)]">
          <span>FORÇA DOS BOTS</span>
          <span style={{ color }}>{selectedIndex + 1} DE {levels.length}</span>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {levels.map((level, index) => (
            <span key={level.id} className="h-2 flex-1 rounded-full" style={{ background: index <= selectedIndex ? color : 'var(--ui-surface-3)' }} />
          ))}
        </div>
      </div>
      {onShowRewards ? (
        <div className="w-full border-t border-[var(--ui-line-subtle)] pt-3" style={GAME}>
          <div className="mb-2 text-left text-[11px] font-black tracking-[0.12em] text-[var(--ui-text-faint)]">RECOMPENSAS</div>
          <div className="grid grid-cols-2 gap-2 text-left">
            {([
              [`envelope:${selected.id}`, '1 envelope ' + ALBUM_TIER_META[selected.id as RankedDifficultyId].label, 'Ao encerrar a campanha'],
              [`pack:${selected.id}`, 'Pacote ' + ALBUM_TIER_META[selected.id as RankedDifficultyId].label, 'Ao ser campeão'],
            ] as const).map(([key, title, when]) => (
              <div key={key} className="flex items-center gap-2 rounded-xl bg-[var(--ui-surface-inset)] p-2">
                <div className="flex h-11 w-8 shrink-0 items-center justify-center"><ItemArt itemKey={key as AlbumItemKey} height={44} /></div>
                <div className="min-w-0">
                  <div className="text-xs font-black leading-tight text-[var(--ui-text)]">{title}</div>
                  <div className="mt-0.5 text-[11px] leading-tight text-[var(--ui-text-muted)]">{when}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-[var(--ui-surface-inset)] px-3 py-2 text-xs">
            <span className="font-bold text-[var(--ui-text-soft)]">Campeão</span>
            <span className="flex items-center gap-3">
              <b className="tabular-nums" style={{ color }}>{competitionStagePoints('champion', selected.id as RankedDifficultyId)} pts</b>
              <CoinAmount value={competitionCoinReward('champion', selected.id as RankedDifficultyId)} size={14} className="text-xs" />
            </span>
          </div>
          <Button intent="secondary" size="small" block className="mt-2" onClick={() => onShowRewards(selected.id)}>
            <Info size={15} aria-hidden="true" />
            Ver todas as fases
          </Button>
        </div>
      ) : null}
    </section>
  );
}
