// 🎓 Filosofia de Jogo — the coach's School for this competition, drawn as a tactical triangle:
// three pillars point out from the center circle, each a line of three Princípios (one per
// characteristic); the Conexões sit on the triangle's edges, between the two pillars they join; the
// Doutrina is the center circle. Tapping a medallion opens its card next to it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, Lock, X } from 'lucide-react';
import type { Coach } from '@shared/game/gameData';
import { stadiumFor } from '@shared/game/stadium';
import {
  CHARACTERISTIC_LABELS, COACH_SIGNATURE_BY_ID, CONNECTIONS, DOCTRINES, MASTERY_ERROR_MESSAGES, MASTERY_RESET_COST, canBuyMasteryNode, masteryPrerequisites, masterySpentCredits,
  principleKey, schoolNode, schoolOf, schoolTree,
  type CharacteristicKey, type CoachMasteryProgress, type MasteryNode, type MasteryNodeId, type School,
} from '@shared/game/coachMastery';
import { Button, ConfirmDialog, GameModal } from '../../design-system';
import TraitIcon from './TraitIcon';
import CoinIcon from './CoinIcon';
import './CoachMasteryTree.css';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' };

type Status = 'owned' | 'available' | 'locked';

// Board coordinates, laid out on a 100 × 188 grid (the phone board's shape) and stored as percent of
// the board box. Pillar 0 points up; pillars 1 and 2 hang down-left and down-right. Tier 1 is the
// closest to the center. Connections ride the triangle's edges.
const GRID_H = 188;
const pt = (x: number, y: number) => [x, (y / GRID_H) * 100] as const;
const PILLAR_AT: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [pt(50, 62), pt(50, 38), pt(50, 14)],
  [pt(16, 112), pt(16, 136), pt(16, 160)],
  [pt(84, 112), pt(84, 136), pt(84, 160)],
];
const CONNECTION_AT: ReadonlyArray<readonly [number, number]> = [pt(24, 80), pt(76, 80), pt(50, 124)];
// Connections in the School are ordered by pillar pairs 0–1, 1–2, 0–2; the board edges are left (0–1),
// right (0–2) and bottom (1–2).
const EDGE_OF_CONNECTION = [0, 2, 1];
const CENTER = pt(50, 92);
const PILLAR_LABEL_AT: ReadonlyArray<{ left?: string; right?: string; top: string; align: 'left' | 'right' | 'center' }> = [
  { left: '63%', top: '4%', align: 'left' },
  { left: '3%', top: '95%', align: 'left' },
  { right: '3%', top: '95%', align: 'right' },
];

const traitArt = (key: string) => `/traits/${key}.webp`;
const label = (key: CharacteristicKey) => CHARACTERISTIC_LABELS[key];

/** Characteristics shown on a node's medallion: its own for a Princípio, the combo for the others. */
function nodeTraits(id: MasteryNodeId): CharacteristicKey[] {
  const key = principleKey(id);
  if (key) return [key];
  const combo = (CONNECTIONS as Record<string, { tags: readonly CharacteristicKey[] }>)[id] ?? (DOCTRINES as Record<string, { tags: readonly CharacteristicKey[] }>)[id];
  return [...(combo?.tags ?? [])];
}

const medallionSize = (node: MasteryNode, scale = 1) => Math.round((node.kind === 'doctrine' ? 64 : node.kind === 'connection' ? 44 : 46) * scale);

interface Props {
  coach: Coach;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** This competition's tree. Absent = preview before the competition starts. */
  progress?: CoachMasteryProgress;
  prime?: boolean;
  /** Pontos de filosofia available (earned by playing: 1 per match, 2 per win). */
  points?: number;
  /** Pontos de filosofia earned so far in this competition. */
  earned?: number;
  /** False while a match is being played: the tree only changes between matches. */
  editable?: boolean;
  onUnlock?: (nodeId: MasteryNodeId) => void;
  /** Clears this coach's tree for MASTERY_RESET_COST credits, returning the points spent on it. */
  onReset?: () => void;
  /** Credits in hand (only the reset uses them). */
  credits?: number;
}

