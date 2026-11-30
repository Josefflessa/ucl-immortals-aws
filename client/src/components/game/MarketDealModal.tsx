// UCL Immortals — the market's review modal, in the shop pattern: card preview, what the deal is,
// the bill and the action with its price in the footer. Sell (to the bank), buy (a room listing)
// and list (set a price) share it. Presentation only: the parent sends the action and the
// reducer/server decides it.
import { useState } from 'react';
import type { Player } from '@shared/game/gameData';
import { Button, Chip, Field, GameModal, Input, ModalActions } from '../../design-system';
import CoinIcon from './CoinIcon';
import PlayerCard, { type PlayerCardStats } from './PlayerCard';
import { albumFrameReachPx } from './AlbumLevelFrame';
import SecondaryBadges from './SecondaryBadges';
import { ShopBill, ShopTop } from './ShopFlowParts';
import { sellValue } from '@shared/game/shop';

export type MarketDeal =
  | { kind: 'sell'; player: Player; stats?: PlayerCardStats; value: number }
  | { kind: 'buy'; player: Player; stats?: PlayerCardStats; price: number; sellerName: string }
  | { kind: 'list'; player: Player; stats?: PlayerCardStats; minPrice: number };

/** Room the album frame needs around the preview card, so it never touches the text below or beside it. */
const PREVIEW_REACH = albumFrameReachPx(200 * 0.72, 324 * 0.72);

const TITLES: Record<MarketDeal['kind'], string> = { sell: 'Vender jogador', buy: 'Comprar jogador', list: 'Anunciar jogador' };

export default function MarketDealModal({ deal, points, onClose, onConfirm }: {
  deal: MarketDeal;
  points: number;
  onClose: () => void;
  /** For `list`, receives the price. */
  onConfirm: (price?: number) => void;
}) {
  const [priceText, setPriceText] = useState(() => (deal.kind === 'list' ? String(deal.minPrice) : ''));
  const price = Math.floor(Number(priceText) || 0);
  const priceError = deal.kind === 'list' && price < deal.minPrice ? `O preço mínimo é ${deal.minPrice}.` : undefined;

  let body;
  let action;
  if (deal.kind === 'sell') {
    body = (
      <>
        <p className="shop-flow__note">A banca paga um valor fixo pela raridade. A venda é permanente.</p>
        <ShopBill points={points} gain={deal.value} />
      </>
    );
    action = <Button intent="danger" size="large" onClick={() => { onConfirm(); onClose(); }}>Vender · <CoinIcon />{deal.value}</Button>;
  } else if (deal.kind === 'buy') {
    body = (
      <>
        <p className="shop-flow__note">Anunciado por <b>{deal.sellerName}</b>. O jogador entra no seu banco.</p>
        <ShopBill points={points} cost={deal.price} />
      </>
    );
    action = <Button intent="primary" size="large" disabled={points < deal.price} onClick={() => { onConfirm(); onClose(); }}>Comprar · <CoinIcon />{deal.price}</Button>;
  } else {
    const presets = [deal.minPrice, Math.round(deal.minPrice * 1.5), deal.minPrice * 2];
    body = (
      <>
        <p className="shop-flow__note">O jogador sai do seu elenco enquanto estiver anunciado. Você pode cancelar o anúncio depois.</p>
        <Field label="Preço" htmlFor="market-price" hint={`Mínimo: ${deal.minPrice} créditos.`} error={priceError}>
          <Input id="market-price" type="number" inputMode="numeric" min={deal.minPrice} value={priceText} onChange={event => setPriceText(event.currentTarget.value)} />
        </Field>
        <div className="shop-flow__chips" aria-label="Sugestões de preço">
          {presets.map(value => (
            <Chip key={value} selected={price === value} onClick={() => setPriceText(String(value))}><CoinIcon />{value}</Chip>
          ))}
        </div>
      </>
    );
    action = <Button intent="primary" size="large" disabled={!!priceError} onClick={() => { onConfirm(price); onClose(); }}>Anunciar · <CoinIcon />{price}</Button>;
  }

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      title={TITLES[deal.kind]}
      stickyTop={<ShopTop points={points} cost={deal.kind === 'buy' ? deal.price : null} />}
      footer={<ModalActions><Button intent="ghost" onClick={onClose}>Cancelar</Button>{action}</ModalActions>}
    >
      <div className="shop-flow">
        <div className="shop-flow__review">
          <figure className="shop-flow__preview">
            <div className="relative flex w-fit" style={{ margin: `${PREVIEW_REACH.top}px ${PREVIEW_REACH.right}px ${PREVIEW_REACH.bottom}px ${PREVIEW_REACH.left}px` }}>
              <PlayerCard player={deal.player} effectiveStats={deal.stats} scale={0.72} showAlbumLevel={deal.kind !== 'buy'} lite />
              {/* Only on a card you do not own yet; selling or listing your own player needs no chips. */}
              {deal.kind === 'buy' && <SecondaryBadges player={deal.player} scale={0.72} />}
            </div>
          </figure>
          <div className="min-w-0 space-y-3">
            <p className="shop-flow__kicker">{deal.kind === 'sell' ? 'Vender para a banca' : deal.kind === 'buy' ? 'Mercado da sala' : 'Anunciar para a sala'}</p>
            <p className="shop-flow__chosen-name">{deal.player.shortName}</p>
            {body}
          </div>
        </div>
      </div>
    </GameModal>
  );
}

/** Review of a sale of several reserves to the bank: the cards that go, what each pays and the bill of the lot. */
export function MarketBatchSellModal({ players, stats, points, onClose, onConfirm }: {
  players: Player[];
  stats?: Record<string, PlayerCardStats | undefined>;
  points: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const total = players.reduce((sum, player) => sum + sellValue(player.rarity), 0);
  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      tone="danger"
      title="Vender reservas"
      subtitle={<><b>{players.length}</b> selecionadas</>}
      stickyTop={<ShopTop points={points} />}
      footer={<ModalActions><Button intent="ghost" onClick={onClose}>Cancelar</Button><Button intent="primary" size="large" onClick={onConfirm}>Vender · <CoinIcon />{total}</Button></ModalActions>}
    >
      <div className="shop-flow flex flex-col gap-5">
        <ul className="shop-flow__batch-cards">
          {players.map(player => (
            <li key={player.id}>
              <PlayerCard player={player} effectiveStats={stats?.[player.id]} scale={0.46} showAlbumLevel lite />
              <span className="shop-flow__pick-value"><CoinIcon />{sellValue(player.rarity)}</span>
            </li>
          ))}
        </ul>
        <ShopBill points={points} gain={total} />
      </div>
    </GameModal>
  );
}
