// UCL Immortals — Prêmios do Panteão do Olimpo, em formato visual: cada marco mostra a arte do que entrega (moldura, capa, reação, disco da
// abertura, amuleto, Ambrosia), a trilha enche conforme o jogador avança. Gramado, skin do Confronto e a Única aparecem como são no jogo.
// A lista de marcos e o que cada um entrega vêm de `shared/game/panteao.ts`.
import { createContext, useContext, useState } from 'react';
import { Check, Eye, Lock } from 'lucide-react';
import { PANTEAO_APEX_MILESTONES, PANTEAO_SEAL_MILESTONES, type PanteaoMilestone } from '@shared/game/panteao';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { ALL_UNIQUE_CARDS } from '@shared/game/players';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { PitchPreview } from '../game/pitch/LivePitch';
import { ClashSkinThumb } from '../motion/ClashSkinPreview';
import PlayerCard from '../game/PlayerCard';
import type { Player } from '@shared/game/gameData';
import PassRewardPreview from '../season/PassRewardPreview';
import { COSMETIC_KIND_LABEL } from '../season/PassRewardArt';
import type { PassReward } from '@shared/game/seasonPass';
import StyledName from '../account/StyledName';
import { GameModal, Panel } from '../../design-system';

const AMULET_IMAGE: Record<string, string> = { 'consumable:cofre': '/amuletos/cofre.webp', 'consumable:titularidade': '/amuletos/titularidade.webp' };

type CosmeticTarget = Extract<PassReward, { kind: 'cosmetic' }>;
type PreviewTarget = CosmeticTarget | { kind: 'card'; player: Player };
/** Quem abre a prévia em tela cheia de um cosmético ou de uma carta (cada peça com prévia chama isto). */
const PreviewContext = createContext<(target: PreviewTarget) => void>(() => undefined);

interface Piece { /** Cosmético que a peça mostra: tocar nela abre a prévia grande. */ preview?: PreviewTarget; key: string; node: React.ReactNode; wide?: boolean; /** Carta inteira (PlayerCard): cabe na altura do palco, sem cortar. */ card?: boolean; /** Quantidade mostrada no canto da peça (amuletos e Ambrosia). */ tag?: string }

/** A arte de um item cosmético, no tamanho de uma miniatura. */
function cosmeticPiece(item: NonNullable<PanteaoMilestone['cosmetics']>[number]): Piece {
  const piece = cosmeticPieceArt(item);
  return { ...piece, preview: { kind: 'cosmetic', cosmetic: item.kind, key: item.key } };
}

function cosmeticPieceArt(item: NonNullable<PanteaoMilestone['cosmetics']>[number]): Piece {
  switch (item.kind) {
    case 'avatar-frame': return { key: item.key, node: <img src={AVATAR_FRAME_BY_KEY.get(item.key)?.image ?? ''} alt="" className="size-full object-contain" /> };
    case 'profile-cover': return { key: item.key, wide: true, node: <img src={`/profile-covers/${item.key}.webp`} alt="" className="size-full object-cover" /> };
    case 'reaction': return { key: item.key, node: <img src={`/reactions/${item.key}.webp`} alt="" className="size-full object-contain p-1" /> };
    case 'clash-skin': return { key: item.key, card: true, node: <span className="flex size-full justify-center"><ClashSkinThumb skinKey={item.key} className="h-full" /></span> };
    case 'goal-skin': return { key: item.key, wide: true, node: <img src="/goal-skins/olimpo-trovao-portrait.webp" alt="" className="size-full object-cover object-top" /> };
    case 'name-style': return { key: item.key, wide: true, node: <span className="flex size-full items-center justify-center bg-[var(--ui-surface-inset)]"><StyledName name="Nome" styleKey={item.key} size="sm" className="text-xl" /></span> };
    case 'pitch': return { key: item.key, wide: true, node: <span className="flex size-full items-center justify-center overflow-hidden"><PitchPreview theme={pitchThemeFor(item.key)} className="!w-auto h-full max-w-full" /></span> };
  }
}

