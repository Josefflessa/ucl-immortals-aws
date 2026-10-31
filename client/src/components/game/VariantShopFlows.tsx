// UCL Immortals — the two trait items of the shop: Turbinar carta (add a special trait) and
// Remover característica. Each flow walks player → trait → review, then sends the purchase and
// waits for the authoritative state (solo reducer or online server). The ceremony only plays the
// change once the team in state shows it; nothing here decides the outcome.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Armchair, ArrowLeft, Search } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import { canAddVariant, hasVariant, type VariantFlag } from '@shared/game/gameEngine';
import { TURBINAR_VARIANTS, VARIANT_CATALOG, variantDescription, type ShopVariant } from '@shared/game/shop';
import { Button, GameModal, Input, StatusBanner } from '../../design-system';
import { cn } from '../../lib/utils';
import CoinIcon from './CoinIcon';
import PlayerCard, { getCardVariants } from './PlayerCard';
import TraitIcon from './TraitIcon';
import { INLINE_ICON } from './inlineIcon';
import VariantCeremony, { traitTone, type CeremonyKind, type CeremonyTrait } from './VariantCeremony';
import { traitChangeApplied } from './traitChange';
import { ShopBill, ShopWallet } from './ShopFlowParts';

type CardStats = Parameters<typeof PlayerCard>[0]['effectiveStats'];
type Step = 'player' | 'trait' | 'review' | 'result';
type Phase = 'pending' | 'playing' | 'done' | 'error';

const VARIANTS_PER_PAGE = 10;
/** How long to wait for the new state before showing an error (solo answers in the same tick). */
const RESULT_TIMEOUT_MS = { solo: 700, online: 10_000 };

interface FlowProps {
  title: ReactNode;
  players: Player[];
  ownStats: Record<string, CardStats>;
  points: number;
  cost: number;
  online: boolean;
  onClose: () => void;
}

interface Attempt {
  kind: CeremonyKind;
  playerId: string;
  trait: CeremonyTrait;
  before: Player;
  beforeStats?: CardStats;
}

function traitInfo(key: string): CeremonyTrait {
  const v = VARIANT_CATALOG.find(item => item.key === key);
  return { key, label: v?.label ?? key, color: v?.color ?? '#E5E7EB', icon: v?.icon ?? '✨' };
}

export function normalizeVariantSearch(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Visual-only preview of the card with the trait on/off (the real card comes from the rule). */
function previewCard(player: Player, key: string, on: boolean): Player {
  return { ...player, [key]: on } as Player;
}

/** Sends the purchase and watches the team for the change; the outcome is whatever state says. */
function useTraitPurchase(players: Player[], online: boolean) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [phase, setPhase] = useState<Phase>('pending');
  const current = attempt ? players.find(p => p.id === attempt.playerId) ?? null : null;
  const applied = !!attempt && traitChangeApplied(attempt.kind, current, attempt.trait.key);

  useEffect(() => {
    if (!attempt || (phase !== 'pending' && phase !== 'error')) return;
    // A late answer (slow connection) still plays: the change is already in the team.
    if (applied) { setPhase('playing'); return; }
    if (phase === 'error') return;
    const timeout = window.setTimeout(() => setPhase('error'), online ? RESULT_TIMEOUT_MS.online : RESULT_TIMEOUT_MS.solo);
    return () => window.clearTimeout(timeout);
  }, [attempt, phase, applied, online]);

  return {
    attempt,
    phase,
    result: applied ? current : null,
    start: (next: Attempt) => { setAttempt(next); setPhase('pending'); },
    settle: () => setPhase('done'),
    reset: () => { setAttempt(null); setPhase('pending'); },
  };
}

function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="relative mb-3 block">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
      <Input type="search" value={value} onChange={event => onChange(event.currentTarget.value)} placeholder="Buscar característica ou efeito" autoComplete="off" className="pl-10" />
    </label>
  );
}

