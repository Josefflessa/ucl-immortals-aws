// Dev-only (#turbinar): every shop item flow (Turbinar, Remover, trocar treinador, Caça-Talentos,
// pacotes) on a made-up squad, to review each step and the add/remove ceremony. Purchases apply the
// shared rule to local state, like the solo reducer; "Simular falha" leaves the state untouched to
// show the error. Only active traits (not RETIRED_VARIANTS) appear as examples.
import { useState } from 'react';
import { ALL_UNIQUE_CARDS, COACHES, PLAYERS, type Player } from '@shared/game/gameData';
import type { PlayerPackRarity } from '@shared/game/shop';
import { CoachFlow, PlayerPacksFlow, ScoutFlow, UniqueChoiceFlow } from '../../components/game/ShopItemFlows';
import MarketDealModal, { type MarketDeal } from '../../components/game/MarketDealModal';
import { applyShopVariant, stripSpecificVariant, type VariantFlag } from '@shared/game/gameEngine';
import { RemoveVariantFlow, TurbinarFlow } from '../../components/game/VariantShopFlows';

const unique = ALL_UNIQUE_CARDS.find(card => card.id === 'rai_unico') ?? ALL_UNIQUE_CARDS[0];
const BASE_SQUAD: Player[] = [
  { ...unique, coringa: true } as Player,
  { ...PLAYERS[0], garcom: true } as Player,
  ...PLAYERS.slice(1, 10),
  { ...ALL_UNIQUE_CARDS[1], coringa: true, goleador: true } as Player,
  ...PLAYERS.slice(10, 14),
];
// Níveis de álbum ★2 a ★5 em ciclo, para ver as molduras (e o espaço delas) em todos os passos.
const SQUAD: Player[] = BASE_SQUAD.map((p, i) => ({ ...p, competitionAlbumLevel: (2 + (i % 4)) as 2 | 3 | 4 | 5, competitionAlbumPageBonus: 0 }));

