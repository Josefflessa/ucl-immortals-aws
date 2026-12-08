// UCL Immortals — Visão geral do Panteão do Olimpo, compacta: a fileira de selos, a grade dos deuses (um toque abre as três provas do
// escolhido) e os prêmios por marco. Só desenha o que o servidor mandou em `trials` (progresso, níveis concluídos, selos).
import { useEffect, useState } from 'react';
import { Check, Info, Lock } from 'lucide-react';
import {
  PANTEAO_APEX_MILESTONES, PANTEAO_HERMES_APEX_MAX_GOALS_AGAINST, PANTEAO_COMPETITION_AMBROSIA, PANTEAO_DAILY_AMBROSIA, PANTEAO_GODS, PANTEAO_GOALS_PER_AMBROSIA, PANTEAO_PATRON_GOAL_DISCOUNT, panteaoGoal, PANTEAO_PATRON_BONUS, PANTEAO_PROMETHEUS_ID, PANTEAO_PROMETHEUS_OFFERINGS, PANTEAO_SEAL_MILESTONES,
  PANTEAO_TIER_AMBROSIA, PANTEAO_TITLE_AMBROSIA, type PanteaoGod, type PanteaoTier,
} from '@shared/game/panteao';
import { Badge, Button, GameModal, Panel } from '../../design-system';
import AscensaoPanel, { type AscensaoControls, type AscensaoData } from './AscensaoPanel';

export interface PanteaoTrialsData {
  progress: Record<string, { value: number; peak: number }>;
  earned: { godId: string; tier: PanteaoTier }[];
  seals: number;
  apexes: number;
  godOfDay: string;
  /** Hora do servidor. */
  now: number;
  /** Deus patrono (null enquanto a conta não escolheu). */
  patron?: string | null;
  /** Ascensão dos Deuses (null enquanto a trava não fechou). */
  ascension?: AscensaoData | null;
}

export interface PanteaoPatronControls {
  onChoose: (godId: string) => void;
  busy: boolean;
  error: string;
  /** O evento ainda está aberto (depois do fim não se escolhe). */
  open: boolean;
}

const PATRON_PERCENT = Math.round(PANTEAO_PATRON_BONUS * 100);
const DISCOUNT_PERCENT = Math.round(PANTEAO_PATRON_GOAL_DISCOUNT * 100);

const TIER_LABEL: Record<PanteaoTier, string> = { offering: 'Oferenda', blessing: 'Bênção', apex: 'Ápice' };
const TIERS: readonly PanteaoTier[] = ['offering', 'blessing', 'apex'];
/** Selos possíveis: Oferenda e Bênção de cada deus (Prometeu inclusive). */
const TOTAL_SEALS = PANTEAO_GODS.length * 2;
const TOTAL_APEXES = PANTEAO_GODS.filter(god => god.apexBy !== 'none').length;
const fmt = (value: number) => value.toLocaleString('pt-BR');
const milestoneAmbrosia = (milestones: readonly { ambrosia?: number }[]) => milestones.reduce((total, milestone) => total + (milestone.ambrosia ?? 0), 0);

/** De onde vem a Ambrosia, em cinco fontes. Os valores saem das mesmas constantes que o servidor usa para pagar. */
const AMBROSIA_SOURCES: readonly { title: string; amount: string; text: string }[] = [
  { title: 'Cada competição', amount: `+${PANTEAO_COMPETITION_AMBROSIA}`, text: `Toda competição completa no Lendário ou Imortal paga, mais 1 a cada ${PANTEAO_GOALS_PER_AMBROSIA} gols e ${PANTEAO_TITLE_AMBROSIA} pelo título.` },
  { title: 'Presente do dia', amount: `+${PANTEAO_DAILY_AMBROSIA}`, text: 'A primeira competição de cada dia (meia-noite de Brasília) paga um extra. Não precisa resgatar.' },
  { title: 'Provas dos deuses', amount: `+${PANTEAO_TIER_AMBROSIA.offering} a +${PANTEAO_TIER_AMBROSIA.apex}`, text: `Oferenda ${PANTEAO_TIER_AMBROSIA.offering}, Bênção ${PANTEAO_TIER_AMBROSIA.blessing} e Ápice ${PANTEAO_TIER_AMBROSIA.apex}, com +${PATRON_PERCENT}% nas provas do seu patrono.` },
  { title: 'Marcos de selos', amount: `+${fmt(milestoneAmbrosia(PANTEAO_SEAL_MILESTONES))}`, text: 'Pagos em quatro marcos da aba Prêmios, junto dos cosméticos.' },
  { title: 'Marcos de Domínios', amount: `+${fmt(milestoneAmbrosia(PANTEAO_APEX_MILESTONES))}`, text: 'Cada Ápice cumprido é 1 Domínio. Os prêmios saem aos 4, 8 e 12 Domínios.' },
];

