// UCL Immortals — the other shop items in the same pattern as Turbinar/Remover: the balance
// in the sticky strip, a review with the bill inside the modal (no stacked confirmation), and the
// actions in the footer. The purchase itself is still the reducer's/server's call.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, RefreshCw, Search } from 'lucide-react';
import type { Coach, Player } from '@shared/game/gameData';
import { getPositionGroup, POS_PT } from '@shared/game/gameData';
import { SCOUT_MIN_OVERALL } from '@shared/game/gameEngine';
import { SCOUT_POSITIONS } from '@shared/game/seatRules';
import { PLAYER_PACK_META, PLAYER_PACK_RARITIES, type PlayerPackRarity } from '@shared/game/shop';
import { Button, Chip, EmptyState, GameModal, Input, ModalActions, StatusBanner } from '../../design-system';
import { useAlbumLevel } from '../../contexts/AlbumContext';
import { coachBaseDescription, coachPrimeDefinition } from '../../lib/coachPrime';
import CoinIcon from './CoinIcon';
import { albumFrameReachPx } from './AlbumLevelFrame';
import PlayerCard from './PlayerCard';
import SecondaryBadges from './SecondaryBadges';
import { ShopBill, ShopTop } from './ShopFlowParts';

const OFFER_CARD_SCALE = 0.82;
const OFFER_CARD_FRAME_ROOM = albumFrameReachPx(200 * OFFER_CARD_SCALE, 324 * OFFER_CARD_SCALE);
// The position chips stand half outside the right edge (about 18px); the cell must leave room or its paint containment cuts the tip.
const BADGE_ROOM = 20;
/** Online, the paid scout offer arrives with the next state; past this, show an error. */
const SCOUT_TIMEOUT_MS = 10_000;

interface BaseProps {
  title: ReactNode;
  points: number;
  onClose: () => void;
}

function Modal({ title, onClose, top, footer, children }: { title: ReactNode; onClose: () => void; top?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <GameModal open onOpenChange={next => { if (!next) onClose(); }} size="wide" title={title} stickyTop={top} footer={footer}>
      <div className="shop-flow">{children}</div>
    </GameModal>
  );
}

export function OfferPlayerCard({ player }: { player: Player }) {
  const albumLevel = useAlbumLevel(player.id);
  return (
    <div style={{ padding: `${OFFER_CARD_FRAME_ROOM.top}px ${Math.max(OFFER_CARD_FRAME_ROOM.right, BADGE_ROOM)}px ${OFFER_CARD_FRAME_ROOM.bottom}px ${Math.max(OFFER_CARD_FRAME_ROOM.left, BADGE_ROOM)}px` }}>
      <div className="relative flex w-fit">
        <PlayerCard player={player} lite scale={OFFER_CARD_SCALE} albumLevel={albumLevel} />
        <SecondaryBadges player={player} scale={OFFER_CARD_SCALE} />
      </div>
    </div>
  );
}

/** Sealed pack artwork per rarity (public/packs), portrait 0.53:1. */
export function PackArt({ rarity, height, className }: { rarity: PlayerPackRarity; height: number; className?: string }) {
  const width = Math.round(height * 0.53);
  return (
    <img
      src={`/packs/${rarity}.webp`}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={width}
      height={height}
      className={['pointer-events-none shrink-0 select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]', className].filter(Boolean).join(' ')}
      style={{ width, height }}
    />
  );
}

// ── Trocar treinador ──────────────────────────────────────────────────────────

function CoachRow({ coach }: { coach: Coach }) {
  return (
    <>
      {coach.photoUrl ? <img src={coach.photoUrl} alt="" className="shop-flow__coach-photo" /> : null}
      <span className="min-w-0 flex-1">
        <span className="shop-flow__option-title">{coach.name}</span>
        <span className="shop-flow__option-accent">{coach.philosophy}</span>
        <span className="shop-flow__option-desc">{coachBaseDescription(coach).join(' ')}</span>
        <span className="shop-flow__option-desc shop-flow__option-desc--prime"><b>{coach.specialAbilityName}:</b> {coachPrimeDefinition(coach).normal}</span>
      </span>
    </>
  );
}

