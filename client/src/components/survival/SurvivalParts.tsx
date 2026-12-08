// Peças da tela do modo Sobrevivência: arte, cartões do mapa, relíquias, afixos e os painéis dos passos sem partida.
import { Flame } from 'lucide-react';
import { ACT_NAMES, survivalAct, type SurvivalRun } from '@shared/game/survival';
import { NODE_LABEL, RELIC_RARITY_LABEL, REST_TRAIN_BOOST, affixById, relicPrice, type NodeKind, type Relic, type RelicRarity, type SurvivalEvent } from '@shared/game/survivalRoguelike';
import { Badge, Button, Panel, PanelBody, PanelHeader, PanelTitle } from '../../design-system';
import CoinIcon from '../game/CoinIcon';

const RARITY_COLOR: Record<RelicRarity, string> = { common: '#c4c9d1', rare: '#5fa0e0', epic: '#a974e8', legendary: '#e6bd5a' };

export function SurvivalArt({ name, size, className }: { name: string; size: number; className?: string }) {
  return <img src={`/survival/${name}.webp`} alt="" aria-hidden="true" draggable={false} width={size} height={size} style={{ width: size, height: size }} className={`object-contain ${className ?? ''}`} />;
}

export const RelicIcon = ({ relic, size = 44 }: { relic: Relic; size?: number }) => <SurvivalArt name={`relic-${relic.id}`} size={size} />;

/** Faixa do ato: onda dentro do ato, com o Chefe no fim. */
export function ActTrack({ run }: { run: SurvivalRun }) {
  const act = survivalAct(run.wave, run.bossEvery);
  const first = (act.n - 1) * run.bossEvery + 1;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Ato {act.n <= ACT_NAMES.length ? act.n : `${act.n}+`}</span>
        <span className="font-display text-lg uppercase leading-none text-[var(--ui-text)]">{act.name}</span>
      </div>
      <ol className="flex gap-1.5" aria-label={`Ondas do ato ${act.n}`}>
        {Array.from({ length: run.bossEvery }, (_, i) => {
          const w = first + i;
          const boss = i === run.bossEvery - 1;
          const state = w < run.wave ? 'border-[var(--ui-success-line)] bg-[var(--ui-success-soft)] text-[var(--ui-success)]' : w === run.wave ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : boss ? 'border-rose-500/40 bg-rose-500/10 text-rose-300' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)]';
          return <li key={w} aria-current={w === run.wave ? 'step' : undefined} className={`flex h-9 min-w-0 flex-1 items-center justify-center gap-0.5 rounded-lg border text-sm font-black tabular-nums ${state}`}>{boss ? <Flame size={12} aria-label="Chefe" /> : null}{w}</li>;
        })}
      </ol>
    </div>
  );
}

export function NodeCard({ kind, bossId, onChoose }: { kind: NodeKind; bossId?: string; onChoose: () => void }) {
  const label = NODE_LABEL[kind];
  const danger = kind === 'elite' || kind === 'boss';
  return (
    <button type="button" onClick={onChoose} className={`flex flex-1 flex-col items-center gap-2 rounded-2xl border p-4 text-center transition hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-brand)] ${danger ? 'border-rose-500/45 bg-rose-500/5 hover:border-rose-400' : 'border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)] hover:border-[var(--ui-brand)]'}`}>
      <SurvivalArt name={kind === 'boss' && bossId ? `boss-${bossId}` : `no-${kind}`} size={kind === 'boss' ? 96 : 72} />
      <span className="font-display text-xl uppercase leading-none text-[var(--ui-text)]">{label.title}</span>
      <span className="text-xs text-[var(--ui-text-muted)]">{label.hint}</span>
    </button>
  );
}

export function AffixList({ ids }: { ids: readonly string[] }) {
  if (!ids.length) return <p className="text-xs text-[var(--ui-text-muted)]">Sem afixos: um rival comum.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {ids.map(id => <li key={id}><Badge tone="danger" title={affixById(id)?.text}>{affixById(id)?.name} · {affixById(id)?.text}</Badge></li>)}
    </ul>
  );
}

