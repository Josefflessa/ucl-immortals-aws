// What a difficulty level pays: the envelope and the pack, and the points and coins for the furthest stage reached.
// Shown from the difficulty step (desktop list and phone stage) to accounts.
import { DIFFICULTY_LEVELS, getRarityColor, type Rarity } from '@shared/game/gameData';
import { ALBUM_TIER_META, type AlbumItemKey } from '@shared/game/album';
import { COMPETITION_FINISH_STAGES, competitionCoinReward, competitionStagePoints, type CompetitionFinishStage, type RankedDifficultyId } from '@shared/game/competitionRanking';
import { CoinAmount, ItemArt } from '../../album/AlbumPieces';
import { GameModal } from '../../../design-system';

const FINISH_STAGE_LABELS: Record<CompetitionFinishStage, string> = {
  champion: 'Campeão',
  runnerUp: 'Vice-campeão',
  semifinalist: 'Semifinal',
  quarterfinalist: 'Quartas de final',
  roundOf16: 'Oitavas de final',
  playoff: 'Playoff',
  leaguePhase: 'Fase de liga',
};

export default function DifficultyRewardsModal({ difficulty, onClose }: { difficulty: RankedDifficultyId | null; onClose: () => void }) {
  const level = DIFFICULTY_LEVELS.find(item => item.id === difficulty);
  return (
      <GameModal
        open={difficulty !== null}
        onOpenChange={open => { if (!open) onClose(); }}
        title={level ? `Recompensas · ${level.name}` : 'Recompensas'}
        subtitle="Envelope, pacote, pontos e moedas por fase"
        closeLabel="Fechar recompensas"
      >
        {difficulty ? (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
                <div className="flex h-16 w-12 shrink-0 items-center justify-center">
                  <ItemArt itemKey={`envelope:${difficulty}` as AlbumItemKey} height={64} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">1 envelope {ALBUM_TIER_META[difficulty].label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">Recebido ao encerrar a campanha.</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
                <div className="flex h-16 w-12 shrink-0 items-center justify-center">
                  <ItemArt itemKey={`pack:${difficulty}` as AlbumItemKey} height={64} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">Pacote {ALBUM_TIER_META[difficulty].label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">Recebido ao ser campeão.</p>
                </div>
              </div>
            </div>

            <section aria-labelledby="difficulty-ranking-rewards" className="space-y-2">
              <div>
                <h3 id="difficulty-ranking-rewards" className="text-xs font-bold uppercase tracking-wide text-[var(--ui-text-soft)]">Pontos por fase</h3>
                <p className="mt-1 text-xs text-[var(--ui-text-muted)]">Conta a fase mais distante alcançada na campanha.</p>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 px-3 text-[10px] font-bold uppercase tracking-wide text-[var(--ui-text-faint)]">
                <span>Fase</span>
                <span>Pontos</span>
                <span>Moedas</span>
              </div>
              <dl className="divide-y divide-[var(--ui-line-subtle)] overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3">
                {COMPETITION_FINISH_STAGES.map(stage => (
                  <div key={stage} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 py-2 text-sm">
                    <dt className="text-[var(--ui-text-muted)]">{FINISH_STAGE_LABELS[stage]}</dt>
                    <dd className="text-right font-semibold tabular-nums" style={{ color: getRarityColor(difficulty as Rarity) }}>{competitionStagePoints(stage, difficulty)} pts</dd>
                    <dd><CoinAmount value={competitionCoinReward(stage, difficulty)} size={14} className="text-xs" /></dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        ) : null}
      </GameModal>
  );
}