/** O evento em três passos, para quem abre a tela pela primeira vez. */
const STEPS: readonly { title: string; text: string }[] = [
  { title: 'Jogue', text: 'Termine competições no Lendário ou no Imortal, solo ou online. Cada uma conta para todos os deuses ao mesmo tempo.' },
  { title: 'Cumpra as provas', text: 'Cada deus tem três provas. Oferenda e Bênção são somas ao longo do evento, e a Bênção pede mais. O Ápice é um feito grande numa só competição e só vale no Imortal.' },
  { title: 'Colha', text: 'Cada Oferenda e Bênção cumprida dá 1 selo e Ambrosia. Cada Ápice cumprido dá 1 Domínio e Ambrosia. Selos e Domínios liberam prêmios na aba Prêmios.' },
];

function HowItWorks() {
  return (
    <Panel className="overflow-hidden p-0">
      <div className="border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5"><h3 className="font-display text-title-sm uppercase tracking-caps">Como funciona</h3></div>
      <ol className="grid divide-y divide-[var(--ui-line-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex min-w-0 gap-3 px-4 py-3 sm:px-5">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-[var(--ui-brand-strong)] font-display text-body-sm tabular-nums text-[var(--ui-brand-strong)]">{index + 1}</span>
            <div className="min-w-0"><p className="font-display text-body-sm uppercase tracking-caps">{step.title}</p><p className="mt-1 text-caption leading-ui-normal text-[var(--ui-text-soft)]">{step.text}</p></div>
          </li>
        ))}
      </ol>
      <ul className="space-y-1.5 border-t border-[var(--ui-line-subtle)] px-4 py-3 text-caption leading-ui-normal text-[var(--ui-text-muted)] sm:px-5">
        <li><b className="text-[var(--ui-text-soft)]">Selo e Domínio:</b> são dois contadores separados. O selo vem da Oferenda e da Bênção (até {TOTAL_SEALS}). O Domínio vem só do Ápice (até {TOTAL_APEXES}) e não vale selo.</li>
        <li><b className="text-[var(--ui-text-soft)]">Ambrosia:</b> a moeda do evento. Você ganha jogando e gasta na Loja e no Banner do evento.</li>
        <li><b className="text-[var(--ui-text-soft)]">O que conta:</b> só competições completas no Lendário ou no Imortal, solo ou online. O Ápice só vale no Imortal.</li>
        <li><b className="text-[var(--ui-text-soft)]">Deus do dia (2×):</b> um deus por dia vale em dobro. Tudo que você cumprir nas competições concluídas naquele dia conta 2 vezes nas provas dele, inclusive o Ápice.</li>
        <li><b className="text-[var(--ui-text-soft)]">Patrono:</b> escolha um deus, uma vez. As metas dele caem {DISCOUNT_PERCENT}%, a Ambrosia das provas dele vem +{PATRON_PERCENT}% e a foto dele vai para o seu perfil.</li>
        <li><b className="text-[var(--ui-text-soft)]">Progresso em Dobro:</b> o amuleto dobra tudo que a competição cumprir nas provas, inclusive o Ápice.</li>
        <li><b className="text-[var(--ui-text-soft)]">Prometeu:</b> abre depois de {PANTEAO_PROMETHEUS_OFFERINGS} Oferendas dos outros deuses. Todos os outros já estão abertos.</li>
      </ul>
    </Panel>
  );
}