/** Todas as peças de um marco, na ordem em que o jogador as vê: Única, cosméticos, amuletos e Ambrosia. */
function piecesOf(milestone: PanteaoMilestone): Piece[] {
  const pieces: Piece[] = [];
  const card = milestone.cardId ? ALL_UNIQUE_CARDS.find(player => player.id === milestone.cardId) : undefined;
  if (card) pieces.push({ key: card.id, card: true, preview: { kind: 'card', player: card }, node: <span className="flex size-full items-center justify-center"><PlayerCard player={card} scale={0.5} /></span> });
  for (const item of milestone.cosmetics ?? []) pieces.push(cosmeticPiece(item));
  for (const amulet of milestone.amulets ?? []) pieces.push({ key: amulet.key, tag: `×${amulet.quantity}`, node: <img src={AMULET_IMAGE[amulet.key] ?? '/amuletos/cofre.webp'} alt="" className="size-full object-contain p-1.5" /> });
  if (milestone.ambrosia) pieces.push({ key: 'ambrosia', tag: milestone.ambrosia.toLocaleString('pt-BR'), node: <img src="/events/olimpo-ambrosia.webp" alt="" className="size-full object-contain p-1.5" /> });
  return pieces;
}

/** O palco da arte de um marco: as peças lado a lado sobre um fundo de luz, cada uma com a sua quantidade quando houver. */
/** A peça no palco: um botão com o olho quando é um cosmético (abre a prévia em tela cheia), um quadro simples nos demais. */
function PieceShell({ piece, className, children }: { piece: Piece; className: string; children: React.ReactNode }) {
  const open = useContext(PreviewContext);
  if (!piece.preview) return <span className={className}>{children}</span>;
  const target = piece.preview;
  return (
    <button type="button" aria-label={target.kind === 'card' ? 'Ver a carta em tela maior' : `Ver ${COSMETIC_KIND_LABEL[target.cosmetic].toLowerCase()} em tela maior`} onClick={() => open(target)}
      className={`${className} cursor-zoom-in transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand-strong)]`}>
      {children}
      <span aria-hidden="true" className="absolute right-1 top-1 grid size-5 place-items-center rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] text-[var(--ui-text-soft)]"><Eye size={11} /></span>
    </button>
  );
}

function PieceStage({ pieces, className, dim, big, compact }: { pieces: Piece[]; className: string; dim?: boolean; big?: boolean; compact?: boolean }) {
  return (
    <div className={`relative flex items-center justify-center gap-2 px-3 py-3 bg-[radial-gradient(ellipse_at_50%_35%,rgba(218,176,83,.22),transparent_62%),linear-gradient(160deg,var(--ui-surface-2),var(--ui-surface-inset))] ${className}`}>
      {pieces.length ? pieces.map(piece => (
        <PieceShell key={piece.key} piece={piece} className={`relative h-full min-w-0 shrink ${piece.wide && pieces.length === 1 ? 'w-full' : piece.card ? 'w-28' : piece.wide ? (big ? 'w-32' : compact ? 'w-28' : 'w-24') : big ? 'w-28' : compact ? 'w-16' : 'w-20'} ${piece.wide && !piece.card ? 'overflow-hidden rounded-md border border-[var(--ui-line-subtle)] shadow-md' : 'drop-shadow-[0_4px_8px_rgba(0,0,0,.45)]'} ${dim ? 'opacity-85' : ''}`}>
          {piece.node}
          {piece.tag ? <span className="absolute -bottom-1 right-0 rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] px-1.5 font-game text-caption font-bold leading-5 tabular-nums text-[var(--ui-text)]">{piece.tag}</span> : null}
        </PieceShell>
      )) : <Lock size={22} aria-hidden="true" className="text-[var(--ui-text-muted)]" />}
    </div>
  );
}