export function CoachFlow({ title, points, cost, coaches, onConfirm, onClose }: BaseProps & {
  cost: number;
  coaches: Coach[];
  onConfirm: (coachId: string) => void;
}) {
  const [coachId, setCoachId] = useState<string | null>(null);
  const coach = coaches.find(c => c.id === coachId) ?? null;
  const top = <ShopTop points={points} cost={cost} />;

  if (!coach) {
    return (
      <Modal title={title} onClose={onClose} top={top}>
        <p className="shop-flow__lead">Escolha o novo treinador. A filosofia e o Prime do atual ficam guardados com ele.</p>
        <div className="space-y-2">
          {coaches.map(c => (
            <button key={c.id} type="button" className="shop-flow__option shop-flow__option--pick" onClick={() => setCoachId(c.id)}>
              <CoachRow coach={c} />
            </button>
          ))}
        </div>
      </Modal>
    );
  }
  return (
    <Modal
      title={title}
      onClose={onClose}
      top={top}
      footer={(
        <ModalActions>
          <Button intent="ghost" onClick={() => setCoachId(null)}><ArrowLeft size={16} aria-hidden="true" /> Voltar</Button>
          <Button intent="primary" size="large" disabled={points < cost} onClick={() => { onConfirm(coach.id); onClose(); }}>Trocar · <CoinIcon />{cost}</Button>
        </ModalActions>
      )}
    >
      <div className="space-y-3">
        <p className="shop-flow__kicker">Novo treinador</p>
        <div className="shop-flow__option"><CoachRow coach={coach} /></div>
        <ShopBill points={points} cost={cost} />
      </div>
    </Modal>
  );
}

// ── Caça-Talentos ─────────────────────────────────────────────────────────────

export function ScoutFlow({ title, points, cost, options, availablePositions, onOpen, onPick, onClose }: BaseProps & {
  cost: number;
  /** The paid offer waiting for a pick (from state); null before paying. */
  options: Player[] | null;
  availablePositions?: readonly string[];
  onOpen: (position: string) => void;
  onPick: (player: Player) => void;
}) {
  const [position, setPosition] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!opening || options) return;
    const timeout = window.setTimeout(() => setFailed(true), SCOUT_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [opening, options]);

  if (options) {
    return (
      <Modal title={title} onClose={onClose} top={<ShopTop points={points} />}>
        <p className="shop-flow__lead">Pacote pago. Escolha <b>1</b> jogador para entrar no seu banco.</p>
        <div className="shop-flow__cards">
          {options.map(option => (
            <button key={option.id} type="button" className="shop-flow__card pr-4" aria-label={`Contratar ${option.shortName}`} onClick={() => { onPick(option); onClose(); }}>
              <div className="relative">
                <PlayerCard player={option} compact lite />
                <SecondaryBadges player={option} compact />
              </div>
            </button>
          ))}
        </div>
      </Modal>
    );
  }
  const top = <ShopTop points={points} cost={cost} />;
  if (opening) {
    return (
      <Modal title={title} onClose={onClose} top={top} footer={failed ? <ModalActions><Button intent="ghost" onClick={onClose}>Fechar</Button></ModalActions> : undefined}>
        {failed
          ? <StatusBanner tone="danger" title="Não foi possível abrir">A loja não confirmou a compra. Confira a disponibilidade e a conexão antes de tentar novamente.</StatusBanner>
          : <div className="shop-flow__pending" role="status"><span><span className="ui-btn__loader" aria-hidden="true" /> Procurando jogadores…</span></div>}
      </Modal>
    );
  }
  if (!position) {
    return (
      <Modal title={title} onClose={onClose} top={top}>
        <p className="shop-flow__lead">Qual posição você precisa reforçar?</p>
        {availablePositions && availablePositions.length === 0 ? <StatusBanner tone="warning" title="Sem jogadores disponíveis">Nenhuma posição tem cartas elegíveis com as regras atuais.</StatusBanner> : null}
        <div className="shop-flow__positions">
          {SCOUT_POSITIONS.map(pos => (
            <button key={pos} type="button" className="shop-flow__position" disabled={!!availablePositions && !availablePositions.includes(pos)} onClick={() => setPosition(pos)}>{POS_PT[pos] ?? pos}</button>
          ))}
        </div>
      </Modal>
    );
  }
  return (
    <Modal
      title={title}
      onClose={onClose}
      top={top}
      footer={(
        <ModalActions>
          <Button intent="ghost" onClick={() => setPosition(null)}><ArrowLeft size={16} aria-hidden="true" /> Voltar</Button>
          <Button intent="primary" size="large" disabled={points < cost} onClick={() => { setOpening(true); onOpen(position); }}>Abrir · <CoinIcon />{cost}</Button>
        </ModalActions>
      )}
    >
      <div className="space-y-3">
        <p className="shop-flow__kicker">Caça-Talentos</p>
        <div className="shop-flow__option">
          <span className="min-w-0 flex-1">
            <span className="shop-flow__option-title">{POS_PT[position] ?? position}</span>
            <span className="shop-flow__option-desc">Até 4 jogadores com overall {SCOUT_MIN_OVERALL}+ nesta posição principal. Você escolhe 1.</span>
          </span>
        </div>
        <ShopBill points={points} cost={cost} />
      </div>
    </Modal>
  );
}