export default function CoachMasteryTree({ coach, open, onOpenChange, progress, prime = false, points = 0, earned = 0, editable = true, onUnlock, onReset, credits = 0 }: Props) {
  const preview = !progress;
  // Review: the tree as it ended (final report). Nothing can be bought; unowned nodes stay dim.
  const review = !!progress && !onUnlock;
  const owned = useMemo(() => progress?.nodes ?? [], [progress]);
  const school = schoolOf(coach.id);
  const tree = schoolTree(school.id);
  const signature = COACH_SIGNATURE_BY_ID.get(coach.id);
  const primePhoto = stadiumFor(coach.id, true).coachPhotoUrl;

  const [selected, setSelected] = useState<MasteryNodeId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(480);
  const [desktopLayout, setDesktopLayout] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => setDesktopLayout(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(([entry]) => setBoardWidth(entry.contentRect.width));
    observer.observe(board);
    return () => observer.disconnect();
  }, [open]);

  // Close the card on a tap outside it (a tap on another medallion switches instead).
  useEffect(() => {
    if (!selected) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (popoverRef.current?.contains(target) || target?.closest('[data-mastery-node]')) return;
      setSelected(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [selected]);

  const statusOf = (id: MasteryNodeId): Status =>
    owned.includes(id) ? 'owned' : !preview && !review && canBuyMasteryNode(school.id, owned, id, points).ok ? 'available' : 'locked';

  const principle = (pillar: number, tier: number) => tree.find(n => n.kind === 'principle' && n.pillars[0] === pillar && n.tier === tier)!;
  const connections = tree.filter(n => n.kind === 'connection');
  const doctrine = tree.find(n => n.kind === 'doctrine')!;

  const placed: Array<{ node: MasteryNode; x: number; y: number }> = [
    ...[0, 1, 2].flatMap(pillar => [1, 2, 3].map(tier => ({ node: principle(pillar, tier), x: PILLAR_AT[pillar][tier - 1][0], y: PILLAR_AT[pillar][tier - 1][1] }))),
    ...connections.map((node, index) => ({ node, x: CONNECTION_AT[EDGE_OF_CONNECTION[index]][0], y: CONNECTION_AT[EDGE_OF_CONNECTION[index]][1] })),
    { node: doctrine, x: CENTER[0], y: CENTER[1] },
  ];
  const at = (id: MasteryNodeId) => placed.find(p => p.node.id === id)!;
  const links: Array<[MasteryNodeId, MasteryNodeId]> = [
    ...[0, 1, 2].flatMap(pillar => [[principle(pillar, 1).id, principle(pillar, 2).id], [principle(pillar, 2).id, principle(pillar, 3).id]] as Array<[MasteryNodeId, MasteryNodeId]>),
    ...connections.flatMap(c => c.pillars.map(pillar => [principle(pillar, 1).id, c.id] as [MasteryNodeId, MasteryNodeId])),
    ...connections.map(c => [c.id, doctrine.id] as [MasteryNodeId, MasteryNodeId]),
  ];

  const requirement = (node: MasteryNode): string | null => {
    const check = canBuyMasteryNode(school.id, owned, node.id, points);
    if (check.ok) return null;
    if (check.error === 'missing_prerequisite') {
      const req = masteryPrerequisites(school.id, node.id);
      const names = req.all.filter(id => !owned.includes(id)).map(id => schoolNode(school.id, id)!.name);
      return names.length > 0 ? `Libere antes ${names.join(' e ')}.` : 'Libere antes 2 Conexões desta filosofia.';
    }
    if (check.error === 'not_enough_points') return `Faltam ${node.cost - points} ${node.cost - points === 1 ? 'ponto' : 'pontos'}. Você ganha 1 por partida e 2 por vitória.`;
    return MASTERY_ERROR_MESSAGES[check.error];
  };

  const kindLine = (node: MasteryNode) => node.kind === 'principle'
    ? `Princípio da linha ${school.pillars[node.pillars[0]].name}, nível ${node.tier}`
    : node.kind === 'connection'
      ? `Conexão entre as linhas ${node.pillars.map(p => school.pillars[p].name).join(' e ')}`
      : 'Doutrina da filosofia, pede 2 Conexões';

  const select = (id: MasteryNodeId) => { setHelpOpen(false); setSelected(current => (current === id ? null : id)); };
  const selectedPlace = selected ? placed.find(p => p.node.id === selected) : undefined;
  const narrow = boardWidth < 460;
  const boardScale = desktopLayout ? Math.max(1.9, Math.min(2.3, boardWidth / 360)) : 1;
  const largeUi = desktopLayout;
  const ownedCount = owned.length;

  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      className="coach-mastery-modal"
      closeLabel="Fechar filosofia"
      bodyClassName="ui-stack [&>*]:shrink-0"
      headerCenter={!preview && !review ? <PointsBadge points={points} earned={earned} large={largeUi} /> : undefined}
      title={(
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          <CoachPortrait src={prime && primePhoto ? primePhoto : coach.photoUrl} prime={prime} size={largeUi ? 72 : 44} />
          <div className="min-w-0">
            <div className={`leading-none text-[var(--ui-text)] ${largeUi ? 'text-[40px]' : 'text-title-sm sm:text-title-lg'}`} style={DISPLAY}>Filosofia de Jogo</div>
            <div className={`mt-1 truncate leading-snug text-[var(--ui-text-muted)] ${largeUi ? 'text-[18px]' : 'text-body-sm'}`} style={GAME}>{coach.name}</div>
          </div>
        </div>
      )}
      footer={!preview ? (
        <>
          {onReset && !review && owned.length > 0 && (
            <Button intent="ghost" className="border border-[var(--ui-line-subtle)]" disabled={!editable || credits < MASTERY_RESET_COST}
              title={`Custa ${MASTERY_RESET_COST} créditos`}
              aria-label={`Resetar por ${MASTERY_RESET_COST} créditos`}
              onClick={() => setResetOpen(true)}>
              Resetar<span className="ml-2 inline-flex items-center text-brand-strong"><CoinIcon size={16} />{MASTERY_RESET_COST}</span>
            </Button>
          )}
          <Button intent="primary" className="flex-1" onClick={() => onOpenChange(false)}>Pronto</Button>
        </>
      ) : undefined}
    >
      <div className="coach-mastery-layout">
        <SchoolHeader school={school} total={tree.length} preview={preview} ownedCount={ownedCount} large={largeUi} />

        {/* Tactical triangle */}
        <div ref={boardRef} className="coach-mastery-board relative mx-auto w-full rounded-lg"
        style={{ background: 'radial-gradient(70% 55% at 50% 53%, var(--ui-brand-soft), transparent 70%), var(--ui-surface-1)' }}>
        {/* How to read the board, behind the info button in its corner. */}
        <button type="button" onClick={() => { setHelpOpen(value => !value); setSelected(null); }} aria-expanded={helpOpen} aria-label="Como funciona a filosofia"
          className={`coach-mastery-help absolute left-2 top-2 z-[11] flex items-center justify-center rounded-full border transition-colors ${helpOpen ? 'border-[var(--ui-brand)] bg-[var(--ui-surface-2)] text-brand-strong' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'}`}
          style={{ width: Math.min(56, Math.round(32 * boardScale)), height: Math.min(56, Math.round(32 * boardScale)) }}>
          <Info size={Math.min(28, Math.round(16 * boardScale))} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <AnimatePresence>
          {helpOpen && (
            <motion.div role="note" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.15 }}
              className="coach-mastery-help-popover absolute left-2 right-2 top-12 z-10 rounded-lg border border-[var(--ui-line)] bg-[var(--ui-surface-2)] p-3 shadow-(--ui-shadow-raised) sm:right-auto sm:w-[300px]" style={{ ...GAME, ...(largeUi ? { width: 500, padding: 22 } : {}) }}>
              <ul className={`text-[var(--ui-text)] ${largeUi ? 'space-y-3 text-[22px] leading-relaxed' : 'space-y-1.5 text-body-sm leading-snug'}`}>
                <li>Cada linha tem 3 Princípios: comece pelo mais perto do centro.</li>
                <li>Os losangos ligam duas linhas e pedem o primeiro Princípio de cada uma.</li>
                <li>O centro é a Doutrina e pede 2 losangos.</li>
                <li>Os nós custam pontos de filosofia: o time ganha 1 por partida e 2 por vitória.</li>
                <li className="text-[var(--ui-text-muted)]">Cada técnico tem sua própria árvore nesta competição.</li>
                <li className="text-[var(--ui-text-muted)]">Os nós comprados ficam desbloqueados até o fim da competição e valem quando esse técnico está escalado. Conexões e Doutrina reaplicam suas sinergias a cada partida se o elenco cumprir os requisitos.</li>
                <li className="text-[var(--ui-text-muted)]">A árvore começa vazia em cada competição; os pontos por partida são ajustados ao formato.</li>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {/* Center circle of the pitch, around the Doutrina */}
          <ellipse cx={CENTER[0]} cy={CENTER[1]} rx={14} ry={14 * 100 / GRID_H} fill="none" stroke="var(--ui-line-subtle)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {links.map(([from, to]) => {
            const a = at(from), b = at(to);
            const lit = owned.includes(from) && owned.includes(to);
            const reachable = owned.includes(from);
            return (
              <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={lit ? 'var(--ui-brand-strong)' : reachable ? 'var(--ui-brand)' : 'var(--ui-line)'}
                strokeWidth={lit ? 2.5 : 1.5} strokeDasharray={lit || reachable ? undefined : '4 4'} vectorEffect="non-scaling-stroke" />
            );
          })}
        </svg>
        {school.pillars.map((pillar, index) => {
          const spot = PILLAR_LABEL_AT[index];
          // The line's name, as a tag at its outer end (no counter: the medallions already show it).
          return (
            <span key={pillar.name} className="absolute whitespace-nowrap rounded-sm border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-2 py-0.5 text-label font-bold text-[var(--ui-text-soft)]"
              style={{ ...GAME, left: spot.left, right: spot.right, top: spot.top, textAlign: spot.align, fontSize: `${Math.min(32, Math.round((largeUi ? 16 : 12) * boardScale))}px`, padding: `${Math.round(2 * boardScale)}px ${Math.round(8 * boardScale)}px` }}>
              Linha {pillar.name}
            </span>
          );
        })}
        {placed.map(({ node, x, y }) => (
          <Medallion key={node.id} node={node} x={x} y={y} scale={boardScale} status={statusOf(node.id)} selected={selected === node.id} preview={preview} onSelect={() => select(node.id)} />
        ))}

        <AnimatePresence>
          {selectedPlace && (
            <NodeCard
              key={selectedPlace.node.id}
              cardRef={popoverRef}
              place={selectedPlace}
              scale={boardScale}
              narrow={narrow}
              kind={kindLine(selectedPlace.node)}
              status={statusOf(selectedPlace.node.id)}
              requirement={requirement(selectedPlace.node)}
              preview={preview}
              review={review}
              editable={editable}
              onClose={() => setSelected(null)}
              onUnlock={() => onUnlock?.(selectedPlace.node.id)}
            />
          )}
        </AnimatePresence>
      </div>
      </div>

      {onReset && (
        <ConfirmDialog
          open={resetOpen}
          onOpenChange={setResetOpen}
          title="Resetar a filosofia?"
          description={`Os ${owned.length} nós de ${coach.name} são apagados e os ${masterySpentCredits(school.id, owned)} pontos gastos neles voltam para você usar de novo. Custa ${MASTERY_RESET_COST} créditos.`}
          confirmLabel={`Resetar por ${MASTERY_RESET_COST} créditos`}
          onConfirm={() => { setSelected(null); onReset(); }}
        />
      )}

      {/* The coach's own Assinatura, switched on by Prime */}
      {signature && (
        <section className={`coach-mastery-signature flex items-start gap-3 rounded-lg border px-4 py-3 ${largeUi ? 'md:gap-4 md:px-5 md:py-4' : ''}`} style={{ ...GAME, background: prime ? 'var(--ui-brand-soft)' : 'var(--ui-surface-1)', borderColor: prime ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)' }}>
          <CoachPortrait src={primePhoto ?? coach.photoUrl} prime size={largeUi ? 72 : 46} dim={!prime} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3 className={`font-bold text-[var(--ui-text)] ${largeUi ? 'text-[28px]' : 'text-lead'}`}>{signature.name}</h3>
              <span className={`${largeUi ? 'text-[18px]' : 'text-label'} text-[var(--ui-text-muted)]`}>{prime ? `Assinatura de ${coach.name}, ativa` : `Assinatura de ${coach.name}, liga com o Prime`}</span>
            </div>
            <p className={`${largeUi ? 'mt-1 text-[20px]' : 'mt-1 text-body'} leading-snug text-[var(--ui-text)]`}>{signature.effect}</p>
          </div>
          <span className="hidden shrink-0 -space-x-1.5 sm:flex" aria-hidden="true">
            {signature.tags.map(key => <TraitIcon key={key} trait={key} size={largeUi ? 42 : 26} />)}
          </span>
        </section>
      )}
    </GameModal>
  );
}

