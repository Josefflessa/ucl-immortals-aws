// UCL Immortals — Ascensão dos Deuses (2º ato do Panteão, docs/design/features/ascensao-dos-deuses.md): trancada até a conta ter
// Oferenda, Bênção e Ápice dos 13 deuses; aberta, cada deus tem três níveis (estilo de nome, moldura com foto de perfil, capa) pagos em Ambrosia.
// A grade mostra o estado de cada deus e um toque abre o detalhe numa janela, como nas provas.
import { useState } from 'react';
import { ArrowUp, Check, Lock } from 'lucide-react';
import { ASCENSAO_GODS, ASCENSAO_PRICES, ascensaoKey } from '@shared/game/ascensaoCatalog';
import { PANTEAO_MAIN_EVENT } from '@shared/game/mainEvents';
import { ascensaoGoal, PANTEAO_GOD_BY_ID, PANTEAO_GODS, PANTEAO_TIERS } from '@shared/game/panteao';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { Badge, Button, GameModal, Panel } from '../../design-system';
import FramedAvatar from '../account/AvatarFrame';
import StyledName from '../account/StyledName';

export interface AscensaoData {
  /** Hora em que a Ascensão abriu para a conta. */
  openedAt: number;
  /** Quanto cada deus já cumpriu desde a abertura. */
  progress: Record<string, number>;
  /** Níveis já conquistados por deus (0 a 3). */
  consecrated: Record<string, number>;
}

export interface AscensaoControls {
  onConsecrate: (godId: string) => void;
  /** Deus subindo de nível (bloqueia os botões). */
  busyGod: string | null;
  balance: number;
  /** O evento ainda está aberto. */
  open: boolean;
  error: string;
}

const PRIZE_LABEL = ['Estilo de nome', 'Moldura e foto de perfil', 'Capa de perfil e tela de gol'] as const;
const STEP_LABEL = ['Nome', 'Moldura', 'Capa'] as const;
const ROMAN = ['I', 'II', 'III'] as const;
/** Peça avulsa do conjunto completo: a tela de gol, que o nível III entrega junto da capa. */
const GOAL_SCREEN = 4;
const COMPLETE_SET = [{ level: 1, label: 'Nome' }, { level: 2, label: 'Moldura' }, { level: 3, label: 'Capa' }, { level: GOAL_SCREEN, label: 'Tela de gol' }] as const;
const TOTAL_TIERS = PANTEAO_GODS.length * PANTEAO_TIERS.length;
const AMBROSIA_ICON = PANTEAO_MAIN_EVENT.currency.icon;
const fmt = (value: number) => value.toLocaleString('pt-BR');

/** A peça do nível: o nome com a textura (num nome de exemplo), a moldura sobre a foto de perfil do deus ou a capa. */
function PrizePreview({ godId, level, size }: { godId: string; level: number; size: 'lg' | 'md' }) {
  const key = ascensaoKey(godId);
  const big = size === 'lg';
  if (level === 1) return <StyledName name="Seu nome" styleKey={key} size="sm" className={`whitespace-nowrap leading-none ${big ? 'text-3xl' : 'text-xl'}`} />;
  const goal = <img src={`/goal-skins/${key}-portrait.webp`} alt="" aria-hidden="true" loading="lazy" draggable={false} className={`aspect-[2/3] rounded-(--ui-radius-sm) object-cover object-top shadow-md ${big ? 'h-28' : 'h-24'}`} />;
  if (level === GOAL_SCREEN) return goal;
  if (level === 2) {
    return (
      <FramedAvatar frameKey={key} balanced className="shrink-0">
        <span className={`block rounded-full ${big ? 'size-[4.5rem]' : 'size-12'}`} style={getFrameAvatarBackgroundStyle(key)} />
      </FramedAvatar>
    );
  }
  const cover = <img src={`/profile-covers/${key}.webp`} alt="" aria-hidden="true" loading="lazy" draggable={false} className={`aspect-[10/7] rounded-(--ui-radius-sm) object-cover shadow-md ${big ? 'h-28' : 'h-20'}`} />;
  return big ? <div className="flex items-center gap-3">{cover}{goal}</div> : cover;
}

/** O que falta para subir o próximo nível do deus. */
function godState(godId: string, data: AscensaoData, patron: string | null, balance: number) {
  const done = data.consecrated[godId] ?? 0;
  const complete = done >= ASCENSAO_PRICES.length;
  const level = done + 1;
  const goal = complete ? 0 : ascensaoGoal(godId, level, patron);
  const value = data.progress[godId] ?? 0;
  const price = complete ? 0 : ASCENSAO_PRICES[level - 1];
  return { done, complete, level, goal, value, price, reached: !complete && value >= goal, affordable: balance >= price };
}

