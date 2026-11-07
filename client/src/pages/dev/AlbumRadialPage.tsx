// Dev-only (#anel-radial): the phone card sheets (card inside a ring of sectors) with sample data,
// to review the ring, its sheet and every state without an account. Open it at a phone width.
// A bar at the top switches between the states; the hash picks the first one:
//   #anel-radial (álbum, tenho)   #anel-radial-faltando (álbum, falta)
//   #anel-radial-catalogo (catálogo, tenho)   #anel-radial-catalogo-faltando   #anel-radial-catalogo-sem-versao   #anel-radial-visitante
import { useMemo, useState } from 'react';
import { PackageOpen, Star, Trophy, UserRound } from 'lucide-react';
import { ALL_UNIQUE_CARDS, getRarityColor, type Player } from '@shared/game/gameData';
import { getEvolutionLevel } from '@shared/game/gameEngine';
import type { RadialSector } from '../../design-system';
import { cardTexture, UNIQUE_STYLE } from '../../components/game/PlayerCard';
import { PLAYER_CATALOG, type CatalogPlayer } from '../../lib/playerCatalog';
import CardFicha from '../../components/album/CardFicha';
import CatalogCardRadial, { type CatalogOwnership } from '../../components/album/CatalogCardRadial';
import StickerRadialView, { type StickerPanel } from '../../components/album/StickerRadialView';
import { LevelStars } from '../../components/album/AlbumPieces';
import CardOrigin, { cameFrom, howToGet } from '../../components/album/CardOrigin';
import LevelRail from '../../components/album/LevelRail';
import { cn } from '../../lib/utils';

type DevState = 'tenho' | 'falta' | 'cat-tenho' | 'cat-falta' | 'cat-falta-unica' | 'cat-visitante';

const STATES: Array<{ id: DevState; label: string; hash: string }> = [
  { id: 'tenho', label: 'Álbum · tenho', hash: '#anel-radial' },
  { id: 'falta', label: 'Álbum · falta', hash: '#anel-radial-faltando' },
  { id: 'cat-tenho', label: 'Catálogo · tenho', hash: '#anel-radial-catalogo' },
  { id: 'cat-falta', label: 'Catálogo · falta', hash: '#anel-radial-catalogo-faltando' },
  { id: 'cat-falta-unica', label: 'Catálogo · falta, sem versão', hash: '#anel-radial-catalogo-sem-versao' },
  { id: 'cat-visitante', label: 'Catálogo · visitante', hash: '#anel-radial-visitante' },
];

const card = ALL_UNIQUE_CARDS.find(item => item.id === 'rai_unico') ?? ALL_UNIQUE_CARDS[0];
const PAGE = 'Cartas Exclusivas';

const filler = (text: string) => <p className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4 text-sm text-[var(--ui-text-muted)]">{text}</p>;

function haveState() {
  const level = 3;
  const sectors: RadialSector[] = [
    { id: 'ficha', label: 'Ficha', icon: UserRound },
    { id: 'evolucao', label: 'Evolução', icon: Star, badge: 4 },
    { id: 'carreira', label: 'Carreira', icon: Trophy },
  ];
  const panels: Record<string, StickerPanel> = {
    ficha: { title: 'Ficha', content: <CardFicha player={card} bonus={level} origin={cameFrom(card.id)} page={`Nº 12 · ${PAGE}`} /> },
    evolucao: {
      title: 'Evolução',
      content: (
        <div className="space-y-3.5">
          <section className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
            <LevelRail cardId="__demo__" copies={5} />
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#E9C46A]/20 bg-[#E9C46A]/[.06] px-3.5 py-2.5">
              <span className="font-display text-3xl leading-none tabular-nums text-[#E9C46A]">+3</span>
              <p className="text-caption leading-snug text-[var(--ui-text-muted)]">em todos os atributos nas competições. Geral <strong className="tabular-nums text-[var(--ui-text)]">{card.overall}</strong> → <strong className="tabular-nums text-[#E9C46A]">{card.overall + 3}</strong></p>
            </div>
          </section>
          {filler('Exemplo: no álbum real, aqui ficam aplicar e vender as cópias repetidas, logo abaixo da trilha.')}
        </div>
      ),
    },
    carreira: { title: 'Carreira', content: filler('Exemplo: no álbum real, estatísticas da carta por dificuldade.') },
  };
  const summary = (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#E9C46A]/10 px-2 py-0.5 text-sm font-black tabular-nums text-[#E9C46A]">★{level}</span>
          <LevelStars level={level} size={14} />
        </div>
        <p className="mt-1 text-caption text-[var(--ui-text-muted)]">Faltam <strong className="text-[var(--ui-text)]">4</strong> para ★4</p>
      </div>
      <span className="rounded-lg bg-[var(--ui-brand-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--ui-brand-strong)]">4 repetidas</span>
    </div>
  );
  return { level, dim: false, sectors, panels, summary };
}

