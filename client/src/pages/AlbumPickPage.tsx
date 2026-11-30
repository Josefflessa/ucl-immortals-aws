// Modo Personalizado, "Escolher do Álbum": em vez do draft, a pessoa preenche as vagas do elenco com cartas que ela tem,
// uma posição por vez. É a tela do passo "draft" (a fase não muda) quando build.method = 'album'. No solo o elenco vive no estado do jogo;
// na sala ele é montado aqui e mandado pronto ao servidor, que confere cada carta contra o Álbum da conta.
import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { FORMATIONS, POS_PT } from '@shared/game/gameData';
import type { Player } from '@shared/game/gameData';
import { STARTER_SLOTS, squadSizeFor, slotFit, albumPickCandidates, albumPickComplete, albumPickFilled, autofillAlbumPick, placeAlbumCard } from '@shared/game/ruleset';
import { useGame } from '../contexts/GameContext';
import { useAlbum } from '../contexts/AlbumContext';
import OnlineWaitingScreen from '../components/game/OnlineWaitingScreen';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import MiniPitch from '../components/game/draft/MiniPitch';
import PlayerCard from '../components/game/PlayerCard';
import SecondaryBadges from '../components/game/SecondaryBadges';
import { albumFrameReachPx } from '../components/game/AlbumLevelFrame';
import PlayerPortrait from '../components/game/PlayerPortrait';
import { AppShell, Button, Chip, EmptyState, FixedActionBar, Input, Progress, TopBar } from '../design-system';
import { cn } from '../lib/utils';
import { getFormation } from '@shared/game/formationVariants';

const PAGE_SIZE = 24;
const CARD_SCALE = 0.74;
// Espaço para a maior moldura do Álbum em volta de cada carta, como no draft: a moldura nunca cai em cima da vizinha nem é cortada.
const REACH = albumFrameReachPx(200 * CARD_SCALE, 324 * CARD_SCALE);
const slotLabel = (formationId: string, slot: number) => (slot >= STARTER_SLOTS ? 'Banco' : POS_PT[getFormation(formationId)?.positions[slot]?.role ?? ''] ?? '');

