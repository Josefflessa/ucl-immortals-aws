import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch } from 'react';
import type { GameAction } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import AlbumPackShop from '../components/store/AlbumPackShop';
import AmuletShop from '../components/store/AmuletShop';
import ShopKeeper, { CUT, ShopKeeperDialog, type ShopKeeperId } from '../components/store/ShopKeeper';
import { entryScript, reactionScript, takeVisit, type Script } from '../components/store/shopkeeperScripts';
import BannerShop from '../components/store/BannerShop';
import AppearanceShop from '../components/store/AppearanceShop';
import AccountCoinBalance from '../components/account/AccountCoinBalance';
import { TAB_RESELECT_EVENT } from '../components/account/AccountTabBar';
import { music } from '../audio/musicPlayer';
import { AppShell, Button, GameModal, PageContainer, SectionHeader, Skeleton, StatusBanner } from '../design-system';

type StoreSection = 'packs' | 'amulets' | 'banners' | 'customization';

const SHOPS: Record<StoreSection, { label: string; title: string }> = {
  packs: { label: 'Pacotes', title: 'Pacotes de cartas' },
  amulets: { label: 'Amuletos', title: 'Amuletos' },
  banners: { label: 'Banners', title: 'Banners' },
  customization: { label: 'Cosméticos', title: 'Cosméticos' },
};

/** One merchant per area: the hub lists them as strips, and each one opens its still scene with a button per shop. */
const VENDORS: { id: ShopKeeperId; name: string; sub: string; tone: string; shops: readonly StoreSection[] }[] = [
  { id: 'pacotes', name: 'Pacotes e Amuletos', sub: 'Cartas e reforços', tone: '#d9822b', shops: ['packs', 'amulets'] },
  { id: 'banners', name: 'Banners', sub: 'Sorteios com garantia', tone: '#1fa971', shops: ['banners'] },
  { id: 'cosmeticos', name: 'Cosméticos', sub: 'Molduras, nomes e mais', tone: '#c0309a', shops: ['customization'] },
];