function GodTile({ godId, data, patron, godOfDay, balance, onSelect }: { godId: string; data: AscensaoData; patron: string | null; godOfDay: string; balance: number; onSelect: () => void }) {
  const god = ASCENSAO_GODS.find(item => item.id === godId)!;
  const { done, complete, reached, affordable, goal, value } = godState(godId, data, patron, balance);
  const ready = reached && affordable;
  return (
    <li className="min-w-0">
      <button type="button" aria-label={`${PANTEAO_GOD_BY_ID.get(godId)!.name}, ${done} de ${ASCENSAO_PRICES.length} níveis conquistados${ready ? ', pode ascender' : ''}`} onClick={onSelect}
        className="relative flex min-h-28 w-full min-w-0 flex-col items-center gap-2 rounded-(--ui-radius-md) border bg-[var(--ui-surface-1)] px-2 py-3 text-center transition-colors hover:bg-[var(--ui-surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ borderColor: complete ? 'var(--ui-success)' : ready ? 'var(--ui-brand-strong)' : 'var(--ui-line-subtle)', boxShadow: ready ? '0 0 0 1px var(--ui-brand-strong)' : undefined }}>
        {patron === godId ? <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--ui-success)] px-1.5 text-[10px] font-bold leading-4 text-[var(--ui-bg)]" title="Seu patrono">★</span> : null}
        {godOfDay === godId ? <span className="absolute right-1.5 top-1.5 rounded-full bg-[var(--ui-brand-strong)] px-1.5 text-[10px] font-bold leading-4 text-[var(--ui-bg)]" title="Em dobro hoje">2×</span> : null}
        <img src={`/events/olimpo-${godId}.webp`} alt="" aria-hidden="true" className="size-11 shrink-0 object-contain" />
        <span className="w-full truncate font-display text-caption uppercase leading-none tracking-caps">{PANTEAO_GOD_BY_ID.get(godId)!.name}</span>
        <span className="flex gap-1" aria-hidden="true">
          {ROMAN.map((numeral, index) => (
            <span key={numeral} className="flex size-5 items-center justify-center rounded-full text-[10px] font-bold"
              style={index < done ? { background: 'var(--ui-success)', color: 'var(--ui-bg)' } : index === done ? { background: `${god.color}33`, boxShadow: `inset 0 0 0 1px ${god.color}`, color: 'var(--ui-text)' } : { background: 'var(--ui-surface-inset)', color: 'var(--ui-text-muted)' }}>
              {index < done ? <Check size={12} /> : numeral}
            </span>
          ))}
        </span>
        {complete ? null : ready ? (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--ui-brand-strong)] px-1.5 text-[10px] font-bold uppercase leading-4 text-[var(--ui-bg)]"><ArrowUp size={10} aria-hidden="true" />Subir</span>
        ) : (
          <span className="h-1 w-full overflow-hidden rounded-full bg-[var(--ui-surface-inset)]" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (value / goal) * 100)}%`, background: god.color }} /></span>
        )}
      </button>
    </li>
  );
}

function GodDetail({ godId, data, patron, godOfDay, controls }: { godId: string; data: AscensaoData; patron: string | null; godOfDay: string; controls: AscensaoControls }) {
  const god = ASCENSAO_GODS.find(item => item.id === godId)!;
  const base = PANTEAO_GOD_BY_ID.get(godId)!;
  const { done, complete, level, goal, value, price, reached, affordable } = godState(godId, data, patron, controls.balance);
  return (
    <Panel className="overflow-hidden p-0" style={{ borderColor: complete ? 'var(--ui-success)' : `${god.color}77` }}>
      {godOfDay === godId || patron === godId ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ui-line-subtle)] px-4 py-3" style={{ background: `linear-gradient(100deg, ${god.color}26, transparent 70%)` }}>
          {godOfDay === godId ? <Badge tone="warning">Em dobro hoje</Badge> : null}
          {patron === godId ? <Badge tone="success">Seu patrono</Badge> : null}
        </div>
      ) : null}
      <ol className="grid grid-cols-3 gap-1.5 px-4 pt-4" aria-label={`Níveis conquistados: ${done} de ${ASCENSAO_PRICES.length}`}>
        {STEP_LABEL.map((label, index) => (
          <li key={label} className="flex min-w-0 items-center justify-center gap-1.5 rounded-full border px-2 py-1 text-caption font-bold uppercase tracking-caps"
            style={index < done ? { borderColor: 'var(--ui-success)', color: 'var(--ui-success)' } : index === done ? { borderColor: god.color, color: 'var(--ui-text)', background: `${god.color}22` } : { borderColor: 'var(--ui-line-subtle)', color: 'var(--ui-text-muted)' }}>
            {index < done ? <Check size={12} aria-hidden="true" className="shrink-0" /> : <span aria-hidden="true">{ROMAN[index]}</span>}
            <span className="truncate">{label}</span>
          </li>
        ))}
      </ol>
      <div className="m-4 flex min-h-40 items-center justify-center rounded-(--ui-radius-sm) bg-[var(--ui-surface-3)] px-3 py-4">
        {complete ? (
          <div className="grid w-full grid-cols-2 items-center justify-items-center gap-x-2 gap-y-4">
            {COMPLETE_SET.map(({ level: part, label }) => (
              <div key={part} className="flex min-w-0 flex-col items-center gap-2">
                <div className="flex h-24 items-center"><PrizePreview godId={godId} level={part} size="md" /></div>
                <span className="text-caption text-[var(--ui-text-muted)]">{label}</span>
              </div>
            ))}
          </div>
        ) : <PrizePreview godId={godId} level={level} size="lg" />}
      </div>
      <div className="space-y-3 px-4 pb-4">
        {complete ? (
          <p className="inline-flex w-full items-center justify-center gap-1.5 text-caption font-bold uppercase tracking-caps text-[var(--ui-success)]"><Check size={14} aria-hidden="true" />Conjunto completo</p>
        ) : (
          <>
            <div>
              <p className="text-caption font-bold uppercase tracking-caps text-[var(--ui-text-soft)]">Nível {ROMAN[level - 1]}: {PRIZE_LABEL[level - 1]}</p>
              <p className="mt-0.5 text-body-sm leading-ui-tight text-[var(--ui-text-muted)]">{fmt(goal)} {god.unit ?? base.unit}</p>
            </div>
            <div>
              <div role="progressbar" aria-label={`${base.name}, nível ${level}`} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)} className="h-2 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.round((value / goal) * 100))}%`, background: reached ? 'var(--ui-success)' : god.color }} />
              </div>
              <p className="mt-1 text-right font-game text-caption font-bold tabular-nums text-[var(--ui-text-muted)]">{fmt(Math.min(value, goal))} / {fmt(goal)}</p>
            </div>
            <Button intent={reached ? 'primary' : 'ghost'} className="w-full" disabled={!reached || !affordable || !controls.open || controls.busyGod !== null} onClick={() => controls.onConsecrate(godId)}>
              <span className="inline-flex items-center justify-center gap-2">Ascender · <img src={AMBROSIA_ICON} alt="" aria-hidden="true" className="size-5 object-contain" />{fmt(price)}</span>
            </Button>
            {reached && !affordable ? <p className="text-center text-caption text-[var(--ui-text-muted)]">Faltam {fmt(price - controls.balance)} de Ambrosia.</p> : null}
          </>
        )}
        {controls.error ? <p role="alert" className="text-center text-caption text-[var(--ui-danger)]">{controls.error}</p> : null}
      </div>
    </Panel>
  );
}

