import { BOT_DIFFICULTIES, NUMERIC_RULES, botTraitsAllowed, type BotDifficulty, type BotGrowth } from '@shared/game/ruleset';
import { cn } from '../../../lib/utils';
import DifficultyEmblem from '../../game/DifficultyEmblem';
import { OptionChips, RulePanel, StepperField, SwitchRow } from '../RuleControls';
import BotCurveEditor from '../BotCurveEditor';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

const GROWTH_OPTIONS: { value: BotGrowth; label: string; detail: string }[] = [
  { value: 'flat', label: 'Constante', detail: 'Sempre na força do início' },
  { value: 'late', label: 'Tardia', detail: 'Só aperta no mata-mata' },
  { value: 'standard', label: 'Padrão', detail: 'A curva do jogo' },
  { value: 'early', label: 'Rápida', detail: 'Forte desde as primeiras rodadas' },
];
const DIFFICULTY_LABELS: Record<BotDifficulty, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendário', immortal: 'Imortal' };

export default function BotsPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection } = ctx;
  return (
    <RulePanel title="Bots" description="Os adversários da competição." art={<SectionArt id="bots" size={32} />} changed={changed.bots} onReset={reset.bots} issues={issuesBySection.get('bots') ?? []}>
      <div className="py-3.5">
        <div className="text-[15px] font-bold text-[var(--ui-text)]">Dificuldade</div>
        <div className="mt-2.5 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Dificuldade dos bots">
          {BOT_DIFFICULTIES.map(id => {
            const on = rules.bots.difficulty === id;
            return (
              <button key={id} type="button" role="radio" aria-checked={on} onClick={() => set({ bots: { ...rules.bots, difficulty: id } })}
                className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 transition-colors', on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]')}>
                <DifficultyEmblem difficulty={id} size={44} />
                <span className={cn('text-[11.5px] font-bold leading-tight', on ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-soft)]')}>{DIFFICULTY_LABELS[id]}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[12.5px] text-[var(--ui-text-muted)]">Define o nível do elenco base dos bots e a curva padrão abaixo.</p>
      </div>
      <OptionChips label="Evolução ao longo da competição" hint="Como a força dos bots evolui da 1ª rodada até a final." options={GROWTH_OPTIONS} value={rules.bots.growth} columns={2} onChange={growth => set({ bots: { ...rules.bots, growth } })} />
      <BotCurveEditor bots={rules.bots} difficultyLabel={DIFFICULTY_LABELS[rules.bots.difficulty]} onChange={bots => set({ bots })} />
      {botTraitsAllowed(rules.traits.allowed).length > 0 ? <StepperField label={NUMERIC_RULES.botTraitChancePct.label} hint="Chance de cada titular dos bots ter uma característica especial. Só saem as que um bot aproveita, de acordo com a posição. Deixa os bots bem mais fortes, então some com a dificuldade." value={rules.bots.traitChancePct} {...bounds('botTraitChancePct')} suffix="%" onChange={traitChancePct => set({ bots: { ...rules.bots, traitChancePct } })} /> : null}
      <StepperField label={NUMERIC_RULES.botUniques.label} hint="Quantas cartas Únicas (overall 99) entram no time titular de cada bot, respeitando as posições da formação." value={rules.bots.uniques ?? 0} {...bounds('botUniques')} onChange={uniques => set({ bots: { ...rules.bots, uniques: uniques === 0 ? undefined : uniques } })} />
      <SwitchRow label="Bots usam o mesmo pool" hint="Desligado, os bots recrutam do catálogo inteiro, mesmo de cartas que você não pode ter." checked={rules.bots.fromPool} onChange={fromPool => set({ bots: { ...rules.bots, fromPool } })} />
    </RulePanel>
  );
}
