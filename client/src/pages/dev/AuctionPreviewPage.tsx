import { useCallback, useEffect, useMemo, useState } from 'react';
import { PLAYERS } from '@shared/game/gameData';
import { applyAuctionBid, applyAuctionPass, applyAuctionSwap, auctionMaxBidFor, canBidOnLot, createAuctionState, nextRequiredBid, openNextAuctionLot, settleAuctionLot, type AuctionState } from '@shared/game/auction';
import { playSound } from '../../audio/uiSound';
import AuctionBoard from '../../components/game/AuctionBoard';
import { AccountProvider } from '../../contexts/AccountContext';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { initialState } from '../../contexts/game/state';

// O controle de sair da competição lê o jogo: aqui um estado vazio, e qualquer ação só vai para o console.
const GAME = new Proxy({ state: initialState, dispatch: () => undefined }, { get: (target, key: string) => (key in target ? target[key as keyof typeof target] : () => undefined) }) as unknown as GameContextType;

const PARTICIPANTS = [
  { id: 'me', name: 'Jose', crestId: 'real-madrid', formationId: '4-3-3' },
  { id: 'bot-1', name: 'Rafael', crestId: 'barcelona', formationId: '4-3-3' },
  { id: 'bot-2', name: 'Lucas', crestId: 'bayern-munich', formationId: '4-4-2' },
  { id: 'bot-3', name: 'Thiago', crestId: 'manchester-city', formationId: '4-2-3-1' },
];

export default function AuctionPreviewPage() {
  const pool = useMemo(() => PLAYERS.filter(p => p.overall >= 82), []);
  const init = useCallback(() => openNextAuctionLot(createAuctionState(PARTICIPANTS, 13, 1000), pool, Date.now()), [pool]);
  const [state, setState] = useState<AuctionState>(init);

  const commit = useCallback((res: ReturnType<typeof applyAuctionBid>, sound?: 'confirm' | 'notify') => {
    if (!res.ok) return null;
    if (sound) playSound(sound);
    return res.settledEarly ? settleAuctionLot(res.state, pool, Date.now()).state : res.state;
  }, [pool]);

  useEffect(() => {
    if (!state.lot || state.finished) return undefined;
    const id = window.setTimeout(() => { playSound('confirm'); setState(p => settleAuctionLot(p, pool, Date.now()).state); }, Math.max(50, state.lot.endsAt - Date.now()));
    return () => window.clearTimeout(id);
  }, [state.lot?.index, state.lot?.endsAt, state.finished, pool]);

  useEffect(() => {
    if (!state.lot || state.finished || !state.participants.some(p => p.id !== 'me' && canBidOnLot(p, state.lot!))) return undefined;
    const lotIndex = state.lot.index;
    const id = window.setTimeout(() => {
      setState(prev => {
        if (!prev.lot || prev.lot.index !== lotIndex) return prev;
        const bot = prev.participants.find(p => p.id !== 'me' && canBidOnLot(p, prev.lot!));
        if (!bot) return prev;
        const req = nextRequiredBid(prev.lot);
        const fair = Math.min(auctionMaxBidFor(bot), Math.round(prev.lot.minBid * (1.8 + (prev.lot.card.overall - 82) * 0.08)));
        const want = req <= fair && Math.random() < 0.72;
        return commit(want ? applyAuctionBid(prev, bot.id, req, Date.now()) : applyAuctionPass(prev, bot.id), want ? 'notify' : undefined) ?? prev;
      });
    }, 1100 + Math.floor(Math.random() * 1400));
    return () => window.clearTimeout(id);
  }, [state.lot?.index, state.lot?.currentBid, state.lot?.passedIds.length, state.finished, commit]);

  return (
    <AccountProvider><GameContext.Provider value={GAME}><AuctionBoard
      state={state}
      viewerId="me"
      onBid={amount => setState(p => commit(applyAuctionBid(p, 'me', amount, Date.now()), 'confirm') ?? p)}
      onPass={() => setState(p => commit(applyAuctionPass(p, 'me')) ?? p)}
      onSwap={(a, b) => setState(p => applyAuctionSwap(p, 'me', a, b) ?? p)}
      onContinue={() => setState(init())}
    /></GameContext.Provider></AccountProvider>
  );
}