export default function AscensaoPanel({ earned, ascension, patron, godOfDay, controls }: { earned: number; ascension: AscensaoData | null; patron: string | null; godOfDay: string; controls: AscensaoControls }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (!ascension) {
    return (
      <Panel className="p-4 sm:px-5">
        <div className="flex items-center gap-2"><Lock size={16} aria-hidden="true" className="text-[var(--ui-text-muted)]" /><h3 className="font-display text-title-sm uppercase tracking-caps">Ascensão dos Deuses</h3></div>
        <p className="mt-2 text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">
          Abre quando você cumprir a Oferenda, a Bênção e o Ápice dos {PANTEAO_GODS.length} deuses. Todos abrem juntos, com três níveis cada, e cada nível dá uma peça do conjunto do deus (estilo de nome, moldura com foto de perfil e capa) em troca de Ambrosia. A contagem começa quando ela abre.
        </p>
        <div role="progressbar" aria-label="Provas dos deuses cumpridas" aria-valuemin={0} aria-valuemax={TOTAL_TIERS} aria-valuenow={earned} className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]">
          <div className="h-full rounded-full bg-[var(--ui-brand-strong)]" style={{ width: `${Math.round((earned / TOTAL_TIERS) * 100)}%` }} />
        </div>
        <p className="mt-1.5 text-caption tabular-nums text-[var(--ui-text-muted)]">{earned}/{TOTAL_TIERS} provas cumpridas</p>
      </Panel>
    );
  }
  const selected = ASCENSAO_GODS.find(god => god.id === selectedId) ?? null;
  return (
    <div>
      <h3 className="px-1 font-display text-title-sm uppercase tracking-caps">Ascensão dos Deuses</h3>
      <p className="mb-2 mt-1 px-1 text-caption leading-ui-normal text-[var(--ui-text-muted)]">Cada nível pede uma prova nova, contada desde a abertura, e custa {ASCENSAO_PRICES.map(fmt).join(', ')} de Ambrosia. O selo Subir avisa que a prova do nível está cumprida e você tem Ambrosia para pagar. Toque num deus para ver a peça e a meta.</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {ASCENSAO_GODS.map(god => <GodTile key={god.id} godId={god.id} data={ascension} patron={patron} godOfDay={godOfDay} balance={controls.balance} onSelect={() => setSelectedId(god.id)} />)}
      </ul>
      <GameModal open={selected !== null} onOpenChange={open => { if (!open) setSelectedId(null); }} size="md" title={selected ? PANTEAO_GOD_BY_ID.get(selected.id)!.name.toUpperCase() : ''} subtitle={selected?.title} icon={selected ? <img src={`/events/olimpo-${selected.id}.webp`} alt="" aria-hidden="true" className="size-9 object-contain" draggable={false} /> : undefined} closeLabel="Fechar">
        {selected ? <GodDetail key={selected.id} godId={selected.id} data={ascension} patron={patron} godOfDay={godOfDay} controls={controls} /> : null}
      </GameModal>
    </div>
  );
}