function Pagination({ page, pageCount, onPageChange }: { page: number; pageCount: number; onPageChange: (next: number) => void }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="shop-flow__pages" aria-label="Páginas de características">
      <Button intent="ghost" size="small" onClick={() => onPageChange(Math.max(0, page - 1))} disabled={page === 0}>← Anterior</Button>
      <span className="shop-flow__pages-label">Página {page + 1}/{pageCount}</span>
      <Button intent="ghost" size="small" onClick={() => onPageChange(Math.min(pageCount - 1, page + 1))} disabled={page === pageCount - 1}>Próxima →</Button>
    </nav>
  );
}

/** A trait row: icon, name in the trait colour and its effect. As a button it picks the trait. */
function TraitRow({ trait, onPick, actionLabel }: { trait: CeremonyTrait; onPick?: () => void; actionLabel?: string }) {
  const tone = traitTone(trait.color);
  const body = (
    <>
      <TraitIcon trait={trait.key} fallback={trait.icon} size={44} />
      <span className="min-w-0 flex-1">
        <span className="shop-flow__trait-name">{trait.label}</span>
        <span className="shop-flow__trait-desc">{variantDescription(trait.key as ShopVariant)}</span>
      </span>
    </>
  );
  const style = { '--vc': tone } as CSSProperties;
  if (!onPick) return <div className="shop-flow__trait" style={style}>{body}</div>;
  return (
    <button type="button" className="shop-flow__trait shop-flow__trait--pick" style={style} onClick={onPick} aria-label={actionLabel}>
      {body}
    </button>
  );
}

