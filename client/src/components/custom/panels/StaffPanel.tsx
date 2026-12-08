import { COACHES, FORMATIONS, TACTICS } from '@shared/game/gameData';
import { ALL_COACH_IDS, ALL_TACTIC_IDS, MIN_TACTICS, MIN_COACHES, MIN_FORMATIONS, NUMERIC_RULES, crestChoicesFor, poolCrestIds, ALL_CREST_IDS, MIN_CRESTS, drawSubset } from '@shared/game/ruleset';
import { ObjIcon } from '../../../design-system';
import { cn } from '../../../lib/utils';
import MiniPitch from '../../game/draft/MiniPitch';
import TacticIcon from '../../game/TacticIcon';
import { DrawControl, FilterPicker, selectedFirst, MiniButton, OptionChips, RuleGroupHeading, RulePanel, StepperField, SwitchRow, ToggleCard } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

export default function StaffPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection, toggleId, startDraw, crestItems } = ctx;
  return (
    <RulePanel title="Comando técnico" description="Formações, táticas e técnicos que o time pode usar, e como o técnico evolui." art={<SectionArt id="staff" size={32} />} changed={changed.staff} onReset={reset.staff} issues={issuesBySection.get('staff') ?? []}>
      <RuleGroupHeading>Formações e táticas</RuleGroupHeading>
      <div className="py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[15px] font-bold text-[var(--ui-text)]">Formações liberadas</div>
            <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.formations.length} de {FORMATIONS.length}, mínimo {MIN_FORMATIONS}</span>
          </div>
          {rules.build.formations.length < FORMATIONS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, formations: FORMATIONS.map(item => item.id) } })}>Todas</MiniButton> : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
          <DrawControl label="formações" min={MIN_FORMATIONS} max={FORMATIONS.length} initial={4} onDraw={count => startDraw('formações', FORMATIONS.map(item => ({ id: item.id, title: item.id, art: <MiniPitch formation={item} players={[]} width={46} />, artScale: 1 })), drawSubset(FORMATIONS.map(item => item.id), count), formations => set({ build: { ...rules.build, formations } }))} />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="Formações liberadas">
          {selectedFirst(FORMATIONS, item => rules.build.formations.includes(item.id)).map(item => {
            const on = rules.build.formations.includes(item.id);
            return (
              <button key={item.id} type="button" aria-pressed={on} onClick={() => toggleId('formations', item.id, MIN_FORMATIONS)}
                className={cn('flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 transition-[opacity,border-color,background]', on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] opacity-55')}>
                <MiniPitch formation={item} players={[]} width={58} />
                <span className="text-[13px] font-bold text-[var(--ui-text)]">{item.id}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[15px] font-bold text-[var(--ui-text)]">Táticas liberadas</div>
            <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.tactics.length} de {TACTICS.length}, mínimo {MIN_TACTICS}</span>
          </div>
          {rules.build.tactics.length < TACTICS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, tactics: [...ALL_TACTIC_IDS] } })}>Todas</MiniButton> : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantas liberar</span>
          <DrawControl label="táticas" min={MIN_TACTICS} max={TACTICS.length} initial={4} onDraw={count => startDraw('táticas', TACTICS.map(item => ({ id: item.id, title: item.name, art: <TacticIcon tactic={item.id} fallback={item.icon} size={38} /> })), drawSubset(ALL_TACTIC_IDS, count), tactics => set({ build: { ...rules.build, tactics } }))} />
        </div>
        <p className="mt-2 text-[12.5px] text-[var(--ui-text-muted)]">Valem para a tática do time e para as trocas do plano da partida.</p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2" role="group" aria-label="Táticas liberadas">
          {selectedFirst(TACTICS, item => rules.build.tactics.includes(item.id)).map(item => (
            <ToggleCard key={item.id} on={rules.build.tactics.includes(item.id)} title={item.name} detail={item.short} compact
              art={<TacticIcon tactic={item.id} fallback={item.icon} size={40} />}
              onToggle={() => toggleId('tactics', item.id, MIN_TACTICS)} />
          ))}
        </div>
      </div>
      <RuleGroupHeading>Técnico e escudo</RuleGroupHeading>
      <div className="py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[15px] font-bold text-[var(--ui-text)]">Técnicos liberados</div>
            <span className="text-[12px] tabular-nums text-[var(--ui-text-muted)]">{rules.build.coaches.length} de {ALL_COACH_IDS.length}, mínimo {MIN_COACHES}</span>
          </div>
          {rules.build.coaches.length < ALL_COACH_IDS.length ? <MiniButton onClick={() => set({ build: { ...rules.build, coaches: [...ALL_COACH_IDS] } })}>Todos</MiniButton> : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantos liberar</span>
          <DrawControl label="técnicos" min={MIN_COACHES} max={ALL_COACH_IDS.length} initial={8} onDraw={count => startDraw('técnicos', COACHES.filter(item => !item.eventOnly).map(item => ({ id: item.id, title: item.name, art: item.photoUrl ? <img src={item.photoUrl} alt="" draggable={false} className="size-10 rounded-full object-cover object-top" /> : <span className="grid size-10 place-items-center rounded-full bg-[var(--ui-surface-3)] font-display text-[18px]">{item.name.charAt(0)}</span> })), drawSubset(ALL_COACH_IDS, count), coaches => set({ build: { ...rules.build, coaches } }))} />
        </div>
        <p className="mt-1 text-[12.5px] text-[var(--ui-text-muted)]">Técnicos de evento seguem liberados para quem os ganhou.</p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2" role="group" aria-label="Técnicos liberados">
          {selectedFirst(COACHES.filter(item => !item.eventOnly), item => rules.build.coaches.includes(item.id)).map(item => (
            <ToggleCard key={item.id} on={rules.build.coaches.includes(item.id)} title={item.name} detail={item.specialAbilityName} compact
              art={item.photoUrl ? <img src={item.photoUrl} alt="" aria-hidden="true" draggable={false} className="size-10 rounded-full object-cover object-top" /> : <span className="grid size-10 place-items-center rounded-full bg-[var(--ui-surface-3)] font-display text-[18px]">{item.name.charAt(0)}</span>}
              onToggle={() => toggleId('coaches', item.id, MIN_COACHES)} />
          ))}
        </div>
      </div>
      <OptionChips label="Escudos do time" hint="O escudo é só visual. Limita quais o time pode escolher na hora de montar o clube (as seleções ficam de fora quando há limite)."
        options={[
          { value: 'all', label: 'Todos', detail: 'Todos os clubes' },
          { value: 'pool', label: 'Seguir o pool', detail: 'Clubes e países dos Jogadores' },
          { value: 'chosen', label: 'Escolher', detail: 'Uma lista sua' },
        ]}
        value={rules.build.crestMode} onChange={crestMode => set({ build: { ...rules.build, crestMode } })} />
      {rules.build.crestMode === 'pool' ? (
        <p className="pb-3 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">
          {crestChoicesFor(rules) ? `${poolCrestIds(rules).length} ${poolCrestIds(rules).length === 1 ? 'escudo combina' : 'escudos combinam'} com os clubes e os países escolhidos na mesa Jogadores.` : 'Sem filtro de clubes ou países na mesa Jogadores (ou sem nenhum escudo que combine), todos os escudos ficam liberados.'}
        </p>
      ) : null}
      {rules.build.crestMode === 'chosen' ? (
        <FilterPicker label="Escudos" emptyHint={`Escolha ao menos ${MIN_CRESTS} escudos.`} countHint={n => `${n} de ${ALL_CREST_IDS.length} escudos liberados.`} clearLabel="Limpar"
          items={crestItems()} selected={rules.build.crests} onClear={() => set({ build: { ...rules.build, crests: [] } })}
          onToggle={id => set({ build: { ...rules.build, crests: ALL_CREST_IDS.filter(item => (item === id ? !rules.build.crests.includes(item) : rules.build.crests.includes(item))) } })}
          drawMin={MIN_CRESTS} onDraw={count => startDraw('escudos', crestItems(), drawSubset(ALL_CREST_IDS, count), crests => set({ build: { ...rules.build, crests } }))} />
      ) : null}
      <RuleGroupHeading>Evolução do técnico</RuleGroupHeading>
      <SwitchRow label="Técnico Prime" hint="Depois de 5 vitórias e com créditos, o técnico evolui para a versão Prime, com valores maiores e a Assinatura dele. Desligado, ninguém evolui o técnico." art={<ObjIcon name="medalha" size={24} />} checked={rules.build.coachPrime} onChange={coachPrime => set({ build: { ...rules.build, coachPrime } })} />
      <SwitchRow label="Filosofia de jogo dos técnicos" hint="A árvore de melhorias de cada técnico, comprada com pontos de filosofia ganhos jogando. Desligada, a aba some e os técnicos ficam só com a habilidade deles." art={<ObjIcon name="trofeu" size={24} />} checked={rules.build.philosophy} onChange={philosophy => set({ build: { ...rules.build, philosophy } })} />
      {rules.build.philosophy ? (
        <>
          <StepperField label={NUMERIC_RULES.philosophyMatchPoints.label} hint="Cada partida jogada, mesmo empate ou derrota. O jogo ajusta o total ao tamanho da competição: formatos curtos rendem mais por partida e os longos menos, como no padrão." value={rules.build.philosophyMatchPoints} {...bounds('philosophyMatchPoints')} onChange={philosophyMatchPoints => set({ build: { ...rules.build, philosophyMatchPoints } })} />
          <StepperField label={NUMERIC_RULES.philosophyWinPoints.label} hint="Quando o time vence, a partida rende este valor no lugar do de cima (não soma)." value={rules.build.philosophyWinPoints} {...bounds('philosophyWinPoints')} onChange={philosophyWinPoints => set({ build: { ...rules.build, philosophyWinPoints } })} />
        </>
      ) : null}
    </RulePanel>
  );
}