/** Pontos de filosofia in hand, next to the title (the tree's own currency, apart from credits). */
function PointsBadge({ points, earned, large }: { points: number; earned: number; large: boolean }) {
  return (
    <span className={`coach-mastery-points inline-flex items-baseline rounded-sm border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] ${large ? 'gap-3 px-5 py-3' : 'gap-1.5 px-2.5 py-1'}`} style={GAME}
      title={`${earned} ${earned === 1 ? 'ponto ganho' : 'pontos ganhos'} nesta competição`}>
      <span className={`${large ? 'text-[30px]' : 'text-lead'} font-black leading-none text-brand-strong`} style={DISPLAY}>{points}</span>
      <span className={`${large ? 'text-[18px]' : 'text-label'} font-bold text-[var(--ui-text-soft)]`}>{points === 1 ? 'ponto' : 'pontos'}</span>
    </span>
  );
}

/** The School's identity: name, motto, and how far this competition's tree has gone. */
function SchoolHeader({ school, total, preview, ownedCount, large }: { school: School; total: number; preview: boolean; ownedCount: number; large: boolean }) {
  const keys = school.pillars.flatMap(pillar => pillar.principles);
  return (
    <div className="coach-mastery-school" style={GAME}>
      <div className="coach-mastery-school-copy">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={`min-w-0 leading-tight text-brand-strong ${large ? 'text-[30px]' : 'text-title-sm'}`} style={DISPLAY}>{school.name}</h2>
          {!preview ? (
            <span className={`shrink-0 text-[var(--ui-text-muted)] ${large ? 'text-[16px]' : 'text-label'}`}>
              <span className="font-bold text-brand-strong">{ownedCount}</span> de {total} nós liberados
            </span>
          ) : (
            <span className="hidden shrink-0 -space-x-1.5 self-center sm:flex" aria-hidden="true">
              {keys.filter((key, i) => keys.indexOf(key) === i).slice(0, 5).map(key => <TraitIcon key={key} trait={key} size={large ? 44 : 24} />)}
            </span>
          )}
        </div>
        <p className={`mt-2 leading-snug text-[var(--ui-text-muted)] ${large ? 'text-[18px]' : 'text-body-sm'}`}>{school.motto}</p>
      </div>
      {/* How far this competition's tree has gone. */}
      {!preview && (
        <div className={`coach-mastery-school-progress mt-1.5 overflow-hidden rounded-full bg-[var(--ui-surface-3)] ${large ? 'h-1.5' : 'h-1'}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={ownedCount} aria-label="Nós liberados">
          <div className="h-full rounded-full bg-[var(--ui-brand-strong)] transition-[width]" style={{ width: `${(ownedCount / total) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

function CoachPortrait({ src, prime, size, dim = false }: { src?: string; prime: boolean; size: number; dim?: boolean }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      {src && <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover"
        style={{ objectPosition: 'center top', filter: dim ? 'grayscale(0.7) brightness(0.75)' : undefined }} />}
      {prime && <img src="/coaches/prime/moldura.webp" alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: dim ? 0.5 : 1 }} />}
    </span>
  );
}

/** Artwork of a node: one characteristic, or a cluster of two/three for the combos. */
function NodeArt({ id, status }: { id: MasteryNodeId; status: Status }) {
  const traits = nodeTraits(id);
  const muted = status === 'locked' ? { filter: 'grayscale(1) brightness(0.55)' } : undefined;
  if (traits.length <= 1) {
    return traits[0] ? <img src={traitArt(traits[0])} alt="" draggable={false} className="h-[86%] w-[86%] rounded-full object-contain" style={muted} /> : null;
  }
  if (traits.length === 2) {
    return (
      <span className="relative h-full w-full" aria-hidden="true">
        <img src={traitArt(traits[0])} alt="" draggable={false} className="absolute left-[4%] top-[8%] h-[62%] w-[62%] rounded-full object-contain" style={muted} />
        <img src={traitArt(traits[1])} alt="" draggable={false} className="absolute bottom-[6%] right-[4%] h-[62%] w-[62%] rounded-full object-contain" style={muted} />
      </span>
    );
  }
  return (
    <span className="relative h-full w-full" aria-hidden="true">
      <img src={traitArt(traits[0])} alt="" draggable={false} className="absolute left-[25%] top-[4%] h-[50%] w-[50%] rounded-full object-contain" style={muted} />
      <img src={traitArt(traits[1])} alt="" draggable={false} className="absolute bottom-[8%] left-[5%] h-[50%] w-[50%] rounded-full object-contain" style={muted} />
      <img src={traitArt(traits[2])} alt="" draggable={false} className="absolute bottom-[8%] right-[5%] h-[50%] w-[50%] rounded-full object-contain" style={muted} />
    </span>
  );
}

/** A small owned-node medallion, for summaries outside the tree. */
export function MasteryNodeThumb({ id, size = 28 }: { id: MasteryNodeId; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full border-2 border-[var(--ui-brand)] bg-[var(--ui-surface-1)] ring-2 ring-[var(--ui-surface-1)]" style={{ width: size, height: size }}>
      <NodeArt id={id} status="owned" />
    </span>
  );
}

function Medallion({ node, x, y, scale, status, selected, preview, onSelect }: { node: MasteryNode; x: number; y: number; scale: number; status: Status; selected: boolean; preview: boolean; onSelect: () => void }) {
  const size = medallionSize(node, scale);
  const ring = status === 'owned'
    ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-brand-soft)]'
    : status === 'available'
      ? 'border-[var(--ui-brand)] bg-[var(--ui-surface-2)]'
      : 'border-[var(--ui-line)] bg-[var(--ui-surface-1)]';
  const shape = node.kind === 'connection' ? 'rounded-lg rotate-45' : 'rounded-full';
  const badge = 'absolute -right-1 -top-1 flex items-center justify-center rounded-full ring-2 ring-[var(--ui-surface-1)]';
  const badgeSize = Math.round(18 * Math.min(1.7, scale));
  return (
    <button
      type="button"
      data-mastery-node
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${node.name}: ${status === 'owned' ? 'liberado' : status === 'available' ? `disponível por ${node.cost}` : 'bloqueado'}`}
      className="group absolute flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-lg p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]"
      style={{ left: `${x}%`, top: `calc(${y}% - ${size / 2}px)`, width: `${scale > 1.1 ? 34 : 30}%`, maxWidth: `${Math.round(120 * scale)}px` }}
    >
      <span className={`relative flex items-center justify-center transition-transform ${selected ? 'scale-110' : 'group-hover:scale-105'}`} style={{ width: size, height: size }}>
        {/* Conexões are diamonds (the edge of the triangle); the art stays upright inside. */}
        <span className={`absolute inset-0 border-2 ${shape} ${ring} ${selected ? 'shadow-[0_0_0_4px_var(--ui-brand-line)]' : ''}`} aria-hidden="true" />
        <span className={`relative flex items-center justify-center ${node.kind === 'connection' ? 'h-[84%] w-[84%]' : 'h-full w-full'}`}>
          <NodeArt id={node.id} status={status} />
        </span>
        {status === 'owned' ? (
          <span className={`${badge} bg-[var(--ui-brand-strong)] text-[var(--ui-brand-ink)]`} style={{ height: badgeSize, minWidth: badgeSize }} aria-hidden="true"><Check size={Math.round(11 * scale)} strokeWidth={3.5} /></span>
        ) : status === 'available' || preview ? (
          <span className={`${badge} bg-[var(--ui-brand-strong)] text-micro font-black text-[var(--ui-brand-ink)]`} style={{ ...DISPLAY, height: badgeSize, minWidth: badgeSize, paddingInline: Math.round(4 * scale), fontSize: `${Math.round(10 * scale)}px` }} aria-hidden="true">{node.cost}</span>
        ) : (
          <span className={`${badge} bg-[var(--ui-surface-3)] text-[var(--ui-text-muted)]`} style={{ height: badgeSize, minWidth: badgeSize }} aria-hidden="true"><Lock size={Math.round(10 * scale)} strokeWidth={2.8} /></span>
        )}
      </span>
      <span className={`whitespace-nowrap rounded-sm bg-[var(--ui-surface-1)] px-1.5 text-center text-label font-bold leading-tight ${status === 'locked' ? 'text-[var(--ui-text-muted)]' : 'text-[var(--ui-text)]'}`} style={{ ...GAME, fontSize: `${Math.min(30, Math.round((scale > 1.1 ? 17 : 12) * scale))}px`, paddingInline: `${Math.round(8 * scale)}px` }}>{node.name}</span>
    </button>
  );
}

interface NodeCardProps {
  cardRef: Ref<HTMLDivElement>;
  place: { node: MasteryNode; x: number; y: number };
  scale: number;
  narrow: boolean;
  kind: string;
  status: Status;
  requirement: string | null;
  preview: boolean;
  review: boolean;
  editable: boolean;
  onClose: () => void;
  onUnlock: () => void;
}

/** Characteristic named at the start of an effect line ("Garçom: …"), to show its artwork. */
const KEY_BY_LABEL: Record<string, CharacteristicKey> = Object.fromEntries(
  (Object.keys(CHARACTERISTIC_LABELS) as CharacteristicKey[]).map(key => [label(key), key]),
);

/** The node's card, opened next to its medallion and kept inside the board. */
function NodeCard({ cardRef, place, scale, narrow, kind, status, requirement, preview, review, editable, onClose, onUnlock }: NodeCardProps) {
  const { node, x, y } = place;
  const below = y < 50;
  const size = medallionSize(node, scale);
  const large = scale >= 1.2;
  const cardWidth = scale >= 1.7 ? 520 : large ? 420 : 300;
  // Below the top rows (past the medallion and its name), above the bottom rows.
  const vertical = below ? { top: `calc(${y}% + ${size / 2 + 40}px)` } : { bottom: `calc(${100 - y}% + ${size / 2 + 10}px)` };
  const horizontal = narrow
    ? { left: 8, right: 8 }
    : x < 35 ? { left: `max(8px, calc(${x}% - ${Math.round(40 * scale)}px))` } : x > 65 ? { right: `max(8px, calc(${100 - x}% - ${Math.round(40 * scale)}px))` } : { left: `calc(50% - ${cardWidth / 2}px)` };
  const traits = nodeTraits(node.id);

  const effectRow = (line: string): ReactNode => {
    const key = KEY_BY_LABEL[line.split(':')[0]];
    return (
      <li key={line} className={`flex items-start gap-2 leading-snug text-[var(--ui-text)] ${large ? 'text-[20px]' : 'text-body'}`}>
        {key ? <TraitIcon trait={key} size={large ? 36 : 20} className="mt-px" /> : <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--ui-brand)]" aria-hidden="true" />}
        <span>{line}</span>
      </li>
    );
  };

  return (
    <motion.div
      ref={cardRef}
      role="dialog"
      aria-label={node.name}
      initial={{ opacity: 0, y: below ? -6 : 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`absolute z-10 rounded-lg border border-[var(--ui-line)] bg-[var(--ui-surface-2)] shadow-(--ui-shadow-raised) ${large ? 'p-6' : 'p-4'} ${narrow ? '' : scale >= 1.7 ? 'w-[520px]' : large ? 'w-[420px]' : 'w-[300px]'}`}
      style={{ ...GAME, ...vertical, ...horizontal }}
    >
      <div className="flex items-start gap-3">
        <span className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-[var(--ui-surface-1)] ${status === 'owned' ? 'border-[var(--ui-brand-strong)]' : 'border-[var(--ui-line)]'}`} style={{ width: large ? 56 : 44, height: large ? 56 : 44 }}>
          <NodeArt id={node.id} status="available" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`${large ? 'text-[30px]' : 'text-title-sm'} leading-tight text-[var(--ui-text)]`} style={{ ...DISPLAY, ...(large ? { fontSize: 30 } : {}) }}>{node.name}</h3>
          <p className={`mt-0.5 ${large ? 'text-[18px]' : 'text-label'} text-[var(--ui-text-muted)]`}>{kind}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar detalhes" className="-mr-1 -mt-1 rounded-sm p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]">
          <X size={large ? 20 : 16} strokeWidth={2.4} />
        </button>
      </div>

      <ul className={`${large ? 'mt-5 space-y-3' : 'mt-3 space-y-2'}`}>{node.effects.map(effectRow)}</ul>
      {node.kind !== 'principle' && (
        <p className={`mt-2 ${large ? 'text-[16px]' : 'text-label'} text-[var(--ui-text-muted)]`}>Combina {traits.map(label).join(', ')}.</p>
      )}

      <div className="mt-4">
        {status === 'owned' ? (
          <p className={`flex items-center gap-1.5 font-bold text-brand-strong ${large ? 'text-[20px]' : 'text-body'}`}><Check size={large ? 22 : 16} strokeWidth={3} aria-hidden="true" />Liberado</p>
        ) : review ? (
          <p className={`${large ? 'text-[18px]' : 'text-body-sm'} leading-snug text-[var(--ui-text-muted)]`}>Não liberado nesta competição.</p>
        ) : preview ? (
          <p className={`${large ? 'text-[18px]' : 'text-body-sm'} leading-snug text-[var(--ui-text-muted)]`}>Custa {node.cost} {node.cost === 1 ? 'ponto' : 'pontos'} de filosofia.</p>
        ) : status === 'available' ? (
          <>
          <Button intent="primary" block disabled={!editable} onClick={onUnlock} className={large ? 'min-h-[60px] text-[20px]' : undefined}>
              Liberar por {node.cost} {node.cost === 1 ? 'ponto' : 'pontos'}
            </Button>
            {!editable && <p className={`mt-2 ${large ? 'text-[16px]' : 'text-label'} text-[var(--ui-text-muted)]`}>A filosofia muda entre as partidas.</p>}
          </>
        ) : (
          <p className={`flex items-start gap-2 leading-snug text-[var(--ui-text-muted)] ${large ? 'text-[18px]' : 'text-body-sm'}`}><Lock size={large ? 20 : 14} strokeWidth={2.4} className="mt-0.5 shrink-0" aria-hidden="true" />{requirement}</p>
        )}
      </div>
    </motion.div>
  );
}