export default function TraitShopPage() {
  const [players, setPlayers] = useState(SQUAD);
  const [points, setPoints] = useState(1200);
  const [open, setOpen] = useState<null | 'catalog' | 'apply' | 'remove' | 'coach' | 'scout' | 'packs' | 'unique' | 'unique-empty'>(null);
  const [scoutOffer, setScoutOffer] = useState<Player[] | null>(null);
  const [deal, setDeal] = useState<MarketDeal | null>(null);
  const [fail, setFail] = useState(false);
  const [online, setOnline] = useState(false);

  const change = (playerId: string, update: (p: Player) => Player, cost: number) => {
    if (fail) return;
    const apply = () => {
      setPlayers(list => list.map(p => (p.id === playerId ? update(p) : p)));
      setPoints(value => value - cost);
    };
    // "Online": the answer comes back after a round trip.
    if (online) window.setTimeout(apply, 1200); else apply();
  };

  const button = { padding: '8px 12px', border: '1px solid #475569', borderRadius: 8, marginRight: 8 } as const;
  return (
    <main style={{ minHeight: '100vh', background: '#0b0f1a', color: '#e5e7eb', padding: 24, fontFamily: 'system-ui' }}>
      <h1 style={{ fontSize: 20, marginBottom: 16 }}>Turbinar carta / Remover característica</h1>
      <p style={{ marginBottom: 16, opacity: .8 }}>Saldo: {points}</p>
      <div style={{ marginBottom: 16 }}>
        <button type="button" style={button} onClick={() => setOpen('apply')}>Turbinar carta</button>
        <button type="button" style={button} onClick={() => setOpen('catalog')}>Catálogo</button>
        <button type="button" style={button} onClick={() => setOpen('remove')}>Remover característica</button>
        <button type="button" style={button} onClick={() => setOpen('coach')}>Trocar treinador</button>
        <button type="button" style={button} onClick={() => setOpen('scout')}>Caça-Talentos</button>
        <button type="button" style={button} onClick={() => setOpen('packs')}>Pacotes</button>
        <button type="button" style={button} onClick={() => setOpen('unique')}>Escolher Única</button>
        <button type="button" style={button} onClick={() => setOpen('unique-empty')}>Escolher Única (sem Únicas)</button>
        <button type="button" style={button} onClick={() => setDeal({ kind: 'sell', player: players[12], value: 90 })}>Mercado: vender</button>
        <button type="button" style={button} onClick={() => setDeal({ kind: 'buy', player: PLAYERS[30], price: 260, sellerName: 'Rival FC' })}>Mercado: comprar</button>
        <button type="button" style={button} onClick={() => setDeal({ kind: 'list', player: players[13], minPrice: 90 })}>Mercado: anunciar</button>
        <button type="button" style={button} onClick={() => { setPlayers(SQUAD); setPoints(1200); }}>Restaurar elenco</button>
        <button type="button" style={button} onClick={() => setPoints(100)}>Saldo baixo</button>
      </div>
      <label style={{ marginRight: 16 }}><input type="checkbox" checked={fail} onChange={e => setFail(e.currentTarget.checked)} /> Simular falha</label>
      <label><input type="checkbox" checked={online} onChange={e => setOnline(e.currentTarget.checked)} /> Simular online (1,2 s)</label>

      {(open === 'apply' || open === 'catalog') && (
        <TurbinarFlow
          title="TURBINAR CARTA"
          players={players}
          ownStats={{}}
          points={points}
          cost={300}
          online={online}
          initialView={open}
          onClose={() => setOpen(null)}
          onApply={(id, variant) => change(id, p => applyShopVariant(p, variant), 300)}
        />
      )}
      {deal && <MarketDealModal deal={deal} points={points} onClose={() => setDeal(null)} onConfirm={() => undefined} />}
      {open === 'coach' && (
        <CoachFlow title="TROCAR TREINADOR" points={points} cost={250} coaches={COACHES.slice(1, 6)} onConfirm={() => setPoints(value => value - 250)} onClose={() => setOpen(null)} />
      )}
      {open === 'scout' && (
        <ScoutFlow
          title="CAÇA-TALENTOS"
          points={points}
          cost={220}
          options={scoutOffer}
          onOpen={() => { if (fail) return; const offer = () => { setPoints(value => value - 220); setScoutOffer(PLAYERS.slice(20, 24)); }; if (online) window.setTimeout(offer, 1200); else offer(); }}
          onPick={() => setScoutOffer(null)}
          onClose={() => setOpen(null)}
        />
      )}
      {(open === 'unique' || open === 'unique-empty') && (
        <UniqueChoiceFlow
          title="ESCOLHER ÚNICA"
          points={points}
          cost={900}
          uniques={open === 'unique' ? ALL_UNIQUE_CARDS.slice(0, 30) : []}
          ownedIds={players.map(p => p.id)}
          onChoose={() => { setPoints(value => value - 900); setOpen(null); }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'packs' && (
        <PlayerPacksFlow
          title="PACOTES DE JOGADOR"
          points={points}
          onClose={() => setOpen(null)}
          packCost={(rarity: PlayerPackRarity) => ({ bronze: 60, silver: 120, gold: 220, legendary: 320, immortal: 450, unique: 850 } as Record<string, number>)[rarity] ?? 100}
          offerFor={rarity => (rarity === 'unique' ? ALL_UNIQUE_CARDS : PLAYERS.filter(card => card.rarity === rarity)).slice(0, 4)}
          poolFor={rarity => (rarity === 'unique' ? ALL_UNIQUE_CARDS : PLAYERS.filter(card => card.rarity === rarity))}
          ownedIds={players.map(p => p.id)}
          rerollCost={40}
          rerollPending={false}
          onReroll={() => setPoints(value => value - 40)}
          onOpen={() => setOpen(null)}
        />
      )}
      {open === 'remove' && (
        <RemoveVariantFlow
          title="REMOVER CARACTERÍSTICA ESPECIAL"
          players={players}
          ownStats={{}}
          points={points}
          cost={150}
          online={online}
          onClose={() => setOpen(null)}
          onRemove={(id, key: VariantFlag) => change(id, p => stripSpecificVariant(p, key), 150)}
        />
      )}
    </main>
  );
}