export function RelicList({ relics }: { relics: readonly Relic[] }) {
  if (!relics.length) return <p className="text-xs text-[var(--ui-text-muted)]">Nenhuma ainda. Elites, Chefes, Eventos e o Mercado dão relíquias.</p>;
  return (
    <ul className="grid grid-cols-1 gap-2">
      {relics.map(r => (
        <li key={r.id} className="flex items-center gap-2.5 rounded-xl bg-[var(--ui-surface-2)] p-2" style={{ boxShadow: `inset 3px 0 0 ${RARITY_COLOR[r.rarity]}` }}>
          <RelicIcon relic={r} size={40} />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[var(--ui-text)]">{r.name}</div>
            <div className="text-[11px] text-[var(--ui-text-muted)]">{r.text}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Cartão de relíquia: usado na escolha de Elite e Chefe e na vitrine do Mercado (com `price`). */
export function RelicOffer({ relic, price, canBuy = true, onTake }: { relic: Relic; price?: number; canBuy?: boolean; onTake: () => void }) {
  return (
    <button type="button" disabled={!canBuy} onClick={onTake} className="flex flex-col items-center gap-2 rounded-2xl border bg-[var(--ui-surface-2)] p-4 text-center transition enabled:hover:-translate-y-1 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-brand)]" style={{ borderColor: RARITY_COLOR[relic.rarity] }}>
      <RelicIcon relic={relic} size={72} />
      <span className="text-[10px] font-black uppercase tracking-wide-caps" style={{ color: RARITY_COLOR[relic.rarity] }}>{RELIC_RARITY_LABEL[relic.rarity]}</span>
      <span className="font-display text-xl uppercase leading-tight text-[var(--ui-text)]">{relic.name}</span>
      <span className="text-xs text-[var(--ui-text-muted)]">{relic.text}</span>
      <span className="mt-auto inline-flex items-center gap-1 rounded-lg bg-[var(--ui-brand)] px-3 py-1.5 text-xs font-black uppercase tracking-wide text-black">{price === undefined ? 'Levar' : <><CoinIcon />{price}</>}</span>
    </button>
  );
}

function QuietShell({ title, children }: { title: string; children: React.ReactNode }) {
  return <Panel><PanelHeader><PanelTitle>{title}</PanelTitle></PanelHeader><PanelBody className="space-y-4">{children}</PanelBody></Panel>;
}

export function RestPanel({ canHeal, onHeal, onTrain }: { canHeal: boolean; onHeal: () => void; onTrain: () => void }) {
  return (
    <QuietShell title="Descanso">
      <div className="flex flex-col items-center gap-2"><SurvivalArt name="no-rest" size={88} /><p className="text-sm text-[var(--ui-text-muted)]">O elenco para ao redor da fogueira. Escolha como usar a pausa.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="button" intent="secondary" size="large" disabled={!canHeal} onClick={onHeal}>Recuperar 1 vida{canHeal ? '' : ' (vidas cheias)'}</Button>
        <Button type="button" intent="secondary" size="large" onClick={onTrain}>Treino leve: +{REST_TRAIN_BOOST.pace} em tudo</Button>
      </div>
    </QuietShell>
  );
}

export function MarketPanel({ stock, points, onBuy, onLeave }: { stock: Relic[]; points: number; onBuy: (relic: Relic) => void; onLeave: () => void }) {
  return (
    <QuietShell title="Mercado de relíquias">
      {stock.length ? (
        <div className="grid gap-3 sm:grid-cols-3">{stock.map(r => <RelicOffer key={r.id} relic={r} price={relicPrice(r)} canBuy={points >= relicPrice(r)} onTake={() => onBuy(r)} />)}</div>
      ) : <p className="text-sm text-[var(--ui-text-muted)]">O estoque acabou: você já tem todas as relíquias que o mercado vende.</p>}
      <div className="flex justify-end"><Button type="button" intent="primary" onClick={onLeave}>Seguir viagem</Button></div>
    </QuietShell>
  );
}

export function EventPanel({ event, canAfford, onPick }: { event: SurvivalEvent; canAfford: (index: number) => boolean; onPick: (index: number) => void }) {
  return (
    <QuietShell title={event.title}>
      <div className="flex flex-col items-center gap-2"><SurvivalArt name="no-event" size={88} /><p className="max-w-lg text-center text-sm text-[var(--ui-text-muted)]">{event.text}</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {event.options.map((o, i) => (
          <Button key={o.label} type="button" intent="secondary" size="large" disabled={!canAfford(i)} onClick={() => onPick(i)} className="h-auto flex-col gap-1 py-3">
            <span>{o.label}</span><span className="text-xs font-normal normal-case text-[var(--ui-text-muted)]">{o.hint}</span>
          </Button>
        ))}
      </div>
    </QuietShell>
  );
}