export default function AlbumPickPage() {
  const { state, dispatch, submitAlbumSquadOnline } = useGame();
  const { album, loading: albumLoading } = useAlbum();
  const online = state.mode === 'online';
  const me = online ? state.onlinePlayers.find(player => player.socketId === state.socketId) : undefined;
  // Na sala o servidor não manda as cartas do Álbum de ninguém: a tela usa as da própria conta (e o servidor confere de novo ao receber).
  const ownedIds = useMemo(() => Array.from(album?.stickers ?? []).filter(([, sticker]) => sticker.copies > 0).map(([id]) => id), [album]);
  const rules = useMemo(() => (online ? { ...state.ruleSet!, pool: { ...state.ruleSet!.pool, albumIds: ownedIds } } : state.ruleSet!), [online, state.ruleSet, ownedIds]);
  const formation = getFormation(state.selectedFormationId) ?? FORMATIONS[0];
  const size = squadSizeFor(state.ruleSet);
  // Na sala as escolhas ficam aqui até a pessoa confirmar (cada room_update traria o estado do servidor por cima).
  const [localDrafted, setLocalDrafted] = useState<(Player | null | undefined)[]>(() => Array(squadSizeFor(state.ruleSet)).fill(undefined));
  const drafted: readonly (Player | null | undefined)[] = online ? localDrafted : state.draftedPlayers;
  const filled = albumPickFilled(drafted, size);
  const complete = albumPickComplete(drafted, size);
  const firstEmpty = (from: readonly (unknown)[]) => { const index = from.findIndex((card, i) => !card && i < size); return index === -1 ? 0 : index; };
  const [slot, setSlot] = useState(() => firstEmpty(drafted));
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE);
  const [fit, setFit] = useState<'all' | 'natural' | 'secondary'>('all');
  useEffect(() => { setShown(PAGE_SIZE); }, [slot, query, fit]);
  useEffect(() => { setFit('all'); }, [slot]);

  /** As quatro ações da tela: no solo vão ao estado do jogo, na sala mexem no elenco local (e confirmar manda ao servidor). */
  const run = (action: { type: 'ALBUM_PICK_SET'; slot: number; playerId: string } | { type: 'ALBUM_PICK_CLEAR'; slot: number } | { type: 'ALBUM_PICK_AUTOFILL' } | { type: 'ALBUM_PICK_CONFIRM' }) => {
    if (!online) { dispatch(action); return; }
    if (action.type === 'ALBUM_PICK_SET') setLocalDrafted(current => placeAlbumCard(rules, formation.id, current, action.slot, action.playerId) ?? current);
    else if (action.type === 'ALBUM_PICK_CLEAR') setLocalDrafted(current => current.map((card, index) => (index === action.slot ? undefined : card)));
    else if (action.type === 'ALBUM_PICK_AUTOFILL') setLocalDrafted(current => autofillAlbumPick(rules, formation.id, current));
    else if (albumPickComplete(localDrafted, size)) submitAlbumSquadOnline(localDrafted.map(card => card!.id));
  };

  const candidates = useMemo(() => albumPickCandidates(rules, formation.id, slot, drafted), [rules, formation.id, slot, drafted]);
  const naturalCount = candidates.filter(card => slotFit(formation.id, slot, card) === 'natural').length;
  const secondaryCount = candidates.length - naturalCount;
  const byFit = slot >= STARTER_SLOTS || fit === 'all' ? candidates : candidates.filter(card => slotFit(formation.id, slot, card) === fit);
  const q = query.trim().toLowerCase();
  const list = q ? byFit.filter(card => `${card.shortName} ${card.fullName} ${card.club} ${card.nation}`.toLowerCase().includes(q)) : byFit;
  // O nível e o bônus de página do Álbum congelados ao iniciar, como nas opções do draft: é o que a carta mostra e o que ela vale na competição.
  const levels = state.competitionAlbumLevelSnapshot;
  const pages = state.competitionAlbumPageBonusSnapshot;
  const withAlbum = (card: (typeof list)[number]): (typeof list)[number] => ({ ...card, competitionAlbumLevel: levels?.[card.id] ?? 0, competitionAlbumPageBonus: pages?.[card.id] ?? 0 });

  const pick = (playerId: string) => {
    run({ type: 'ALBUM_PICK_SET', slot, playerId });
    // Depois de escolher, vai para a próxima vaga vazia (os titulares primeiro) e traz a vaga para a vista na faixa.
    const next = drafted.map((card, index) => (index === slot ? { id: playerId } : card));
    const target = next.findIndex(card => !card);
    if (target !== -1) setSlot(target);
  };
  const target = slot < STARTER_SLOTS ? slot : null;
  const placement = formation.positions.map((_, index) => drafted[index]);

  // Na sala, depois de mandar o elenco espera os demais (o servidor segue quando todos mandam, ou depois de alguns minutos).
  if (online && me?.ready) return <OnlineWaitingScreen message="Seu elenco está pronto. Aguardando os demais jogadores…" headerRight={<CompetitionExitControl />} />;

  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={(
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--ui-text-faint)]">Elenco</span>
            <span className="font-display text-lg tabular-nums text-[var(--ui-text)]">{filled}</span>
            <span className="text-xs text-[var(--ui-text-faint)]">/ {size}</span>
          </div>
          <CompetitionExitControl />
        </div>
      )} />
      <Progress value={(filled / size) * 100} max={100} tone="brand" className="h-1 rounded-none" aria-label={`Elenco montado: ${filled} de ${size} vagas`} />

      <div className="ui-shell flex-1 py-4 pb-32 xl:grid xl:grid-cols-[360px_minmax(0,1fr)] xl:gap-6">
        {/* As vagas: o campinho e a lista de posições. */}
        <section aria-label="Vagas do elenco" className="flex flex-col gap-3 max-xl:mb-5">
          <div className="flex items-center gap-4">
            <MiniPitch formation={formation} players={placement} target={target} width={112} />
            <div className="min-w-0">
              <h1 className="ui-title">Escolha do seu Álbum</h1>
              <p className="ui-subtitle">{formation.name}. Toque numa vaga e escolha uma carta que você tem.</p>
              <p className="mt-1 text-[12px] tabular-nums text-[var(--ui-text-muted)]">Titulares {drafted.slice(0, STARTER_SLOTS).filter(Boolean).length}/{STARTER_SLOTS}{size > STARTER_SLOTS ? ` · Reservas ${drafted.slice(STARTER_SLOTS, size).filter(Boolean).length}/${size - STARTER_SLOTS}` : ''}</p>
            </div>
          </div>
          {/* No celular as vagas correm numa faixa, para as cartas ficarem logo abaixo sem rolar uma lista de vagas. */}
          <div className="-mx-[var(--ui-gutter)] flex snap-x gap-2 overflow-x-auto px-[var(--ui-gutter)] pb-1 xl:mx-0 xl:grid xl:snap-none xl:grid-cols-2 xl:overflow-visible xl:px-0 xl:pb-0" role="group" aria-label="Posições">
            {Array.from({ length: size }, (_, index) => {
              const card = drafted[index];
              const active = index === slot;
              return (
                <div key={index} className={cn('relative flex min-h-14 w-[9.5rem] shrink-0 snap-start items-center gap-2 rounded-xl border p-2 transition-colors xl:w-auto xl:shrink', active ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}>
                  <button type="button" onClick={() => setSlot(index)} aria-pressed={active} aria-label={card ? `${slotLabel(formation.id, index)}: ${card.shortName}. Trocar` : `${slotLabel(formation.id, index)}: vazia. Escolher`} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--ui-panel-inset)]">
                      {card ? <PlayerPortrait playerId={card.id} alt="" lowRes className="size-full object-cover" style={{ objectPosition: 'center top', scale: '1.2' }} fallback={<span className="text-xs">⚽</span>} /> : <Plus size={16} aria-hidden="true" className="text-[var(--ui-text-faint)]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10.5px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{slotLabel(formation.id, index)}{card && slotFit(formation.id, index, card) === 'secondary' ? <span className="text-[var(--ui-warning)]"> · 2ª pos.</span> : null}</span>
                      <span className={cn('block truncate text-[13px] font-bold', card ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]')}>{card ? card.shortName : 'Escolher'}</span>
                    </span>
                    {card ? <span className="font-display text-lg tabular-nums text-[var(--ui-text-soft)]">{card.overall}</span> : null}
                  </button>
                  {card ? (
                    <button type="button" onClick={() => { run({ type: 'ALBUM_PICK_CLEAR', slot: index }); setSlot(index); }} aria-label={`Tirar ${card.shortName} do elenco`} className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] active:bg-[var(--ui-danger-soft)]">
                      <X size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* As cartas do Álbum que jogam na vaga escolhida. */}
        <section aria-label="Cartas do seu Álbum" className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[22px] uppercase leading-none tracking-caps text-[var(--ui-text)]">{slot >= STARTER_SLOTS ? 'Banco: qualquer carta' : `Posição: ${slotLabel(formation.id, slot)}`}</h2>
            <span className="text-[12.5px] tabular-nums text-[var(--ui-text-muted)]">{list.length} {list.length === 1 ? 'carta' : 'cartas'}</span>
          </div>
          <p className="mb-3 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">
            {slot >= STARTER_SLOTS ? 'O banco aceita qualquer carta do seu Álbum.' : 'Entram as cartas que jogam nessa posição, as naturais e as que a têm como segunda posição. As de segunda posição vêm marcadas.'}
          </p>
          {slot < STARTER_SLOTS && secondaryCount > 0 ? (
            <div role="group" aria-label="Tipo de posição" className="mb-3 flex flex-wrap gap-2">
              <Chip selected={fit === 'all'} onClick={() => setFit('all')}>Todas ({candidates.length})</Chip>
              <Chip selected={fit === 'natural'} onClick={() => setFit('natural')}>Posição natural ({naturalCount})</Chip>
              <Chip selected={fit === 'secondary'} onClick={() => setFit('secondary')}>2ª posição ({secondaryCount})</Chip>
            </div>
          ) : null}
          <label className="relative mb-3 block">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
            <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nome, clube ou país" aria-label="Buscar nas cartas do Álbum" className="w-full pl-9" />
          </label>
          {list.length === 0 && (!album || albumLoading) && ownedIds.length === 0 ? (
            <p role="status" className="py-8 text-center text-[13px] text-[var(--ui-text-muted)]">Carregando seu Álbum…</p>
          ) : list.length === 0 ? (
            <EmptyState title="Nenhuma carta para essa vaga" description={q ? 'Nenhuma carta com esse nome.' : 'Seu Álbum não tem mais cartas que joguem nessa posição, com os filtros das regras. Tire uma carta de outra vaga ou libere mais cartas nas regras.'} />
          ) : (
            <>
              <div className="grid grid-cols-2 justify-items-center sm:grid-cols-3 xl:grid-cols-4" style={{ columnGap: REACH.left + REACH.right + 12, rowGap: REACH.top + REACH.bottom + 12, paddingTop: REACH.top, marginBottom: REACH.bottom + 16 }}>
                {list.slice(0, shown).map(card => {
                  const second = slotFit(formation.id, slot, card) === 'secondary';
                  return (
                    <div key={card.id} className="flex flex-col items-center">
                      <div className="relative flex w-fit">
                        <PlayerCard player={withAlbum(card)} lite showAlbumLevel scale={CARD_SCALE} onClick={() => pick(card.id)} />
                        <SecondaryBadges player={card} scale={CARD_SCALE} />
                      </div>
                      {slot < STARTER_SLOTS ? (
                        <span className={cn('mt-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold leading-tight', second ? 'bg-[var(--ui-warning-soft)] text-[var(--ui-warning)]' : 'text-[var(--ui-text-faint)]')} style={{ marginTop: REACH.bottom + 6 }}>
                          {second ? `2ª posição · natural ${POS_PT[card.position] ?? card.position}` : 'Posição natural'}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {list.length > shown ? <div className="mt-5 flex justify-center"><Button intent="secondary" onClick={() => setShown(value => value + PAGE_SIZE)}>Mostrar mais ({list.length - shown})</Button></div> : null}
            </>
          )}
        </section>
      </div>

      <FixedActionBar>
        <Button intent="secondary" size="large" onClick={() => run({ type: 'ALBUM_PICK_AUTOFILL' })} disabled={complete} title="Completa as vagas vazias com as melhores cartas do seu Álbum" className="min-w-0 flex-1">Completar vagas</Button>
        <Button intent="primary" size="large" onClick={() => run({ type: 'ALBUM_PICK_CONFIRM' })} disabled={!complete} className="min-w-0 flex-1">Confirmar elenco</Button>
      </FixedActionBar>
    </AppShell>
  );
}