function AmbrosiaSources() {
  return (
    <Panel className="overflow-hidden p-0">
      <div className="border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5"><h3 className="font-display text-title-sm uppercase tracking-caps">Como ganhar Ambrosia</h3></div>
      <ul className="grid divide-y divide-[var(--ui-line-subtle)] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-5 xl:divide-x">
        {AMBROSIA_SOURCES.map(source => (
          <li key={source.title} className="min-w-0 space-y-1 px-4 py-3 sm:px-5">
            <p className="text-caption font-bold uppercase tracking-caps text-[var(--ui-text-muted)]">{source.title}</p>
            <p className="font-display text-title leading-none tabular-nums text-[var(--ui-brand-strong)]">{source.amount}</p>
            <p className="text-caption leading-ui-normal text-[var(--ui-text-soft)]">{source.text}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** O que o jogador precisa fazer em cada nível, em palavras. */
function goalText(god: PanteaoGod, tier: PanteaoTier, patronId: string | null): string {
  const goal = tierGoal(god, tier, patronId);
  if (goal === null) return '';
  if (tier === 'apex' && god.id === 'hades') return 'Um título do Imortal sem sofrer nenhum gol';
  if (tier === 'apex' && god.id === PANTEAO_PROMETHEUS_ID) return `Um título do Imortal com todas as vitórias, nenhum gol sofrido e ${fmt(goal)} gols ou mais (sem Dobra)`;
  if (tier === 'apex' && god.id === 'hermes') return `Vencer os ${fmt(goal)} jogos de uma competição do Imortal, sofrendo no máximo ${PANTEAO_HERMES_APEX_MAX_GOALS_AGAINST} gols`;
  if (tier === 'apex' && god.apexBy === 'peak') return `${fmt(goal)} ${god.unit} numa só competição do Imortal`;
  return `${fmt(goal)} ${god.unit}`;
}

/** A meta que a conta vê: com o deus como patrono a Oferenda e a Bênção caem 30%. */
const tierGoal = (god: PanteaoGod, tier: PanteaoTier, patronId: string | null = null) => (tier === 'apex' ? god.goals.apex : panteaoGoal(god, tier, patronId));
const hasTier = (god: PanteaoGod, tier: PanteaoTier) => tierGoal(god, tier) !== null && !(tier === 'apex' && god.apexBy === 'none');
const tierValue = (god: PanteaoGod, tier: PanteaoTier, progress: { value: number; peak: number }) => (tier === 'apex' && god.apexBy !== 'value' ? progress.peak : progress.value);

function GodTile({ god, data, selected, onSelect, locked }: { god: PanteaoGod; data: PanteaoTrialsData; selected: boolean; onSelect: () => void; locked: boolean }) {
  const progress = data.progress[god.id] ?? { value: 0, peak: 0 };
  const done = (tier: PanteaoTier) => data.earned.some(item => item.godId === god.id && item.tier === tier);
  const tiers = TIERS.filter(tier => hasTier(god, tier));
  return (
    <button type="button" aria-pressed={selected} aria-label={`${god.name}, ${god.domain}`} onClick={onSelect}
      className="group relative flex min-h-24 min-w-0 flex-col items-center gap-2 rounded-(--ui-radius-md) border bg-[var(--ui-surface-1)] px-2 py-3 text-center transition-colors hover:bg-[var(--ui-surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand-strong)]"
      style={{ borderColor: selected ? god.color : 'var(--ui-line-subtle)', boxShadow: selected ? `0 0 0 1px ${god.color}` : undefined }}>
      {data.patron === god.id ? <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--ui-success)] px-1.5 text-[10px] font-bold leading-4 text-[var(--ui-bg)]" title="Seu patrono">★</span> : null}
      {data.godOfDay === god.id && !locked ? <span className="absolute right-1.5 top-1.5 rounded-full bg-[var(--ui-brand-strong)] px-1.5 text-[10px] font-bold leading-4 text-[var(--ui-bg)]" title="Em dobro hoje">2×</span> : null}
      <img src={`/events/olimpo-${god.id}.webp`} alt="" aria-hidden="true" className={`size-11 shrink-0 object-contain ${locked ? 'opacity-40 grayscale' : ''}`} />
      <span className="w-full truncate font-display text-caption uppercase leading-none tracking-caps">{god.name}</span>
      <span className="flex w-full gap-1" aria-hidden="true">
        {tiers.map(tier => {
          const goal = tierGoal(god, tier, data.patron ?? null) as number;
          const percent = locked ? 0 : Math.min(100, (tierValue(god, tier, progress) / goal) * 100);
          return <span key={tier} className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]"><span className="block h-full rounded-full" style={{ width: `${done(tier) ? 100 : percent}%`, background: done(tier) ? 'var(--ui-success)' : god.color }} /></span>;
        })}
      </span>
    </button>
  );
}

function GodDetail({ god, data, locked, offerings, patron }: { god: PanteaoGod; data: PanteaoTrialsData; locked: boolean; offerings: number; patron: PanteaoPatronControls }) {
  const [confirming, setConfirming] = useState(false);
  const canChoose = !locked && god.id !== PANTEAO_PROMETHEUS_ID && !data.patron && patron.open;
  const progress = data.progress[god.id] ?? { value: 0, peak: 0 };
  const done = (tier: PanteaoTier) => data.earned.some(item => item.godId === god.id && item.tier === tier);
  const tiers = TIERS.filter(tier => hasTier(god, tier));
  return (
    <Panel aria-live="polite" className="overflow-hidden p-0" style={{ borderColor: `${god.color}77` }}>
      {(data.godOfDay === god.id && !locked) || data.patron === god.id || locked ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5" style={{ background: `linear-gradient(100deg, ${god.color}26, transparent 70%)` }}>
          {data.godOfDay === god.id && !locked ? <Badge tone="warning">Em dobro hoje</Badge> : null}
          {data.patron === god.id ? <Badge tone="success">Seu patrono</Badge> : null}
          {locked ? <span className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-caps text-[var(--ui-text-muted)]"><Lock size={14} aria-hidden="true" />Bloqueado</span> : null}
        </div>
      ) : null}
      {locked ? (
        <p className="px-4 py-4 text-body-sm leading-ui-normal text-[var(--ui-text-muted)] sm:px-5">
          Abre depois de {PANTEAO_PROMETHEUS_OFFERINGS} Oferendas dos outros deuses. Você tem {offerings}. O progresso já conta desde o início do evento.
        </p>
      ) : (
        <ul className="grid gap-4 px-4 py-4 sm:grid-cols-3 sm:px-5">
          {tiers.map(tier => {
            const goal = tierGoal(god, tier, data.patron ?? null) as number;
            const isDone = done(tier);
            const shown = Math.min(tierValue(god, tier, progress), goal);
            return (
              <li key={tier} className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-caption">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-bold uppercase tracking-caps text-[var(--ui-text-soft)]">
                    {isDone ? <Check size={13} aria-hidden="true" className="shrink-0 text-[var(--ui-success)]" /> : null}{TIER_LABEL[tier]}
                  </span>
                  <span className="shrink-0 font-game font-bold tabular-nums text-[var(--ui-text-muted)]">{isDone ? `+${PANTEAO_TIER_AMBROSIA[tier]}` : `${fmt(shown)}/${fmt(goal)}`}</span>
                </div>
                <div role="progressbar" aria-label={`${god.name}, ${TIER_LABEL[tier]}`} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={shown} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]">
                  <div className="h-full rounded-full" style={{ width: `${Math.round((shown / goal) * 100)}%`, background: isDone ? 'var(--ui-success)' : god.color }} />
                </div>
                <p className="mt-1.5 text-caption leading-ui-tight text-[var(--ui-text-muted)]">{goalText(god, tier, data.patron ?? null)}</p>
              </li>
            );
          })}
        </ul>
      )}
      {data.patron === god.id ? <p className="border-t border-[var(--ui-line-subtle)] px-4 py-3 text-caption leading-ui-normal text-[var(--ui-text-muted)] sm:px-5">Patrono: a Oferenda e a Bênção de {god.name} pedem {DISCOUNT_PERCENT}% menos e as provas dele pagam +{PATRON_PERCENT}% de Ambrosia. A foto de {god.name} está liberada: Personalizar perfil, Foto, aba Evento.</p> : null}
      {canChoose ? (
        <div className="border-t border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5">
          {confirming ? (
            <div className="space-y-2">
              <p className="text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">Escolher {god.name} como patrono? A escolha é definitiva: a Oferenda e a Bênção de {god.name} passam a pedir {DISCOUNT_PERCENT}% menos, as provas de {god.name} pagam +{PATRON_PERCENT}% de Ambrosia e você ganha a foto de {god.name} para o perfil.</p>
              <img src={`/avatars/olimpo/${god.id}.webp`} alt={`Foto de perfil de ${god.name}`} className="size-20 rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] object-contain" draggable={false} />
              <div className="flex flex-wrap gap-2">
                <Button intent="primary" disabled={patron.busy} onClick={() => patron.onChoose(god.id)}>Confirmar patrono</Button>
                <Button intent="ghost" disabled={patron.busy} onClick={() => setConfirming(false)}>Cancelar</Button>
              </div>
              {patron.error ? <p role="alert" className="text-caption text-[var(--ui-danger)]">{patron.error}</p> : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <img src={`/avatars/olimpo/${god.id}.webp`} alt={`Foto de perfil de ${god.name}`} className="size-14 shrink-0 rounded-full border bg-[var(--ui-surface-inset)] object-contain" style={{ borderColor: god.color }} draggable={false} />
                <div className="min-w-0">
                  <p className="text-caption font-bold uppercase tracking-caps text-[var(--ui-text-muted)]">Se {god.name} for o seu patrono</p>
                  <p className="mt-0.5 text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">{DISCOUNT_PERCENT}% menos nas metas da Oferenda e da Bênção, +{PATRON_PERCENT}% de Ambrosia nas provas de {god.name} e a foto de {god.name} no perfil. A escolha é única.</p>
                </div>
              </div>
              <Button intent="ghost" onClick={() => setConfirming(true)}>Escolher {god.name} como patrono</Button>
            </div>
          )}
        </div>
      ) : null}
    </Panel>
  );
}

export default function PanteaoOverview({ data, patron, ascension }: { data: PanteaoTrialsData; patron: PanteaoPatronControls; ascension: AscensaoControls }) {
  const offerings = PANTEAO_GODS.filter(god => god.id !== PANTEAO_PROMETHEUS_ID && data.earned.some(item => item.godId === god.id && item.tier === 'offering')).length;
  const prometheusLocked = offerings < PANTEAO_PROMETHEUS_OFFERINGS;
  // Tocar num deus abre as provas dele numa janela, sem rolar a página.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Escolhido o patrono, a janela do deus fecha e o aviso da foto aparece sozinho.
  useEffect(() => { if (data.patron) setSelectedId(null); }, [data.patron]);
  const [infoOpen, setInfoOpen] = useState(false);
  // Com a Ascensão aberta todas as provas já estão cumpridas: a grade delas fica recolhida.
  const [showTrials, setShowTrials] = useState(!data.ascension);
  const selected = PANTEAO_GODS.find(god => god.id === selectedId) ?? null;
  const lockedOf = (god: PanteaoGod) => god.id === PANTEAO_PROMETHEUS_ID && prometheusLocked;
  const sealPercent = Math.round((data.seals / TOTAL_SEALS) * 100);
  return (
    <div className="col-span-full space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-(--ui-radius-md) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-2.5">
        <p className="min-w-0 text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">Treze deuses com três provas cada. Cumpridas todas, abre a Ascensão dos Deuses.</p>
        <Button type="button" intent="ghost" onClick={() => setInfoOpen(true)} className="shrink-0"><Info size={16} aria-hidden="true" className="mr-1.5" />Como funciona</Button>
      </div>
      <Panel className="p-4 sm:px-5">
        <div className="flex items-end justify-between gap-4">
          <div><p className="ui-section-label">Selos</p><p className="mt-1 font-display text-heading leading-none tabular-nums">{data.seals}<span className="text-body-sm text-[var(--ui-text-muted)]">/{TOTAL_SEALS}</span></p><p className="mt-1 text-caption text-[var(--ui-text-muted)]">{PANTEAO_SEAL_MILESTONES[PANTEAO_SEAL_MILESTONES.length - 1].at} liberam a Única de Maradona</p></div>
          <div className="text-right"><p className="ui-section-label">Domínios</p><p className="mt-1 font-display text-heading leading-none tabular-nums">{data.apexes}<span className="text-body-sm text-[var(--ui-text-muted)]">/{TOTAL_APEXES}</span></p><p className="mt-1 text-caption text-[var(--ui-text-muted)]">prêmios aos {PANTEAO_APEX_MILESTONES.map(milestone => milestone.at).join(", ")}</p></div>
        </div>
        <div role="progressbar" aria-label="Selos conquistados" aria-valuemin={0} aria-valuemax={TOTAL_SEALS} aria-valuenow={data.seals} className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]">
          <div className="h-full rounded-full bg-[var(--ui-brand-strong)]" style={{ width: `${sealPercent}%` }} />
        </div>
      </Panel>

      <AscensaoPanel earned={data.earned.length} ascension={data.ascension ?? null} patron={data.patron ?? null} godOfDay={data.godOfDay} controls={ascension} />

      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="px-1 font-display text-title-sm uppercase tracking-caps">Os deuses</h3>
          {data.ascension ? <Button type="button" intent="ghost" onClick={() => setShowTrials(value => !value)}>{showTrials ? 'Esconder provas' : 'Ver provas'}</Button> : null}
        </div>
        {showTrials || !data.ascension ? <>
        <p className="mb-2 mt-1 px-1 text-caption leading-ui-normal text-[var(--ui-text-muted)]">As três barras de cada deus são a Oferenda, a Bênção e o Ápice, nessa ordem. Toque num deus para ver as metas dele.</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {PANTEAO_GODS.map(god => <GodTile key={god.id} god={god} data={data} selected={false} onSelect={() => setSelectedId(god.id)} locked={lockedOf(god)} />)}
        </div>
        </> : <p className="mt-1 px-1 text-caption leading-ui-normal text-[var(--ui-text-muted)]">As 39 provas dos deuses estão cumpridas. O deus do dia e o Progresso em Dobro continuam valendo na Ascensão.</p>}
      </div>
      {!data.patron && patron.open ? <p className="px-1 text-caption leading-ui-normal text-[var(--ui-text-muted)]">Escolha um deus patrono: as provas do deus escolhido pedem {DISCOUNT_PERCENT}% menos, pagam +{PATRON_PERCENT}% de Ambrosia e liberam a foto do deus. É uma escolha definitiva, feita na tela do deus.</p> : null}
      <GameModal open={selected !== null} onOpenChange={open => { if (!open) setSelectedId(null); }} size="md" title={selected?.name.toUpperCase() ?? ''} subtitle={selected?.domain} icon={selected ? <img src={`/events/olimpo-${selected.id}.webp`} alt="" draggable={false} /> : undefined} closeLabel="Fechar">
        {selected ? <GodDetail key={selected.id} god={selected} data={data} locked={lockedOf(selected)} offerings={offerings} patron={patron} /> : null}
      </GameModal>
      <GameModal open={infoOpen} onOpenChange={setInfoOpen} size="wide" title="Panteão do Olimpo" subtitle="Regras e Ambrosia" closeLabel="Fechar">
        <div className="space-y-3">
          <HowItWorks />
          <AmbrosiaSources />
        </div>
      </GameModal>
    </div>
  );
}
