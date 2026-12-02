// UCL Immortals — LOJA (shop) tab.
// Spend the points earned each match. Each item opens a small flow (pick a coach / player /
// variant / attribute / pack option) and dispatches the matching SHOP_* action; the reducer
// validates the cost. Solo and online league flows share the same presentation.
import { cn } from '../../lib/utils';
import { EmptyState, GameModal } from '../../design-system';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../contexts/GameContext';
import { coachAllowed, poolFor as rulePoolFor, shopPriceFor } from '@shared/game/ruleset';
import { samePrimaryPosition } from '@shared/game/positions';
import { useAccount } from '../../contexts/AccountContext';
import { ALL_UNIQUE_CARDS, COACHES, EVENT_UNIQUE_CARDS, PLAYERS, STORE_UNIQUE_CARDS, UNIQUE_CARDS, Player } from '@shared/game/gameData';
import { buildUniquePackRoundKey, SCOUT_MIN_OVERALL } from '@shared/game/gameEngine';
import type { VariantFlag } from '@shared/game/gameEngine';
import { PLAYER_PACK_RARITIES, SHOP_COSTS, ShopVariant, type PlayerPackRarity, type RegularPlayerPackRarity, playerPackCost, shopItemCost } from '@shared/game/shop';
import { UNIQUE_STYLE } from './PlayerCard';
import { RemoveVariantFlow, TurbinarFlow } from './VariantShopFlows';
import { offerableUniqueIds, SCOUT_POSITIONS } from '@shared/game/seatRules';
import { CoachFlow, PlayerPacksFlow, ScoutFlow, UniqueChoiceFlow } from './ShopItemFlows';
import UniquePackOpening from './UniquePackOpening';
import { teamEffectiveStats } from '../../lib/squadEffectiveStats';
import CoinIcon from './CoinIcon';
import { ChevronRight, Info } from 'lucide-react';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { useHubLayout } from '../../hooks/useHubLayout';

type ItemId = 'coach' | 'turbinar' | 'removeVariant' | 'scout' | 'playerPacks' | 'uniqueChoice';
// A grade do pacote Único é a parte mais pesada da loja: cada card tem textura,
// render próprio e moldura. Aqueça apenas as quatro cartas da oferta atual,
// nunca o catálogo inteiro.
const warmedUniqueAssets = new Map<string, HTMLImageElement>();

function warmUniqueCardAssets(cards: Player[] = []) {
  if (typeof window === 'undefined') return;
  const assets = new Set(cards.flatMap(card => {
    const style = UNIQUE_STYLE[card.id];
    return style ? [style.texture, style.render] : [];
  }));
  assets.forEach(src => {
    if (warmedUniqueAssets.has(src)) return;
    const image = new window.Image();
    image.decoding = 'async';
    image.src = src;
    warmedUniqueAssets.set(src, image);
    void image.decode?.().catch(() => {});
  });
}

/** Shop items with their own hexagon artwork (public/shop). */
const SHOP_ITEM_ART = new Set(['coach', 'playerPacks', 'scout', 'turbinar', 'removeVariant', 'uniqueChoice']);

function ShopItemArt({ id, fallback, size }: { id: string; fallback?: string; size: number }) {
  if (!SHOP_ITEM_ART.has(id)) return fallback ? <span className="text-2xl" aria-hidden="true">{fallback}</span> : null;
  return <img src={`/shop/${id}.webp`} alt="" aria-hidden="true" draggable={false} width={size} height={size} className="pointer-events-none shrink-0 select-none" style={{ width: size, height: size }} />;
}