/** The account-wide store: a hub of merchants, each in its own full-screen scene, and each shop opens in a modal. All purchases use the same account coin balance. */
function StorePage({ active, openAmulets, dispatch }: { active: boolean; openAmulets: boolean; dispatch: Dispatch<GameAction> }) {
  const { account, loading: accountLoading } = useAccount();
  const { album, loading: albumLoading, error: albumError, refresh, refreshIfStale } = useAlbum();
  const [vendorId, setVendorId] = useState<ShopKeeperId | null>(null);
  const [section, setSection] = useState<StoreSection | null>(null);
  const [talk, setTalk] = useState<{ n: number; script: Script }>({ n: 0, script: { lines: [], loopFrom: 0 } });
  const coinsAtOpen = useRef(0);
  const accountId = account?.id ?? null;
  const balance = album?.coins ?? 0;

  /** Opens a merchant's scene: the first lines depend on how many times you came by, the hour and your balance. */
  const enterVendor = (id: ShopKeeperId) => {
    if (!accountId) return;
    setTalk(current => ({ n: current.n + 1, script: entryScript(id, { visits: takeVisit(accountId, id), hour: new Date().getHours(), coins: balance }) }));
    setVendorId(id);
  };
  const openShop = (id: StoreSection) => { coinsAtOpen.current = balance; setSection(id); };
  /** Back from a shop, the merchant comments on what you did there. */
  const closeShop = () => {
    if (section && vendorId) setTalk(current => ({ n: current.n + 1, script: reactionScript(vendorId, { spent: balance < coinsAtOpen.current, coins: balance }) }));
    setSection(null);
  };

  useEffect(() => {
    if (active && !accountLoading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [active, accountId, accountLoading, dispatch]);

  // Tapping the Mercado tab again, inside a merchant's scene or shop, goes back to the hub.
  useEffect(() => {
    if (!active) {
      setSection(null);
      setVendorId(null);
      return undefined;
    }
    const back = () => { setSection(null); setVendorId(null); };
    window.addEventListener(TAB_RESELECT_EVENT, back);
    return () => window.removeEventListener(TAB_RESELECT_EVENT, back);
  }, [active]);
  // Inside a merchant's scene his own theme plays instead of the menu music.
  useEffect(() => {
    music.setVendor(active ? vendorId : null);
    return () => music.setVendor(null);
  }, [active, vendorId]);
  useEffect(() => {
    if (active && accountId) void refreshIfStale();
  }, [active, accountId, refreshIfStale]);

  useLayoutEffect(() => {
    if (active && openAmulets && accountId) { enterVendor('pacotes'); openShop('amulets'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- enterVendor and openShop only read the balance at this moment
  }, [active, openAmulets, accountId]);

  const vendor = VENDORS.find(item => item.id === vendorId);
  const coins = album ? <span className="xl:hidden"><AccountCoinBalance value={album.coins} /></span> : null;

  return (
    <AppShell className={vendor ? 'xl:min-h-0' : undefined}>
      {!account || albumLoading || (!album && !albumError) ? (
        <PageContainer data-tab-slide-content wide className="py-5 sm:py-8"><Skeleton className="h-72 w-full rounded-2xl" aria-label="Carregando loja" /></PageContainer>
      ) : albumError && !album ? (
        <PageContainer data-tab-slide-content wide className="py-5 sm:py-8">
          <StatusBanner tone="danger" title="Não foi possível carregar o saldo da conta">
            {albumError}{' '}
            <Button type="button" intent="secondary" size="small" onClick={() => void refresh()} className="ml-1">Tentar novamente</Button>
          </StatusBanner>
        </PageContainer>
      ) : !vendor ? (
        <PageContainer data-tab-slide-content wide className="space-y-4 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
          <SectionHeader title="Mercado" />
          <nav aria-label="Vendedores da loja" className="mx-auto grid w-full gap-12 pt-8 xl:max-w-5xl xl:gap-16 xl:pt-12">
            {VENDORS.map(item => (
              <button key={item.id} type="button" onClick={() => enterVendor(item.id)} style={{ '--v': item.tone } as CSSProperties} className="group relative block h-28 w-full text-left drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ui-focus)] sm:h-36 xl:h-48">
                <span aria-hidden="true" className={`absolute inset-0 bg-gradient-to-b from-[var(--ui-brand-hover)] via-[var(--ui-brand)] to-[#6b5420] transition-[filter] group-hover:brightness-125 ${CUT}`} />
                <span aria-hidden="true" className={`absolute inset-[2px] ${CUT}`} style={{ background: 'radial-gradient(circle at 82% 70%, color-mix(in srgb, var(--v) 75%, white) 0, transparent 55%), repeating-linear-gradient(115deg, rgba(255,255,255,0.06) 0 2px, transparent 2px 16px), linear-gradient(100deg, #0a0a12 0%, color-mix(in srgb, var(--v) 40%, #0a0a12) 65%, color-mix(in srgb, var(--v) 85%, #0a0a12) 100%)' }} />
                <img src={`/shop/${item.id}-bust.webp`} alt="" draggable={false} decoding="async" className="pointer-events-none absolute bottom-[2px] right-3 h-[118%] w-auto select-none object-contain object-bottom transition-transform duration-300 group-hover:scale-105 sm:right-8" />
                <span className="relative flex h-full max-w-[60%] flex-col justify-center pl-5 sm:pl-9 xl:pl-14">
                  <span className="[font-family:var(--font-display),sans-serif] text-3xl uppercase leading-[0.95] tracking-wide text-[var(--ui-brand-strong)] drop-shadow-[0_3px_0_rgba(0,0,0,0.85)] sm:text-5xl xl:text-7xl">{item.name}</span>
                  <span className="mt-1 text-xs font-semibold uppercase tracking-widest text-white/80 sm:text-sm xl:mt-2 xl:text-lg">{item.sub}</span>
                </span>
              </button>
            ))}
          </nav>
        </PageContainer>
      ) : (
        // The desktop header is 80px tall plus its bottom border.
        <div data-tab-slide-content className="relative flex min-h-dvh flex-col overflow-hidden px-4 pb-24 pt-5 sm:px-8 xl:h-[calc(100dvh-81px)] xl:min-h-0 xl:overflow-clip xl:px-10 xl:pb-6">
          <ShopKeeper key={vendor.id} id={vendor.id} active={active} modalOpen={Boolean(section)} />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <Button type="button" intent="secondary" size="small" onClick={() => { setSection(null); setVendorId(null); }} className="xl:min-h-12 xl:px-6 xl:text-lg">Voltar</Button>
            {coins}
          </div>
          <div className="relative z-10 mx-auto mt-auto flex w-full max-w-md flex-col gap-3 sm:max-w-2xl xl:max-w-4xl xl:gap-4">
            <ShopKeeperDialog key={talk.n} id={vendor.id} lines={talk.script.lines} loopFrom={talk.script.loopFrom} paused={!active || Boolean(section)} />
            <nav aria-label={vendor.name} className="flex gap-2 xl:gap-4">
              {vendor.shops.map(id => (
                <Button key={id} type="button" intent="primary" size="large" block aria-haspopup="dialog" onClick={() => openShop(id)} className="xl:min-h-16 xl:text-2xl">{SHOPS[id].label}</Button>
              ))}
            </nav>
          </div>
          <GameModal
            open={active && Boolean(section)}
            onOpenChange={next => { if (!next) closeShop(); }}
            title={section ? SHOPS[section].title : undefined}
            size="xl"
            headerExtra={coins}
          >
            {albumError ? <StatusBanner tone="warning" title="Exibindo os últimos dados salvos">{albumError}</StatusBanner> : null}
            {section === 'packs' ? <AlbumPackShop active={active} /> : null}
            {section === 'amulets' && active ? <AmuletShop /> : null}
            {section === 'banners' && active ? <BannerShop /> : null}
            {section === 'customization' && active ? <AppearanceShop /> : null}
          </GameModal>
        </div>
      )}
    </AppShell>
  );
}

export default memo(StorePage);
