// Ao começar o 2º tempo (solo, Sobrevivência e online): o que cada time mudou no intervalo.
import { ArrowRight, LayoutGrid, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { TACTICS } from '@shared/game/gameData';
import type { PlayerCard, Team } from '@shared/game/gameEngine';
import { hasHalftimeChanges, type HalftimeChanges } from '@shared/game/halftimeAdjust';
import { Button, GameModal, ModalActions } from '../../design-system';
import Crest from './Crest';
import TacticIcon from './TacticIcon';
import { Face } from './HalftimeModal';

export type SecondHalfSide = { team: Team; mine: boolean; changes: HalftimeChanges };

const tacticName = (id: string) => TACTICS.find(tactic => tactic.id === id)?.name ?? id;

function Change({ label, from, to, icon }: { label: string; from: string; to: string; icon?: (value: string) => ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] px-2.5 py-1 text-xs">
      <span className="sr-only">{label}</span>
      <span className="flex min-w-0 items-center gap-1 text-[var(--ui-text-muted)]">{icon?.(from)}<span className="truncate">{from}</span></span>
      <ArrowRight size={12} className="shrink-0 text-[var(--ui-text-faint)]" aria-hidden="true" />
      <span className="flex min-w-0 items-center gap-1 font-bold text-[var(--ui-text)]">{icon?.(to)}<span className="truncate">{to}</span></span>
    </span>
  );
}

function Mover({ player, out }: { player: PlayerCard; out?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <Face player={player} out={out} size={40} />
      <span className="min-w-0 leading-tight">
        <span className={`block text-[10px] font-black uppercase tracking-wide-caps ${out ? 'text-rose-300' : 'text-emerald-300'}`}>{out ? 'Sai' : 'Entra'}</span>
        <span className="block truncate text-sm font-bold text-[var(--ui-text)]">{player.shortName}</span>
      </span>
    </div>
  );
}

export default function SecondHalfChangesModal({ sides, onClose }: { sides: SecondHalfSide[]; onClose: () => void }) {
  return (
    <GameModal
      open
      onOpenChange={open => { if (!open) onClose(); }}
      title="2º tempo"
      subtitle="O que mudou no intervalo"
      footer={<ModalActions><Button type="button" intent="primary" size="large" onClick={onClose} autoFocus><Play size={16} aria-hidden="true" />Continuar</Button></ModalActions>}
    >
      <div className="space-y-3">
        {sides.map(({ team, mine, changes }) => (
          <section key={team.id} className={`rounded-xl border border-[var(--ui-line-subtle)] border-l-4 bg-[var(--ui-surface-2)] p-3 ${mine ? 'border-l-[var(--ui-brand-strong)]' : 'border-l-[var(--ui-line-strong)]'}`}>
            <div className="flex items-center gap-2.5">
              <Crest crestId={team.crestId} name={team.name} size={28} />
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-[var(--ui-text)]">{team.name}</span>
              <span className="shrink-0 rounded-full bg-[var(--ui-panel-inset)] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-muted)]">
                {hasHalftimeChanges(changes) ? (changes.subs.length ? `${changes.subs.length} ${changes.subs.length === 1 ? 'troca' : 'trocas'}` : 'Ajustes') : 'Sem mudanças'}
              </span>
            </div>
            {hasHalftimeChanges(changes) ? (
              <div className="mt-3 space-y-2">
                {changes.formation || changes.playStyle ? (
                  <div className="flex flex-wrap gap-1.5">
                    {changes.formation ? <Change label="Formação" from={changes.formation.from} to={changes.formation.to} icon={() => <LayoutGrid size={14} className="shrink-0" aria-hidden="true" />} /> : null}
                    {changes.playStyle ? <Change label="Tática" from={tacticName(changes.playStyle.from)} to={tacticName(changes.playStyle.to)} icon={name => <TacticIcon tactic={TACTICS.find(t => t.name === name)?.id ?? ''} size={22} />} /> : null}
                  </div>
                ) : null}
                {changes.subs.map(sub => (
                  <div key={sub.in.id} className="flex items-center gap-2 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] p-2">
                    <Mover player={sub.out} out />
                    <ArrowRight size={14} className="shrink-0 text-[var(--ui-text-faint)]" aria-hidden="true" />
                    <Mover player={sub.in} />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </GameModal>
  );
}