export default function ShopTab() {
  const { state, dispatch, shopChangeCoachOnline, shopOpenUniquePackOnline, shopClaimUniquePackOnline, ensurePlayerPackOffersOnline, shopOpenPlayerPackOnline, shopRerollPlayerPackOfferOnline, shopClaimPlayerPackOnline, shopOpenPackOnline, shopPickPackOnline, shopTurbinarOnline, shopRemoveVariantOnline } = useGame();
  const { account, eventCoaches, getEvents } = useAccount();
  const phoneLayout = useHubLayout();
  const wideShop = useMediaQuery('(min-width: 1280px)');
  const team = state.playerTeam;
  const points = state.points;
  const onlineAvailability = state.mode === 'online' ? state.onlinePlayers.find(player => player.socketId === state.socketId)?.shopAvailability : undefined;
  const knownPool = useMemo(() => {
    const rules = state.ruleSet;
    return !rules ? PLAYERS : rules.pool.source === 'album' && !rules.pool.albumIds ? null : rulePoolFor(rules);
  }, [state.ruleSet]);
  // 🏷️ Prices as charged: the Pechincheiro discount applies to every shop item.
  const squad = team?.players ?? [];
  // Modo Personalizado: o preço da loja segue as regras (o servidor cobra o mesmo valor).
  const priced = (cost: number) => shopPriceFor(state.ruleSet, cost);
  const COSTS = {
    changeCoach: priced(shopItemCost(SHOP_COSTS.changeCoach, squad, team ?? undefined)),
    scout: priced(shopItemCost(SHOP_COSTS.scout, squad, team ?? undefined)),
    turbinar: priced(shopItemCost(SHOP_COSTS.turbinar, squad, team ?? undefined)),
    removeVariant: priced(shopItemCost(SHOP_COSTS.removeVariant, squad, team ?? undefined)),
    uniqueCard: priced(shopItemCost(SHOP_COSTS.uniqueCard, squad, team ?? undefined)),
  };
  const packCost = (rarity: PlayerPackRarity) => priced(shopItemCost(playerPackCost(rarity), squad, team ?? undefined));
  const packRerollCost = priced(SHOP_COSTS.playerPackReroll);
  const online = state.mode === 'online';
  // Online, the server clears a pending pack only after it has seen the claim or the pick. Until then the old
  // offer is still in the state, so a pack that was just taken is hidden here by its own key (it would otherwise
  // reopen for a moment if the shop is opened again before the answer arrives). Solo clears it at once.
  const [taken, setTaken] = useState<{ pack: string | null; reveal: string | null; unique: string | null }>({ pack: null, reveal: null, unique: null });
  const packKey = state.pendingPack ? `${state.pendingPack.kind}:${state.pendingPack.options.map(option => option.id).join('|')}` : null;
  const revealKey = state.pendingPackReveal ? `${state.pendingPackReveal.kind}:${state.pendingPackReveal.card.id}` : null;
  const uniqueKey = state.pendingUniquePack?.id ?? null;
  const pendingPack = packKey !== null && packKey === taken.pack ? null : state.pendingPack; // 🛒 pacote JÁ PAGO aguardando a escolha do jogador
  const pendingPackKind = pendingPack?.kind ?? null;
  const pendingPackOptionIds = pendingPack?.options.map(option => option.id).join('|') ?? null;
  const pendingPackReveal = revealKey !== null && revealKey === taken.reveal ? null : state.pendingPackReveal; // 📦 pacote de raridade já pago, aguardando a animação/revelação
  const pendingUniquePack = uniqueKey !== null && uniqueKey === taken.unique ? null : state.pendingUniquePack; // ⭐ carta sorteada e reservada até a revelação
  const [active, setActive] = useState<ItemId | null>(null);
  const [turbinarView, setTurbinarView] = useState<'catalog' | 'apply'>('apply');
  const [packOfferRerollPending, setPackOfferRerollPending] = useState(false);
  // A request to open another pack of this rarity as soon as the claimed one is out of the way.
  const [reopen, setReopen] = useState<RegularPlayerPackRarity | null>(null);
  const openRarityPackRef = useRef<(rarity: RegularPlayerPackRarity) => void>(() => undefined);
  useEffect(() => {
    if (!reopen || pendingPackReveal) return undefined;
    openRarityPackRef.current(reopen);
    setReopen(null);
    return undefined;
  }, [reopen, pendingPackReveal]);
  // A request the shop could not honour (not enough credits, nothing new in the offer) does not wait forever.
  useEffect(() => {
    if (!reopen) return undefined;
    const timeout = window.setTimeout(() => setReopen(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [reopen]);
  // Cards are picked by what they are worth in the squad right now, not by base numbers.
  const ownStats = useMemo(() => (team ? teamEffectiveStats(team, state.phase === 'knockout', points) : {}), [team, state.phase, points]);
  useEffect(() => { if (account) void getEvents(true).catch(() => undefined); }, [account, getEvents]);

  // Deixa o catálogo pronto enquanto o usuário navega pela loja, sem disputar
  // o primeiro frame da troca de aba.
  useEffect(() => {
    // Em "abrir outro" o pedido de abertura já vai logo atrás da coleta: as ofertas existem, e perguntar de novo só custa uma volta ao servidor.
    if (active === 'playerPacks' && !pendingUniquePack && !pendingPackReveal && !reopen) {
      if (online) ensurePlayerPackOffersOnline();
      else dispatch({ type: 'ENSURE_PLAYER_PACK_OFFERS' });
    }
  }, [active, online, pendingUniquePack, pendingPackReveal, state.leagueRound, state.knockoutBracket, dispatch, ensurePlayerPackOffersOnline]);

  // A compra é confirmada primeiro pelo estado autoritativo (especialmente
  // no online). Se o modal da loja fechar durante essa atualização, a carta
  // reservada não deve ficar escondida na tela da loja: reabrimos a experiência
  // automaticamente quando um novo pacote pendente chega. As dependências
  // usam a identidade da carta para não reabrir a abertura depois que o usuário
  // a fechou manualmente sem reivindicá-la.
  useEffect(() => {
    if (!pendingPackReveal && !pendingUniquePack) return;
    setActive(pendingUniquePack ? 'uniqueChoice' : 'playerPacks');
  }, [pendingPackReveal?.kind, pendingPackReveal?.card.id, pendingUniquePack?.id]);

  // O Caça-Talentos é confirmado pelo estado autoritativo no online. Quando a
  // oferta chega, abre a escolha sem exigir que a pessoa
  // feche e abra o item de novo. As dependências identificam uma oferta nova;
  // fechar manualmente uma oferta pendente não a reabre a cada atualização.
  useEffect(() => {
    if (!pendingPackKind) return;
    setActive('scout');
  }, [pendingPackKind, pendingPackOptionIds]);

  // Once the server has cleared the pack, the mark is no longer needed (and a later pack must not inherit it).
  useEffect(() => {
    setTaken(current => (
      (current.pack && current.pack !== packKey) || (current.reveal && current.reveal !== revealKey) || (current.unique && current.unique !== uniqueKey)
        ? { pack: current.pack === packKey ? current.pack : null, reveal: current.reveal === revealKey ? current.reveal : null, unique: current.unique === uniqueKey ? current.unique : null }
        : current
    ));
  }, [packKey, revealKey, uniqueKey]);
  // If the server refused the claim, the pack is still there: give it back after a few seconds instead of hiding it for good.
  useEffect(() => {
    if (!taken.pack && !taken.reveal && !taken.unique) return;
    const timeout = window.setTimeout(() => setTaken({ pack: null, reveal: null, unique: null }), 4000);
    return () => window.clearTimeout(timeout);
  }, [taken]);

  useEffect(() => {
    if (!packOfferRerollPending) return;
    const timeout = window.setTimeout(() => setPackOfferRerollPending(false), 1500);
    return () => window.clearTimeout(timeout);
  }, [packOfferRerollPending]);

  useEffect(() => {
    setPackOfferRerollPending(false);
  }, [points, state.playerPackOfferIds]);

  if (!team) return null;

  // Solo mutates local state via the reducer; online emits to the authoritative server.
  const buyCoach = (coachId: string) => online ? shopChangeCoachOnline(coachId) : dispatch({ type: 'SHOP_CHANGE_COACH', coachId });
  const openUniquePack = (cardId: string) => online ? shopOpenUniquePackOnline(cardId) : dispatch({ type: 'SHOP_OPEN_UNIQUE_PACK', cardId });
  const rerollPlayerPackOffer = (rarity: PlayerPackRarity) => {
    if (packOfferRerollPending || points < packRerollCost) return;
    setPackOfferRerollPending(true);
    if (online) shopRerollPlayerPackOfferOnline(rarity);
    else dispatch({ type: 'SHOP_REROLL_PLAYER_PACK_OFFER', rarity });
  };
  const claimPlayerPack = () => online ? shopClaimPlayerPackOnline() : dispatch({ type: 'SHOP_CLAIM_PLAYER_PACK' });
  const claimUniquePack = () => online ? shopClaimUniquePackOnline() : dispatch({ type: 'SHOP_CLAIM_UNIQUE_PACK' });
  // 🛒 Pacote: COBRA ao abrir (open) → guarda; a escolha (pick) é grátis. Impede re-sortear de graça.
  const openScoutPack = (position: string) => online ? shopOpenPackOnline(position) : dispatch({ type: 'SHOP_OPEN_PACK', position });
  const pickPack = (player: Player) => {
    if (online) { shopPickPackOnline(player); setTaken(current => ({ ...current, pack: packKey })); }
    else dispatch({ type: 'SHOP_PICK_PACK', player });
  };
  const buyTurbinar = (playerId: string, variant: ShopVariant) => online ? shopTurbinarOnline(playerId, variant) : dispatch({ type: 'SHOP_TURBINAR', playerId, variant });
  const removeVariant = (playerId: string, variantKey: VariantFlag) => online ? shopRemoveVariantOnline(playerId, variantKey) : dispatch({ type: 'SHOP_REMOVE_VARIANT', playerId, variantKey });
  const ownedIds = team.players.map(p => p.id);
  // The Únicas this account owns: the only ones the Escolher Única offer draws from.
  const accountUniques = ALL_UNIQUE_CARDS.filter(card => offerableUniqueIds(state.eventUniqueIds, state.ruleSet).includes(card.id));
  const uniqueOfferRoundKey = state.phase === 'league'
    ? buildUniquePackRoundKey('league', state.leagueRound)
    : state.phase === 'knockout' && state.knockoutBracket
      ? buildUniquePackRoundKey('knockout', state.leagueRound, state.knockoutBracket.currentRound, state.knockoutBracket.currentLeg)
      : null;
  const regularPackCards: Partial<Record<RegularPlayerPackRarity, Player[]>> = {};
  for (const rarity of PLAYER_PACK_RARITIES) {
    if (rarity === 'unique') continue;
    regularPackCards[rarity] = state.playerPackOfferRoundKeys[rarity] === uniqueOfferRoundKey
      ? (state.playerPackOfferIds[rarity] ?? [])
        .map(id => PLAYERS.find(card => card.id === id))
        .filter((card): card is Player => !!card)
      : [];
  }

  const close = () => { setActive(null); setTurbinarView('apply'); };
  const modalTitle = (id: ItemId) => <span className="inline-flex items-center gap-2"><ShopItemArt id={id} fallback={ITEMS.find(i => i.id === id)?.icon} size={32} />{ITEMS.find(i => i.id === id)?.name}</span>;

  const ALL_ITEMS: { id: ItemId; icon: string; name: string; cost: number | null; color: string; desc: string }[] = [
    { id: 'playerPacks', icon: '📦', name: 'PACOTES DE JOGADOR', cost: null, color: '#F0C674', desc: 'Escolha uma raridade, do Bronze ao Imortal, e abra um pacote temático para reforçar o elenco.' },
    { id: 'uniqueChoice', icon: '⭐', name: 'ESCOLHER ÚNICA', cost: COSTS.uniqueCard, color: '#F0E6C0', desc: 'Escolha qualquer Única da sua coleção.' },
    { id: 'turbinar', icon: '✨', name: 'TURBINAR CARTA', cost: COSTS.turbinar, color: '#E8C84A', desc: 'Consulte todas as características especiais e aplique uma delas a um jogador.' },
    { id: 'removeVariant', icon: '🧹', name: 'REMOVER CARACTERÍSTICA ESPECIAL', cost: COSTS.removeVariant, color: '#F87171', desc: 'Tira a característica especial de um jogador.' },
    { id: 'coach', icon: '🎓', name: 'TROCAR TREINADOR', cost: COSTS.changeCoach, color: '#A78BFA', desc: 'Troca o comandante do time (muda buffs e estilo).' },
    { id: 'scout', icon: '🔍', name: 'CAÇA-TALENTOS', cost: COSTS.scout, color: '#38BDF8', desc: `Escolha uma posição e contrate 1 de até 4 jogadores ${SCOUT_MIN_OVERALL}+ dela.` },
  ];

  // Só quem tem conta tem Únicas, então só ela vê o item.
  const ITEMS = ALL_ITEMS.filter(item => (item.id !== 'uniqueChoice' || !!account) && (!state.ruleSet?.economy.shopItems || state.ruleSet.economy.shopItems.includes(item.id) || (item.id === 'uniqueChoice' && !!pendingUniquePack) || (item.id === 'playerPacks' && !!pendingPackReveal) || (item.id === 'scout' && !!pendingPack)));

  const openItem = (id: ItemId) => {
    // Se já tem um pacote PAGO pendente, abre ELE (força escolher antes de abrir outro).
    if (pendingPack && (id === 'playerPacks' || id === 'scout')) {
      setActive('scout');
      return;
    }
    if (pendingPackReveal && id !== 'playerPacks') {
      setActive('playerPacks');
      return;
    }
    if (pendingUniquePack && id !== 'uniqueChoice') {
      setActive('uniqueChoice');
      return;
    }
    if (id === 'playerPacks') {
      if (!online) dispatch({ type: 'ENSURE_PLAYER_PACK_OFFERS' });
      setActive('playerPacks');
      return;
    }
    if (id === 'uniqueChoice') {
      setActive('uniqueChoice');
      return;
    }
    if (id === 'turbinar') {
      setTurbinarView('apply');
    }
    setActive(id);
  };

  // The pack view is the review (offer, cost, balance after): opening charges right away and the
  // reveal takes over the screen.
  const openRarityPack = (rarity: PlayerPackRarity) => {
    if (rarity === 'unique' || points < packCost(rarity)) return; // the Única has its own item
    if (online) shopOpenPlayerPackOnline(rarity);
    else dispatch({ type: 'SHOP_OPEN_PLAYER_PACK', rarity });
  };
  openRarityPackRef.current = openRarityPack;
  // After a reveal: the same rarity again when there are credits and something new left in the round's offer.
  const revealedKind = pendingPackReveal?.kind ?? null;
  const canOpenAnother = !!pendingPackReveal && revealedKind !== null && points >= packCost(revealedKind)
    && (regularPackCards[revealedKind] ?? []).some(card => card.id !== pendingPackReveal.card.id && !ownedIds.includes(card.id));

  return (
    <div className="ui-stack">
      {ITEMS.length === 0 ? <EmptyState title="Loja desativada" description="As regras desta competição não liberam itens da loja." /> : phoneLayout ? (
        // Phone: the packs are the main thing to buy, so they get the wide card; the four services are a grid you can compare.
        <div className={cn('grid grid-cols-2 gap-3 xl:gap-4', ({ 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5', 6: 'xl:grid-cols-3' } as Record<number, string>)[ITEMS.length])}>
          {[...ITEMS].sort((x, y) => Number(y.id === 'playerPacks' || y.id === 'uniqueChoice') - Number(x.id === 'playerPacks' || x.id === 'uniqueChoice')).map(item => {
            const cost = item.cost;
            const missing = cost === null ? 0 : Math.max(0, cost - points);
            const affordable = missing === 0;
            const featured = false; // todos os itens são cards do mesmo tamanho na grade de 2 colunas
            const game = { fontFamily: 'var(--font-game), sans-serif' };
            return (
              <div key={item.id} className={cn('relative', featured && 'col-span-2')}>
                <button
                  type="button"
                  onClick={() => (affordable || item.id === 'uniqueChoice') && openItem(item.id)}
                  onPointerDown={() => item.id === 'uniqueChoice' && warmUniqueCardAssets(accountUniques.slice(0, 8))}
                  disabled={!affordable && item.id !== 'uniqueChoice'}
                  aria-label={cost === null ? item.name : `${item.name}, ${cost} créditos${affordable ? '' : `. Faltam ${missing}`}`}
                  className={cn(
                    'flex h-full w-full rounded-2xl border text-left transition-colors active:brightness-125 disabled:cursor-not-allowed disabled:opacity-55',
                    featured ? 'items-center gap-4 p-4' : 'flex-col items-center gap-2 p-3 pt-4 text-center xl:gap-3 xl:p-5 xl:pt-6',
                  )}
                  style={{
                    borderColor: affordable || item.id === 'uniqueChoice' ? item.color + '88' : 'var(--ui-line-subtle)',
                    background: featured ? `radial-gradient(120% 140% at 0% 0%, ${item.color}26 0%, transparent 60%), var(--ui-surface-1)` : 'var(--ui-surface-1)',
                  }}
                >
                  <ShopItemArt id={item.id} fallback={item.icon} size={featured ? 80 : wideShop ? 88 : 60} />
                  <div className={cn('min-w-0', featured && 'flex-1')}>
                    <div className={cn('font-black leading-tight', featured ? 'text-xl' : 'text-[15px] xl:text-xl')} style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FFF' }}>{item.name}</div>
                    <div className={cn('mt-1 leading-snug text-[var(--ui-text-muted)]', featured ? 'text-[13px]' : 'text-[12px] xl:text-sm')} style={game}>{item.desc}</div>
                  </div>
                  {cost !== null ? (
                    <span
                      className="mt-auto inline-flex min-h-8 items-center rounded-lg px-2.5 text-sm font-black xl:min-h-11 xl:px-4 xl:text-lg"
                      style={{ fontFamily: 'var(--font-display), sans-serif', background: affordable ? `${item.color}22` : 'var(--ui-danger-soft)', color: affordable ? item.color : 'var(--ui-danger)' }}
                    >
                      {affordable ? <><CoinIcon />{cost}</> : <>Faltam {missing}</>}
                    </span>
                  ) : <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-[var(--ui-text-muted)]" />}
                </button>
                {item.id === 'turbinar' && (
                  <button
                    type="button"
                    aria-label="Ver características especiais"
                    onClick={() => { setTurbinarView('catalog'); setActive('turbinar'); }}
                    className="absolute right-0 top-0 grid size-11 place-items-center text-[var(--ui-brand-strong)]"
                  >
                    <Info size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ITEMS.map(item => {
          const cost = item.cost;
          const affordable = cost === null || points >= cost;
          const canOpen = affordable || item.id === 'uniqueChoice'; // a oferta da rodada pode ser vista sem créditos, como a dos pacotes
           return (
             <div
               key={item.id}
               className="ui-choice relative min-h-[132px] p-4"
                style={{ borderColor: canOpen ? item.color + '88' : undefined }}
             >
               <button
                 type="button"
                 onClick={() => canOpen && openItem(item.id)}
                 onPointerDown={() => item.id === 'uniqueChoice' && warmUniqueCardAssets(accountUniques.slice(0, 8))}
                 disabled={!canOpen}
                 className={cn('h-full w-full text-left disabled:cursor-not-allowed disabled:opacity-50', item.id === 'turbinar' && 'pb-8')}
               >
                 {/* Artwork on the left, so the card stays compact on phones. */}
                 <div className="flex items-start gap-3">
                   <ShopItemArt id={item.id} fallback={item.icon} size={64} />
                   <div className="min-w-0 flex-1">
                     <div className="flex items-start justify-between gap-2">
                       <div className="min-w-0 text-base font-black leading-tight tracking-wide" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FFF' }}>{item.name}</div>
                       {cost !== null && (
                         <span className="shrink-0 text-sm font-black px-2 py-0.5 rounded" style={{ fontFamily: 'var(--font-display), sans-serif', background: `${item.color}22`, color: item.color }}>
                           <CoinIcon />{cost}
                         </span>
                       )}
                     </div>
                     <div className="text-[13px] mt-1 leading-snug" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>{item.desc}</div>
                     {!affordable && item.id !== 'turbinar' && <div className="text-[12px] mt-1 font-bold" style={{ color: 'var(--ui-danger)', fontFamily: 'var(--font-game), sans-serif' }}>Créditos insuficientes</div>}
                   </div>
                 </div>
               </button>
               {item.id === 'turbinar' && (
                 <button
                   type="button"
                   aria-label="Ver características especiais"
                   onClick={() => { setTurbinarView('catalog'); setActive('turbinar'); }}
                   className="absolute bottom-3 right-3 flex h-9 items-center justify-center rounded-full px-3 text-[12px] font-black tracking-wider transition-transform hover:scale-105 active:scale-95"
                   style={{ color: 'var(--ui-brand-strong)', background: '#E8C84A18', border: '1px solid #E8C84A66' }}
                 >
                   ⓘ LISTA
                 </button>
               )}
             </div>
           );
        })}
      </div>
      )}

      {/* ⭐ A abertura ocupa a tela inteira: o pacote é a própria experiência, sem a modal padrão da loja. */}
      <>
        {active === 'uniqueChoice' && pendingUniquePack && (
          <UniquePackOpening
            card={pendingUniquePack}
            rarity="unique"
            onClose={close}
            onClaim={() => { claimUniquePack(); if (online) setTaken(current => ({ ...current, unique: uniqueKey })); close(); }}
          />
        )}
        {active === 'playerPacks' && pendingPackReveal && (
          <UniquePackOpening
            card={pendingPackReveal.card}
            rarity={pendingPackReveal.kind}
            onClose={close}
            onClaim={() => { claimPlayerPack(); if (online) setTaken(current => ({ ...current, reveal: revealKey })); setActive('playerPacks'); }}
            again={canOpenAnother && revealedKind ? {
              label: <span className="inline-flex items-center justify-center gap-1.5">ADICIONAR E ABRIR OUTRO · <CoinIcon />{packCost(revealedKind)}</span>,
              onAgain: () => { claimPlayerPack(); if (online) setTaken(current => ({ ...current, reveal: revealKey })); setReopen(revealedKind); setActive('playerPacks'); },
            } : undefined}
          />
        )}
      </>

      {/* ── Modals ── */}
      <>
        {/* ✨ Turbinar / 🧹 Remover: fluxo próprio com revisão, espera do estado autoritativo e cerimônia. */}
        {active === 'turbinar' && !pendingUniquePack && !pendingPackReveal && (
          <TurbinarFlow
            allowedTraits={state.ruleSet?.traits.allowed}
            title={modalTitle('turbinar')}
            players={team.players}
            ownStats={ownStats}
            points={points}
            cost={COSTS.turbinar}
            online={online}
            onClose={close}
            initialView={turbinarView}
            onApply={buyTurbinar}
          />
        )}
        {active === 'removeVariant' && !pendingUniquePack && !pendingPackReveal && (
          <RemoveVariantFlow
            title={modalTitle('removeVariant')}
            players={team.players}
            ownStats={ownStats}
            points={points}
            cost={COSTS.removeVariant}
            online={online}
            onClose={close}
            onRemove={removeVariant}
          />
        )}
        {active === 'coach' && (
          <CoachFlow
            title={modalTitle('coach')}
            points={points}
            cost={COSTS.changeCoach}
            coaches={COACHES.filter(c => c.id !== team.coachId && (!c.eventOnly || eventCoaches.includes(c.id)) && coachAllowed(state.ruleSet, c.id))}
            onConfirm={buyCoach}
            onClose={close}
          />
        )}
        {active === 'scout' && !pendingUniquePack && !pendingPackReveal && (
          <ScoutFlow
            title={modalTitle('scout')}
            points={points}
            cost={COSTS.scout}
            options={pendingPack?.options ?? null}
            availablePositions={onlineAvailability?.scoutPositions ?? (knownPool ? SCOUT_POSITIONS.filter(position => knownPool.some(card => card.overall >= SCOUT_MIN_OVERALL && !ownedIds.includes(card.id) && samePrimaryPosition(card.position, position))) : undefined)}
            onOpen={openScoutPack}
            onPick={pickPack}
            onClose={close}
          />
        )}
        {active === 'uniqueChoice' && !pendingUniquePack && !pendingPackReveal && (
          <UniqueChoiceFlow
            title={modalTitle('uniqueChoice')}
            points={points}
            cost={COSTS.uniqueCard}
            uniques={accountUniques}
            ownedIds={ownedIds}
            onChoose={openUniquePack}
            onClose={close}
          />
        )}
        {/* "Adicionar e abrir outro": entre a carta ir ao banco e o próximo pacote chegar, o fundo escuro continua na tela, sem mostrar a loja. */}
        {active === 'playerPacks' && !pendingUniquePack && !pendingPackReveal && reopen && (
          <GameModal open size="full" bare dismissible={false} title="Abertura de pacote" onOpenChange={() => undefined}>
            <div className="h-full w-full" style={{ background: 'radial-gradient(circle at 50% 42%, #181827 0%, #090A12 48%, #05060B 100%)' }} />
          </GameModal>
        )}
        {active === 'playerPacks' && !pendingUniquePack && !pendingPackReveal && !reopen && (
          <PlayerPacksFlow
            title={modalTitle('playerPacks')}
            points={points}
            onClose={close}
            packCost={packCost}
            offerFor={rarity => rarity === 'unique' ? [] : (regularPackCards[rarity] ?? [])}
            poolFor={rarity => (knownPool ?? PLAYERS).filter(card => card.rarity === rarity)}
            rerollAvailable={onlineAvailability ? rarity => onlineAvailability.rerollRarities.includes(rarity as RegularPlayerPackRarity) : undefined}
            ownedIds={ownedIds}
            rerollCost={packRerollCost}
            rerollPending={packOfferRerollPending}
            onReroll={rerollPlayerPackOffer}
            onOpen={openRarityPack}
          />
        )}
      </>
    </div>
  );
}