function missingState() {
  const sectors: RadialSector[] = [
    { id: 'ficha', label: 'Ficha', icon: UserRound },
    { id: 'como', label: 'Como obter', icon: PackageOpen },
  ];
  const panels: Record<string, StickerPanel> = {
    ficha: { title: 'Ficha', content: <CardFicha player={card} page={`Nº 12 · ${PAGE}`} /> },
    como: { title: 'Como obter', content: <CardOrigin card={card} fromPage={false} pageLabel={PAGE} number={12} /> },
  };
  const summary = (
    <div className="rounded-xl border border-dashed border-[var(--ui-line)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
      <div className="text-sm font-bold text-[var(--ui-text)]">Carta faltando</div>
      <p className="mt-0.5 text-caption leading-snug text-[var(--ui-text-muted)]">{howToGet(card, false)}</p>
    </div>
  );
  return { level: 0, dim: true, sectors, panels, summary };
}

/** Two catalogue players: one with several versions (shows Versões) and one with a single version (does not). */
function useSamplePlayers() {
  return useMemo(() => {
    const groups = new Map<string, CatalogPlayer[]>();
    PLAYER_CATALOG.players.forEach(player => {
      const key = player.fullName.toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), player]);
    });
    const lists = Array.from(groups.values());
    const best = (list: CatalogPlayer[][]) => list.sort((x, y) => Math.max(...y.map(p => p.overall)) - Math.max(...x.map(p => p.overall)))[0];
    const many = best(lists.filter(list => list.length >= 3)) ?? [PLAYER_CATALOG.players[0]];
    const single = best(lists.filter(list => list.length === 1)) ?? [PLAYER_CATALOG.players[0]];
    return { many, single };
  }, []);
}

function CatalogPreview({ mode, versions }: { mode: 'tenho' | 'falta' | 'visitante'; versions: CatalogPlayer[] }) {
  const [selected, setSelected] = useState<CatalogPlayer>(versions[0]);
  // A missing card of a player with several versions still has one the account owns; a lone card has none.
  const owned = mode === 'tenho' ? versions.slice(0, 2) : mode === 'falta' ? versions.slice(1, 2) : [];
  const ownedIds: ReadonlySet<string> | null = mode === 'visitante' ? null : new Set<string>(owned.map(v => v.id));
  const ownership: CatalogOwnership = mode === 'visitante' ? { status: 'guest' }
    : ownedIds!.has(selected.id) ? { status: 'owned', entry: { copies: 5, spare: 4 } } : { status: 'missing' };
  return <CatalogCardRadial player={selected} versions={versions} ownership={ownership} ownedIds={ownedIds} onPickVersion={setSelected} career={filler('Exemplo: no álbum real, estatísticas da carta por dificuldade.')} />;
}

function initialState(): DevState {
  return STATES.find(state => state.hash === location.hash)?.id ?? 'tenho';
}

function textureOf(player: Player) {
  return UNIQUE_STYLE[player.id]?.texture ?? cardTexture(player.rarity, getEvolutionLevel(player), player.specialization);
}

export default function AlbumRadialPage() {
  const [state, setState] = useState<DevState>(initialState);
  const samples = useSamplePlayers();
  const shown: Player = state === 'cat-falta-unica' ? samples.single[0] : state.startsWith('cat-') ? samples.many[0] : card;
  const album = state === 'tenho' ? haveState() : state === 'falta' ? missingState() : null;

  return (
    <div className="flex h-dvh w-full flex-col" style={{ backgroundColor: '#090910' }}>
      <div role="group" aria-label="Estado de teste" className="flex shrink-0 gap-1.5 overflow-x-auto px-3 py-2" style={{ background: '#05050b' }}>
        {STATES.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => { history.replaceState(null, '', item.hash); setState(item.id); }}
            aria-pressed={state === item.id}
            className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold', state === item.id ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line)] text-[var(--ui-text-muted)]')}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        className="min-h-0 flex-1"
        style={{
          backgroundImage: `linear-gradient(180deg,rgba(9,9,16,.55),rgba(9,9,16,.82)),url(${textureOf(shown)})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {album ? (
          <StickerRadialView key={state} card={card} level={album.level} dim={album.dim} accent={getRarityColor(card.rarity)} eyebrow={`Nº 12 · ${PAGE} · Única`} sectors={album.sectors} panels={album.panels} summary={album.summary} />
        ) : (
          <CatalogPreview key={state} versions={state === 'cat-falta-unica' ? samples.single : samples.many} mode={state === 'cat-tenho' ? 'tenho' : state === 'cat-falta' || state === 'cat-falta-unica' ? 'falta' : 'visitante'} />
        )}
      </div>
    </div>
  );
}
