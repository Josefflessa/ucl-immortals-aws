import { useState } from 'react';
import { Search } from 'lucide-react';
import { VARIANT_CATALOG, variantDescription } from '@shared/game/shop';
import { ALL_TRAIT_IDS, NUMERIC_RULES, drawSubset } from '@shared/game/ruleset';
import { Input } from '../../../design-system';
import TraitIcon from '../../game/TraitIcon';
import { DrawControl, selectedFirst, MiniButton, RulePanel, StepperField, ToggleCard, foldText } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

export default function TraitsPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection, startDraw, traitDrawItems } = ctx;
  const [traitQuery, setTraitQuery] = useState('');
  const q = foldText(traitQuery.trim());
  const items = selectedFirst(VARIANT_CATALOG.filter(item => ALL_TRAIT_IDS.includes(item.key) && (!q || foldText(`${item.label} ${variantDescription(item.key)}`).includes(q))), item => rules.traits.allowed.includes(item.key));
  return (
    <RulePanel title="Características" description="Quais características especiais podem aparecer no draft, no recrutamento e nos bots, e ser compradas na loja." art={<SectionArt id="traits" size={30} />} changed={changed.traits} onReset={reset.traits} issues={issuesBySection.get('traits') ?? []}>
      {rules.build.method !== 'album' && rules.traits.allowed.length > 0 ? <StepperField label={rules.build.method === 'random' ? 'Característica nas cartas sorteadas' : rules.build.method === 'auction' ? 'Característica nas cartas do leilão' : NUMERIC_RULES.variantChancePct.label} hint={rules.build.method === 'random' ? 'Chance de cada carta sorteada vir com uma característica.' : rules.build.method === 'auction' ? 'Chance de cada carta leiloada vir com uma característica.' : 'Chance de uma carta do draft vir com uma característica.'} value={rules.build.variantChancePct} {...bounds('variantChancePct')} suffix="%" onChange={variantChancePct => set({ build: { ...rules.build, variantChancePct } })} /> : null}
      <div className="py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[15px] font-bold text-[var(--ui-text)]">Liberadas</div>
            <div className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{rules.traits.allowed.length} de {ALL_TRAIT_IDS.length}. Toque para liberar ou bloquear.</div>
          </div>
          <div className="flex gap-1.5">
            <MiniButton onClick={() => set({ traits: { allowed: [...ALL_TRAIT_IDS] } })}>Todas</MiniButton>
            <MiniButton onClick={() => set({ traits: { allowed: [] } })}>Nenhuma</MiniButton>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
          <DrawControl label="características" max={ALL_TRAIT_IDS.length} initial={5} onDraw={count => startDraw('características', traitDrawItems(), drawSubset(ALL_TRAIT_IDS, count), allowed => set({ traits: { allowed } }))} />
        </div>
        <label className="relative mt-3 block">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
          <Input value={traitQuery} onChange={event => setTraitQuery(event.target.value)} placeholder="Buscar característica" aria-label="Buscar característica" className="w-full pl-9" />
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Características liberadas">
          {items.map(item => {
            const on = rules.traits.allowed.includes(item.key);
            return (
              <ToggleCard key={item.key} on={on} title={item.label} detail={variantDescription(item.key)} art={<TraitIcon trait={item.key} fallback={item.icon} size={40} />}
                onToggle={() => set({ traits: { allowed: ALL_TRAIT_IDS.filter(id => (id === item.key ? !on : rules.traits.allowed.includes(id))) } })} />
            );
          })}
        </div>
        {items.length === 0 ? <p className="mt-3 text-[13px] text-[var(--ui-text-muted)]">Nenhuma característica com esse nome.</p> : null}
        {rules.traits.allowed.length === 0 ? <p className="mt-3 text-[12.5px] text-[var(--ui-text-muted)]">Sem nenhuma liberada, as cartas chegam sem característica e o Turbinar fica sem opções.</p> : null}
      </div>
    </RulePanel>
  );
}