/** Starters and bench, each card a button; `disabledReason` greys out the ones that can't be picked. */
function PlayerPicker({ players, ownStats, filter, disabledReason, onPick, footnote }: {
  players: Player[];
  ownStats: Record<string, CardStats>;
  filter?: (p: Player) => boolean;
  disabledReason: (p: Player) => string | null;
  onPick: (p: Player) => void;
  footnote?: ReactNode;
}) {
  const groups = [
    { title: 'Titulares', bench: false, list: players.slice(0, 11).filter(p => !filter || filter(p)) },
    { title: 'Banco / reservas', bench: true, list: players.slice(11).filter(p => !filter || filter(p)) },
  ];
  return (
    <div className="space-y-4">
      {groups.map(group => group.list.length === 0 ? null : (
        <section key={group.title} aria-label={group.title}>
          <h3 className="shop-flow__group" data-bench={group.bench || undefined}>{group.bench && <Armchair {...INLINE_ICON} />}{group.title}</h3>
          <div className="shop-flow__cards">
            {group.list.map(p => {
              const reason = disabledReason(p);
              const traits = getCardVariants(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  className="shop-flow__card"
                  onClick={() => { if (!reason) onPick(p); }}
                  aria-disabled={reason ? true : undefined}
                  aria-label={`${p.shortName}${traits.length ? ` — ${traits.map(t => t.label).join(' e ')}` : ''}${reason ? ` — ${reason}` : ''}`}
                  title={reason ?? undefined}
                >
                  <PlayerCard player={p} effectiveStats={ownStats[p.id]} compact lite showAlbumLevel />
                  {reason ? <span className="shop-flow__card-note">Limite atingido</span> : null}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {footnote ? <p className="shop-flow__note">{footnote}</p> : null}
    </div>
  );
}

/** Review step: card preview, the trait and the bill. */
function Review({ kind, player, stats, trait, points, cost }: {
  kind: CeremonyKind;
  player: Player;
  stats?: CardStats;
  trait: CeremonyTrait;
  points: number;
  cost: number;
}) {
  const preview = previewCard(player, trait.key, kind === 'add');
  return (
    <div className="shop-flow__review">
      <figure className="shop-flow__preview">
        <PlayerCard player={preview} effectiveStats={stats} scale={0.72} showAlbumLevel lite />
        <figcaption>{kind === 'add' ? 'Como a carta vai ficar' : 'Sem a característica'}</figcaption>
      </figure>
      <div className="min-w-0 space-y-3">
        <div>
          <p className="shop-flow__kicker">{kind === 'add' ? `Turbinar ${player.shortName}` : `Remover de ${player.shortName}`}</p>
          <TraitRow trait={trait} />
        </div>
        <ShopBill points={points} cost={cost} />
      </div>
    </div>
  );
}

function Result({ purchase, ownStats }: { purchase: ReturnType<typeof useTraitPurchase>; ownStats: Record<string, CardStats> }) {
  const { attempt, phase, result } = purchase;
  if (!attempt) return null;
  if (phase === 'error') {
    return (
      <div className="space-y-3">
        <StatusBanner tone="danger" title={attempt.kind === 'add' ? 'Não foi possível turbinar' : 'Não foi possível remover'}>
          A loja não confirmou a mudança e a carta continua como estava. Confira a conexão: se a resposta chegar, a animação começa sozinha.
        </StatusBanner>
        <div className="flex justify-center"><PlayerCard player={attempt.before} effectiveStats={attempt.beforeStats} scale={0.72} showAlbumLevel lite /></div>
      </div>
    );
  }
  if (phase === 'pending' || !result) {
    return (
      <div className="shop-flow__pending" role="status">
        <PlayerCard player={attempt.before} effectiveStats={attempt.beforeStats} scale={0.72} showAlbumLevel lite />
        <span><span className="ui-btn__loader" aria-hidden="true" /> {attempt.kind === 'add' ? 'Aplicando a característica…' : 'Removendo a característica…'}</span>
      </div>
    );
  }
  return (
    <VariantCeremony
      kind={attempt.kind}
      before={attempt.before}
      after={result}
      beforeStats={attempt.beforeStats}
      afterStats={ownStats[result.id]}
      trait={attempt.trait}
      onSettled={purchase.settle}
    />
  );
}

// ── Turbinar carta ────────────────────────────────────────────────────────────

export function TurbinarFlow({ title, players, ownStats, points, cost, online, onClose, initialView, onApply }: FlowProps & {
  initialView: 'catalog' | 'apply';
  onApply: (playerId: string, variant: ShopVariant) => void;
}) {
  const [view, setView] = useState(initialView);
  const [step, setStep] = useState<Step>('player');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [traitKey, setTraitKey] = useState<ShopVariant | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const purchase = useTraitPurchase(players, online);

  const player = players.find(p => p.id === playerId) ?? null;
  const q = normalizeVariantSearch(query);
  const pool = view === 'catalog' ? TURBINAR_VARIANTS : TURBINAR_VARIANTS.filter(v => !player || !(player as unknown as Record<string, unknown>)[v.key]);
  const filtered = pool.filter(v => !q || normalizeVariantSearch(`${v.label} ${variantDescription(v.key)} ${v.key}`).includes(q));
  const pageCount = Math.max(1, Math.ceil(filtered.length / VARIANTS_PER_PAGE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * VARIANTS_PER_PAGE, (safePage + 1) * VARIANTS_PER_PAGE);


  const confirm = () => {
    if (!player || !traitKey || points < cost) return;
    purchase.start({ kind: 'add', playerId: player.id, trait: traitInfo(traitKey), before: player, beforeStats: ownStats[player.id] });
    setStep('result');
    onApply(player.id, traitKey);
  };
  const restart = () => { purchase.reset(); setPlayerId(null); setTraitKey(null); setQuery(''); setPage(0); setStep('player'); };
  const retry = () => { purchase.reset(); setStep('review'); };

  const busy = step === 'result' && (purchase.phase === 'pending' || purchase.phase === 'playing');

  let body: ReactNode;
  let footer: ReactNode = null;
  if (view === 'catalog') {
    body = (
      <>
        <p className="shop-flow__lead">Todas as características especiais que o Turbinar pode aplicar. Cada carta tem uma; as <b>Únicas</b> podem ter duas.</p>
        <SearchField value={query} onChange={value => { setQuery(value); setPage(0); }} label="Buscar características especiais" />
        <div className="space-y-2">{visible.map(v => <TraitRow key={v.key} trait={traitInfo(v.key)} />)}</div>
        {visible.length === 0 ? <p className="shop-flow__empty">Nenhuma característica encontrada. Tente outro nome ou efeito.</p> : null}
        <Pagination page={safePage} pageCount={pageCount} onPageChange={setPage} />
      </>
    );
    footer = <Button intent="primary" block onClick={() => { setView('apply'); setQuery(''); setPage(0); }}>Escolher um jogador</Button>;
  } else if (step === 'player') {
    body = (
      <>
        <p className="shop-flow__lead">Escolha o jogador que vai receber a característica.</p>
        <PlayerPicker
          players={players}
          ownStats={ownStats}
          disabledReason={p => canAddVariant(p) ? null : 'já tem o máximo de características'}
          onPick={p => { setPlayerId(p.id); setQuery(''); setPage(0); setStep('trait'); }}
          footnote={<>Uma característica por carta; as <b>Únicas</b> podem ter <b>duas</b>.</>}
        />
      </>
    );
    footer = <Button intent="ghost" block onClick={() => { setView('catalog'); setQuery(''); setPage(0); }}>Ver todas as características</Button>;
  } else if (step === 'trait' && player) {
    body = (
      <>
        <div className="shop-flow__chosen">
          <PlayerCard player={player} effectiveStats={ownStats[player.id]} compact lite showAlbumLevel />
          <div className="min-w-0">
            <p className="shop-flow__kicker">Característica para</p>
            <p className="shop-flow__chosen-name">{player.shortName}</p>
          </div>
          <Button intent="ghost" size="small" className="ml-auto" onClick={() => setStep('player')}>Trocar jogador</Button>
        </div>
        <SearchField value={query} onChange={value => { setQuery(value); setPage(0); }} label={`Buscar característica para ${player.shortName}`} />
        <div className="space-y-2">
          {visible.map(v => (
            <TraitRow key={v.key} trait={traitInfo(v.key)} actionLabel={`Escolher ${v.label}`} onPick={() => { setTraitKey(v.key); setStep('review'); }} />
          ))}
        </div>
        {visible.length === 0 ? <p className="shop-flow__empty">Nenhuma característica disponível encontrada. Tente outro nome ou efeito.</p> : null}
        <Pagination page={safePage} pageCount={pageCount} onPageChange={setPage} />
      </>
    );
  } else if (step === 'review' && player && traitKey) {
    body = (
      <Review
        kind="add"
        player={player}
        stats={ownStats[player.id]}
        trait={traitInfo(traitKey)}
        points={points}
        cost={cost}
      />
    );
    footer = (
      <div className="shop-flow__actions">
        <Button intent="ghost" onClick={() => setStep('trait')}><ArrowLeft size={16} aria-hidden="true" /> Voltar</Button>
        <Button intent="primary" size="large" disabled={points < cost} onClick={confirm}>Turbinar · <CoinIcon />{cost}</Button>
      </div>
    );
  } else if (step === 'result') {
    body = <Result purchase={purchase} ownStats={ownStats} />;
    if (purchase.phase === 'done') {
      footer = (
        <div className="shop-flow__actions">
          <Button intent="ghost" onClick={restart}>Turbinar outra carta</Button>
          <Button intent="primary" onClick={onClose} autoFocus>Concluir</Button>
        </div>
      );
    } else if (purchase.phase === 'error') {
      footer = <div className="shop-flow__actions"><Button intent="ghost" onClick={onClose}>Fechar</Button><Button intent="primary" onClick={retry}>Tentar de novo</Button></div>;
    }
  }

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      className="flex max-h-[90vh] flex-col"
      title={title}
      subtitle={view === 'catalog' ? 'Catálogo de características especiais' : undefined}
      stickyTop={view === 'apply' ? (
        <div className="shop-flow__top">
          <ShopWallet points={points} cost={cost} />
        </div>
      ) : undefined}
      footer={footer}
    >
      <div className={cn('shop-flow', busy && 'shop-flow--busy')}>{body}</div>
    </GameModal>
  );
}

// ── Remover característica ────────────────────────────────────────────────────

export function RemoveVariantFlow({ title, players, ownStats, points, cost, online, onClose, onRemove }: FlowProps & {
  onRemove: (playerId: string, variantKey: VariantFlag) => void;
}) {
  const [step, setStep] = useState<Step>('player');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [traitKey, setTraitKey] = useState<string | null>(null);
  const purchase = useTraitPurchase(players, online);
  const player = players.find(p => p.id === playerId) ?? null;
  const anyWithTrait = players.some(hasVariant);


  const pick = (p: Player) => {
    const traits = getCardVariants(p);
    setPlayerId(p.id);
    // One trait: nothing to choose, straight to the review.
    if (traits.length === 1) { setTraitKey(traits[0].key); setStep('review'); }
    else { setTraitKey(null); setStep('trait'); }
  };
  const confirm = () => {
    if (!player || !traitKey || points < cost) return;
    purchase.start({ kind: 'remove', playerId: player.id, trait: traitInfo(traitKey), before: player, beforeStats: ownStats[player.id] });
    setStep('result');
    onRemove(player.id, traitKey as VariantFlag);
  };
  const back = () => setStep(player && getCardVariants(player).length > 1 ? 'trait' : 'player');
  const restart = () => { purchase.reset(); setPlayerId(null); setTraitKey(null); setStep('player'); };
  const retry = () => { purchase.reset(); setStep('review'); };

  const busy = step === 'result' && (purchase.phase === 'pending' || purchase.phase === 'playing');

  let body: ReactNode;
  let footer: ReactNode = null;
  if (!anyWithTrait && step !== 'result') {
    body = <p className="shop-flow__empty">Nenhum jogador do elenco tem característica especial para remover.</p>;
    footer = <Button intent="ghost" block onClick={onClose}>Fechar</Button>;
  } else if (step === 'player') {
    body = (
      <>
        <p className="shop-flow__lead">Escolha a carta. Depois de remover, você pode aplicar outra característica em Turbinar carta.</p>
        <PlayerPicker players={players} ownStats={ownStats} filter={hasVariant} disabledReason={() => null} onPick={pick} />
      </>
    );
  } else if (step === 'trait' && player) {
    body = (
      <>
        <div className="shop-flow__chosen">
          <PlayerCard player={player} effectiveStats={ownStats[player.id]} compact lite showAlbumLevel />
          <div className="min-w-0">
            <p className="shop-flow__kicker">Qual característica sai?</p>
            <p className="shop-flow__chosen-name">{player.shortName}</p>
          </div>
          <Button intent="ghost" size="small" className="ml-auto" onClick={() => setStep('player')}>Trocar jogador</Button>
        </div>
        <p className="shop-flow__lead">Esta Única tem duas características. Só a escolhida sai; a outra continua e volta a pintar o anel inteiro.</p>
        <div className="space-y-2">
          {getCardVariants(player).map(v => (
            <TraitRow key={v.key} trait={traitInfo(v.key)} actionLabel={`Remover ${v.label}`} onPick={() => { setTraitKey(v.key); setStep('review'); }} />
          ))}
        </div>
      </>
    );
  } else if (step === 'review' && player && traitKey) {
    body = <Review kind="remove" player={player} stats={ownStats[player.id]} trait={traitInfo(traitKey)} points={points} cost={cost} />;
    footer = (
      <div className="shop-flow__actions">
        <Button intent="ghost" onClick={back}><ArrowLeft size={16} aria-hidden="true" /> Voltar</Button>
        <Button intent="danger" size="large" disabled={points < cost} onClick={confirm}>Remover · <CoinIcon />{cost}</Button>
      </div>
    );
  } else if (step === 'result') {
    body = <Result purchase={purchase} ownStats={ownStats} />;
    if (purchase.phase === 'done') {
      footer = (
        <div className="shop-flow__actions">
          {players.some(hasVariant) ? <Button intent="ghost" onClick={restart}>Remover outra</Button> : null}
          <Button intent="primary" onClick={onClose} autoFocus>Concluir</Button>
        </div>
      );
    } else if (purchase.phase === 'error') {
      footer = <div className="shop-flow__actions"><Button intent="ghost" onClick={onClose}>Fechar</Button><Button intent="primary" onClick={retry}>Tentar de novo</Button></div>;
    }
  }

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      className="flex max-h-[90vh] flex-col"
      title={title}
      stickyTop={anyWithTrait ? (
        <div className="shop-flow__top">
          <ShopWallet points={points} cost={cost} />
        </div>
      ) : undefined}
      footer={footer}
    >
      <div className={cn('shop-flow', busy && 'shop-flow--busy')}>{body}</div>
    </GameModal>
  );
}
