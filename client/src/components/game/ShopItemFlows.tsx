// UCL Immortals — the other shop items in the same pattern as Turbinar/Remover: the balance
// in the sticky strip, a review with the bill inside the modal (no stacked confirmation), and the
// actions in the footer. The purchase itself is still the reducer's/server's call.
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import type { Coach, Player } from '@shared/game/gameData';
import { POS_PT } from '@shared/game/gameData';
import { SCOUT_MIN_OVERALL } from '@shared/game/gameEngine';
import { PLAYER_PACK_META, PLAYER_PACK_RARITIES, type PlayerPackRarity } from '@shared/game/shop';
import { Button, GameModal, ModalActions, StatusBanner } from '../../design-system';
import { useAlbumLevel } from '../../contexts/AlbumContext';
import { coachBaseDescription, coachPrimeDefinition } from '../../lib/coachPrime';
import CoinIcon from './CoinIcon';
import { albumFrameReachPx } from './AlbumLevelFrame';
import PlayerCard from './PlayerCard';
import { ShopBill, ShopTop } from './ShopFlowParts';

const SCOUT_POSITIONS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
const OFFER_CARD_SCALE = 0.82;
const OFFER_CARD_FRAME_ROOM = albumFrameReachPx(200 * OFFER_CARD_SCALE, 324 * OFFER_CARD_SCALE);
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

function OfferPlayerCard({ player }: { player: Player }) {
  const albumLevel = useAlbumLevel(player.id);
  return (
    <div style={{ padding: `${OFFER_CARD_FRAME_ROOM.top}px ${OFFER_CARD_FRAME_ROOM.right}px ${OFFER_CARD_FRAME_ROOM.bottom}px ${OFFER_CARD_FRAME_ROOM.left}px` }}>
      <PlayerCard player={player} lite scale={OFFER_CARD_SCALE} albumLevel={albumLevel} />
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

export function ScoutFlow({ title, points, cost, options, onOpen, onPick, onClose }: BaseProps & {
  cost: number;
  /** The paid offer waiting for a pick (from state); null before paying. */
  options: Player[] | null;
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
            <button key={option.id} type="button" className="shop-flow__card" aria-label={`Contratar ${option.shortName}`} onClick={() => { onPick(option); onClose(); }}>
              <PlayerCard player={option} compact lite />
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
          ? <StatusBanner tone="danger" title="Não foi possível abrir">A loja não confirmou a compra. Confira a conexão e tente de novo.</StatusBanner>
          : <div className="shop-flow__pending" role="status"><span><span className="ui-btn__loader" aria-hidden="true" /> Procurando jogadores…</span></div>}
      </Modal>
    );
  }
  if (!position) {
    return (
      <Modal title={title} onClose={onClose} top={top}>
        <p className="shop-flow__lead">Qual posição você precisa reforçar?</p>
        <div className="shop-flow__positions">
          {SCOUT_POSITIONS.map(pos => (
            <button key={pos} type="button" className="shop-flow__position" onClick={() => setPosition(pos)}>{POS_PT[pos] ?? pos}</button>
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

export function PlayerPacksFlow({ title, points, onClose, packCost, offerFor, poolFor, ownedIds, rerollCost, rerollPending, onReroll, onOpen }: BaseProps & {
  packCost: (rarity: PlayerPackRarity) => number;
  /** The round's offer (up to 4 cards) for a rarity. */
  offerFor: (rarity: PlayerPackRarity) => Player[];
  /** Every card a reroll could bring for a rarity. */
  poolFor: (rarity: PlayerPackRarity) => Player[];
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
        <p className="shop-flow__lead">Cada oferta mostra <b>4 cartas</b> e muda na próxima rodada. A carta revelada entra no banco.</p>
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
  const canReroll = poolFor(rarity).some(card => !ownedIds.includes(card.id) && !offerIds.includes(card.id));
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

/** "Escolher Única": the round's offer of up to 4 Únicas the account owns. The player picks one, nothing is drawn. */
export function UniqueChoiceFlow({ title, points, cost, offer, poolSize, ownedIds, rerollCost, rerollPending, canReroll, onReroll, onChoose, onClose }: BaseProps & {
  cost: number;
  offer: Player[];
  /** How many Únicas the account owns in total (0 means it still has none). */
  poolSize: number;
  ownedIds: string[];
  rerollCost: number;
  rerollPending: boolean;
  canReroll: boolean;
  onReroll: () => void;
  onChoose: (cardId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const available = offer.filter(card => !ownedIds.includes(card.id));
  const chosen = available.find(card => card.id === selected) ?? null;
  // A new offer drops a selection that is no longer in it.
  useEffect(() => { if (selected && !available.some(card => card.id === selected)) setSelected(null); }, [selected, available]);
  const empty = poolSize === 0
    ? 'Você ainda não tem Únicas. Só as Únicas da sua coleção aparecem aqui: ganhe nos banners, nos eventos e nos pacotes do Álbum.'
    : 'Todas as suas Únicas já estão no elenco. Quando você ganhar outra, ela aparece aqui.';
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
        <p className="shop-flow__lead">Escolha <b>1 de até 4 Únicas</b> da sua coleção. A oferta muda na próxima rodada e a carta contratada entra no banco.</p>

        {offer.length > 0 ? (
          <div className="shop-flow__offer">
            {offer.map(card => {
              const owned = ownedIds.includes(card.id);
              const picked = card.id === selected;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={owned}
                  aria-pressed={picked}
                  aria-label={`${card.shortName}${owned ? ', já está no elenco' : picked ? ', escolhida' : ''}`}
                  onClick={() => setSelected(picked ? null : card.id)}
                  className="shop-flow__offer-card"
                  data-owned={owned || undefined}
                  data-picked={picked || undefined}
                  style={picked ? { outline: '2px solid var(--ui-brand-strong)', outlineOffset: 2, borderRadius: 14 } : undefined}
                >
                  <OfferPlayerCard player={card} />
                  <span className="shop-flow__tag">{owned ? 'Já no elenco' : picked ? 'Escolhida' : 'Toque para escolher'}</span>
                </button>
              );
            })}
          </div>
        ) : <p className="shop-flow__empty">{empty}</p>}

        {offer.length > 0 ? (
          <div className="shop-flow__reroll">
            <p className="shop-flow__note">
              {canReroll
                ? points < rerollCost ? `Faltam ${rerollCost - points} créditos para renovar a oferta.` : 'Quer ver outras Únicas da sua coleção? Renove a oferta.'
                : 'Você não tem outras Únicas para renovar a oferta.'}
            </p>
            <Button intent="secondary" size="small" loading={rerollPending} disabled={!canReroll || points < rerollCost} onClick={onReroll}>
              <RefreshCw size={14} aria-hidden="true" /> Renovar · <CoinIcon />{rerollCost}
            </Button>
          </div>
        ) : null}

        {chosen ? <ShopBill points={points} cost={cost} /> : null}
      </div>
    </Modal>
  );
}