// ── Pacotes de jogador ────────────────────────────────────────────────────────

export function PlayerPacksFlow({ title, points, onClose, packCost, offerFor, poolFor, rerollAvailable, ownedIds, rerollCost, rerollPending, onReroll, onOpen }: BaseProps & {
  packCost: (rarity: PlayerPackRarity) => number;
  /** The round's offer (up to 4 cards) for a rarity. */
  offerFor: (rarity: PlayerPackRarity) => Player[];
  /** Every card a reroll could bring for a rarity. */
  poolFor: (rarity: PlayerPackRarity) => Player[];
  rerollAvailable?: (rarity: PlayerPackRarity) => boolean;
  ownedIds: string[];
  rerollCost: number;
  rerollPending: boolean;
  onReroll: (rarity: PlayerPackRarity) => void;
  onOpen: (rarity: PlayerPackRarity) => void;
}) {
  const [rarity, setRarity] = useState<PlayerPackRarity | null>(null);

  if (!rarity) {
    return (
      <Modal title={title} onClose={onClose} top={<ShopTop points={points} />}>
        <p className="shop-flow__lead">Cada oferta mostra até <b>4 cartas</b> e muda na próxima rodada. A carta revelada entra no banco.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PLAYER_PACK_RARITIES.filter(r => r !== 'unique').map(r => {
            const meta = PLAYER_PACK_META[r];
            const cards = offerFor(r);
            const available = cards.filter(card => !ownedIds.includes(card.id)).length;
            return (
              <button key={r} type="button" className="shop-flow__pack" style={{ '--pc': meta.color } as React.CSSProperties} onClick={() => setRarity(r)}>
                <PackArt rarity={r} height={112} className="shop-flow__pack-art" />
                <span className="flex min-w-0 flex-1 flex-col self-stretch py-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="shop-flow__pack-name">Pacote {meta.label}</span>
                    <span className="shop-flow__pack-cost"><CoinIcon />{packCost(r)}</span>
                  </span>
                  <span className="shop-flow__option-desc">{meta.description}</span>
                  <span className="shop-flow__pack-count">{cards.length}/4 na oferta · {available} disponíveis</span>
                </span>
              </button>
            );
          })}
        </div>
      </Modal>
    );
  }

  const meta = PLAYER_PACK_META[rarity];
  const cost = packCost(rarity);
  const cards = offerFor(rarity);
  const offerIds = cards.map(card => card.id);
  const available = cards.filter(card => !ownedIds.includes(card.id));
  const canReroll = rerollAvailable ? rerollAvailable(rarity) : poolFor(rarity).some(card => !ownedIds.includes(card.id) && !offerIds.includes(card.id));
  return (
    <Modal
      title={title}
      onClose={onClose}
      top={<ShopTop points={points} cost={cost} />}
      footer={(
        <ModalActions>
          <Button intent="ghost" onClick={() => setRarity(null)}><ArrowLeft size={16} aria-hidden="true" /> Raridades</Button>
          <Button intent="primary" size="large" disabled={points < cost || available.length === 0} onClick={() => onOpen(rarity)}>Abrir pacote · <CoinIcon />{cost}</Button>
        </ModalActions>
      )}
    >
      <div className="space-y-4">
        <div className="shop-flow__pack-head" style={{ '--pc': meta.color } as React.CSSProperties}>
          <PackArt rarity={rarity} height={84} />
          <div className="min-w-0">
            <p className="shop-flow__pack-name shop-flow__pack-name--lg">Pacote {meta.label}</p>
            <p className="shop-flow__note">Oferta da rodada · uma das cartas disponíveis será revelada</p>
          </div>
        </div>

        <div className="shop-flow__reroll">
          <p className="shop-flow__note">
            {canReroll
              ? points < rerollCost ? `Faltam ${rerollCost - points} créditos para renovar as opções.` : 'Não gostou das cartas? Gere novas opções desta raridade.'
              : 'Não há outras cartas desta raridade para renovar.'}
          </p>
          <Button intent="secondary" size="small" loading={rerollPending} disabled={!canReroll || points < rerollCost} onClick={() => onReroll(rarity)}>
            <RefreshCw size={14} aria-hidden="true" /> Renovar · <CoinIcon />{rerollCost}
          </Button>
        </div>

        {cards.length > 0 ? (
          <div className="shop-flow__offer">
            {cards.map(card => {
              const owned = ownedIds.includes(card.id);
              return (
                <div key={card.id} className="shop-flow__offer-card" data-owned={owned || undefined}>
                  <OfferPlayerCard player={card} />
                  <span className="shop-flow__tag">{owned ? 'Já possui' : 'Disponível'}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="shop-flow__empty">
            {rarity === 'unique' && poolFor('unique').length === 0
              ? 'Você ainda não tem Únicas. Só as Únicas da sua coleção entram aqui: ganhe nos banners, nos eventos e nos pacotes do Álbum.'
              : 'Nenhuma carta disponível nesta oferta.'}
          </p>
        )}

        {cards.length > 0 && available.length === 0
          ? <StatusBanner tone="warning" title="Nada novo nesta oferta">Você já possui todas as cartas dela. Renove as opções ou escolha outra raridade.</StatusBanner>
          : <ShopBill points={points} cost={cost} />}
      </div>
    </Modal>
  );
}

/** "Escolher Única": any Única the account owns. Search and a position filter keep a big collection easy to scan, and cards show a page at a time. */
const UNIQUE_PAGE_SIZE = 8;
const UNIQUE_SEARCH_FROM = 9;
const UNIQUE_GROUPS = [
  { key: 'GK', label: 'Goleiros' },
  { key: 'DEF', label: 'Defesa' },
  { key: 'MID', label: 'Meio' },
  { key: 'ATT', label: 'Ataque' },
] as const;
type UniqueGroup = typeof UNIQUE_GROUPS[number]['key'];
const foldText = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function UniqueChoiceFlow({ title, points, cost, uniques, ownedIds, onChoose, onClose }: BaseProps & {
  cost: number;
  /** Every Única the account owns that the competition allows (already in the squad or not). */
  uniques: Player[];
  ownedIds: string[];
  onChoose: (cardId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<UniqueGroup | 'all'>('all');
  const [shown, setShown] = useState(UNIQUE_PAGE_SIZE);
  const available = useMemo(
    () => uniques.filter(card => !ownedIds.includes(card.id)).sort((a, b) => b.overall - a.overall || a.shortName.localeCompare(b.shortName)),
    [uniques, ownedIds],
  );
  const inSquad = uniques.length - available.length;
  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const card of available) {
      const key = getPositionGroup(card.position);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [available]);
  const filtered = useMemo(() => {
    const needle = foldText(query.trim());
    return available.filter(card => (group === 'all' || getPositionGroup(card.position) === group)
      && (!needle || foldText(`${card.shortName} ${card.fullName} ${card.club} ${card.nation}`).includes(needle)));
  }, [available, group, query]);
  const chosen = available.find(card => card.id === selected) ?? null;
  const visible = filtered.slice(0, shown);
  const searchable = available.length >= UNIQUE_SEARCH_FROM;
  // A card that left the list (it was bought) drops the selection.
  useEffect(() => { if (selected && !available.some(card => card.id === selected)) setSelected(null); }, [selected, available]);
  const resetPage = () => setShown(UNIQUE_PAGE_SIZE);

  return (
    <Modal
      title={title}
      onClose={onClose}
      top={<ShopTop points={points} cost={cost} />}
      footer={(
        <ModalActions>
          <Button intent="primary" size="large" disabled={!chosen || points < cost} onClick={() => chosen && onChoose(chosen.id)}>
            {chosen ? `Contratar ${chosen.shortName}` : 'Escolha uma Única'} · <CoinIcon />{cost}
          </Button>
        </ModalActions>
      )}
    >
      <div className="space-y-4">
        {uniques.length === 0 ? (
          <p className="shop-flow__empty">Você ainda não tem Únicas. Só as Únicas da sua coleção aparecem aqui: ganhe nos banners, nos eventos e nos pacotes do Álbum.</p>
        ) : available.length === 0 ? (
          <p className="shop-flow__empty">Todas as suas Únicas já estão no elenco. Quando você ganhar outra, ela aparece aqui.</p>
        ) : (
          <>
            <p className="shop-flow__lead">
              Escolha <b>qualquer Única</b> da sua coleção. A carta contratada entra no banco.
              <span className="mt-1 block text-xs text-[var(--ui-text-muted)]">{available.length} {available.length === 1 ? 'disponível' : 'disponíveis'}{inSquad > 0 ? ` · ${inSquad} já no elenco` : ''}</span>
            </p>

            {searchable ? (
              <div className="space-y-2.5">
                <label className="relative block">
                  <span className="sr-only">Buscar Única por nome, clube ou país</span>
                  <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-[var(--ui-text-faint)]" />
                  <Input className="pl-9" value={query} onChange={event => { setQuery(event.target.value); resetPage(); }} placeholder="Buscar por nome, clube ou país" />
                </label>
                <div role="group" aria-label="Filtrar por posição" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [&>*]:shrink-0">
                  <Chip selected={group === 'all'} onClick={() => { setGroup('all'); resetPage(); }}>Todas <span className="tabular-nums opacity-70">{available.length}</span></Chip>
                  {UNIQUE_GROUPS.filter(item => groupCounts[item.key]).map(item => (
                    <Chip key={item.key} selected={group === item.key} onClick={() => { setGroup(item.key); resetPage(); }}>
                      {item.label} <span className="tabular-nums opacity-70">{groupCounts[item.key]}</span>
                    </Chip>
                  ))}
                </div>
              </div>
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState title="Nenhuma Única encontrada" description="Tente outro nome ou outra posição." />
            ) : (
              <div className="shop-flow__offer">
                {visible.map(card => {
                  const picked = card.id === selected;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      aria-pressed={picked}
                      aria-label={`${card.shortName}, ${card.overall}, ${POS_PT[card.position] ?? card.position}${picked ? ', escolhida' : ''}`}
                      onClick={() => setSelected(picked ? null : card.id)}
                      className="shop-flow__offer-card shop-flow__unique-card"
                      data-picked={picked || undefined}
                    >
                      <OfferPlayerCard player={card} />
                      <span className="shop-flow__tag">{picked ? 'Escolhida' : 'Toque para escolher'}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {filtered.length > shown ? (
              <Button intent="secondary" className="min-h-11 w-full" onClick={() => setShown(count => count + UNIQUE_PAGE_SIZE)}>
                Ver mais Únicas <span className="tabular-nums opacity-70">({filtered.length - shown})</span>
              </Button>
            ) : null}

            {chosen ? <ShopBill points={points} cost={cost} /> : null}
          </>
        )}
      </div>
    </Modal>
  );
}