function RewardCard({ milestone, value, next, unit, compact }: { milestone: PanteaoMilestone; value: number; next: boolean; unit: string; compact?: boolean }) {
  const reached = value >= milestone.at;
  const pieces = piecesOf(milestone);
  const trophy = Boolean(milestone.cardId);
  const missing = milestone.at - value;
  return (
    <li className={`relative flex min-w-0 flex-col overflow-hidden rounded-(--ui-radius-md) border bg-[var(--ui-surface-1)] ${trophy ? 'col-span-2' : ''} ${reached ? 'border-[var(--ui-success)]/60' : next ? 'border-[var(--ui-brand-strong)]' : trophy ? 'border-[var(--ui-brand-strong)]/60' : 'border-[var(--ui-line-subtle)]'}`}
      style={next ? { boxShadow: '0 0 0 1px var(--ui-brand-strong)' } : undefined}>
      <div className="relative">
        <PieceStage pieces={pieces} compact={compact} dim={!reached && !next} className={trophy ? 'h-48' : compact ? 'h-36' : 'h-32'} />
        <span className="absolute left-2 top-2 rounded-full bg-[var(--ui-bg)]/85 px-2.5 py-0.5 font-display text-body-sm leading-5 tabular-nums text-[var(--ui-text)]">{milestone.at}<span className="ml-1 text-caption font-semibold text-[var(--ui-text-muted)]">{unit}</span></span>
        {reached ? <span className="absolute bottom-2 left-2 grid size-6 place-items-center rounded-full bg-[var(--ui-success)] text-[var(--ui-bg)]"><Check size={14} aria-label="Conquistado" /></span> : null}
      </div>
      <p className={`px-3 pt-2.5 ${compact ? 'min-h-10' : 'min-h-16'} text-body-sm font-semibold leading-ui-tight text-[var(--ui-text)]`}>{milestone.label}</p>
      <p className={`px-3 pb-2.5 pt-1 text-caption font-bold uppercase tracking-caps ${reached ? 'text-[var(--ui-success)]' : next ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]'}`}>
        {reached ? 'Conquistado' : `Faltam ${missing}`}
      </p>
    </li>
  );
}

function Track({ milestones, value, unit, label, className, compact }: { milestones: readonly PanteaoMilestone[]; value: number; unit: string; label: string; className: string; compact?: boolean }) {
  const last = milestones[milestones.length - 1].at;
  const nextAt = milestones.find(milestone => milestone.at > value)?.at;
  return (
    <section aria-label={label} className="space-y-3">
      <div className="flex items-center gap-3">
        <p className="ui-section-label shrink-0">{label}</p>
        <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={Math.min(value, last)} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]">
          <div className="h-full rounded-full bg-[var(--ui-brand-strong)]" style={{ width: `${Math.min(100, (value / last) * 100)}%` }} />
        </div>
        <span className="shrink-0 font-game text-caption font-bold tabular-nums text-[var(--ui-text-muted)]">{Math.min(value, last)}/{last}</span>
      </div>
      <ul className={`grid gap-3 ${className}`}>{milestones.map(milestone => <RewardCard key={milestone.at} milestone={milestone} value={value} next={milestone.at === nextAt} unit={unit} compact={compact} />)}</ul>
    </section>
  );
}

export default function PanteaoRewards({ seals, apexes }: { seals: number; apexes: number }) {
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const cosmetic = preview?.kind === 'cosmetic' ? preview : null;
  return (
    <PreviewContext.Provider value={setPreview}>
    <Panel className="overflow-hidden p-0">
      <div className="border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-5"><h3 className="font-display text-title-sm uppercase tracking-caps">Prêmios</h3></div>
      <div className="space-y-6 p-4 sm:p-5">
        <Track milestones={PANTEAO_SEAL_MILESTONES} value={seals} unit="selos" label="Por selos" className="grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" />
        <Track milestones={PANTEAO_APEX_MILESTONES} value={apexes} unit="Domínios" label="Por Domínios" className="grid-cols-1 xl:grid-cols-3" compact />
      </div>
    </Panel>
    <PassRewardPreview reward={cosmetic} subtitle={cosmetic ? <span>{COSMETIC_KIND_LABEL[cosmetic.cosmetic]} · Panteão do Olimpo</span> : undefined} onClose={() => setPreview(null)} />
    <GameModal open={preview?.kind === 'card'} onOpenChange={open => { if (!open) setPreview(null); }} size="full" className="clash-choice-preview" title={preview?.kind === 'card' ? preview.player.shortName.toUpperCase() : ''} subtitle={<span>Carta Única · Panteão do Olimpo</span>} closeLabel="Fechar visualização">
      {preview?.kind === 'card' ? <div className="mx-auto grid min-h-[calc(100dvh-170px)] w-full place-items-center pb-10 pt-6"><PlayerCard player={preview.player} scale={1.35} /></div> : null}
    </GameModal>
    </PreviewContext.Provider>
  );
}
