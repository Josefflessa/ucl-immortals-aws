// Modo Personalizado, "Escolher do Álbum": em vez do draft, a pessoa preenche as vagas do elenco com cartas que ela tem,
// uma posição por vez. É a tela do passo "draft" (a fase não muda) quando build.method = 'album'. No solo o elenco vive no estado do jogo;
// na sala ele é montado aqui e mandado pronto ao servidor, que confere cada carta contra o Álbum da conta.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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
import PlayerAvatar from '../components/game/PlayerAvatar';
import DraftTabs, { type DraftTab } from '../components/game/draft/DraftTabs';
import TeamView from '../components/game/draft/TeamView';
import { AppShell, Badge, Button, Chip, EmptyState, FixedActionBar, Input, Panel, Progress, SectionHeader, TopBar } from '../design-system';
import { cn } from '../lib/utils';
import { getFormation } from '@shared/game/formationVariants';

const PAGE_SIZE = 18;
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
  const [view, setView] = useState<DraftTab>('options');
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
  const naturalCount = useMemo(() => candidates.filter(card => slotFit(formation.id, slot, card) === 'natural').length, [candidates, formation.id, slot]);
  const secondaryCount = candidates.length - naturalCount;
  // A busca usa o valor adiado: a digitação responde na hora e a grade de cartas (a parte pesada) acompanha logo depois.
  const q = useDeferredValue(query).trim().toLowerCase();
  const list = useMemo(() => {
    const byFit = slot >= STARTER_SLOTS || fit === 'all' ? candidates : candidates.filter(card => slotFit(formation.id, slot, card) === fit);
    return q ? byFit.filter(card => `${card.shortName} ${card.fullName} ${card.club} ${card.nation}`.toLowerCase().includes(q)) : byFit;
  }, [candidates, slot, fit, formation.id, q]);
  // O nível e o bônus de página do Álbum congelados ao iniciar, como nas opções do draft: é o que a carta mostra e o que ela vale na competição.
  const levels = state.competitionAlbumLevelSnapshot;
  const pages = state.competitionAlbumPageBonusSnapshot;

  const pick = (playerId: string) => {
    run({ type: 'ALBUM_PICK_SET', slot, playerId });
    // Depois de escolher, vai para a próxima vaga vazia (os titulares primeiro) e traz a vaga para a vista na faixa.
    const next = drafted.map((card, index) => (index === slot ? { id: playerId } : card));
    const target = next.findIndex(card => !card);
    if (target !== -1) setSlot(target);
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;
  // As cartas só se refazem quando a lista, a vaga ou os níveis mudam (não a cada tecla da busca nem a cada render da tela).
  const cards = useMemo(() => list.slice(0, shown).map(card => (
    <div key={card.id} className="flex flex-col items-center">
      <div className="relative flex w-fit">
        <PlayerCard player={{ ...card, competitionAlbumLevel: levels?.[card.id] ?? 0, competitionAlbumPageBonus: pages?.[card.id] ?? 0 }} lite showAlbumLevel scale={CARD_SCALE} onClick={() => pickRef.current(card.id)} />
        <SecondaryBadges player={card} scale={CARD_SCALE} />
      </div>
      {slot < STARTER_SLOTS && slotFit(formation.id, slot, card) === 'secondary' ? (
        <Badge tone="warning" style={{ marginTop: REACH.bottom + 6 }}>2ª posição · natural {POS_PT[card.position] ?? card.position}</Badge>
      ) : null}
    </div>
  )), [list, shown, slot, formation.id, levels, pages]);
  const target = slot < STARTER_SLOTS ? slot : null;
  const placement = formation.positions.map((_, index) => drafted[index]);
  const counters = [
    { label: 'Titulares', value: drafted.slice(0, STARTER_SLOTS).filter(Boolean).length, total: STARTER_SLOTS },
    { label: 'Banco', value: drafted.slice(STARTER_SLOTS, size).filter(Boolean).length, total: size - STARTER_SLOTS },
  ];

  // Na sala, depois de mandar o elenco espera os demais (o servidor segue quando todos mandam, ou depois de alguns minutos).
  if (online && me?.ready) return <OnlineWaitingScreen message="Seu elenco está pronto. Aguardando os demais jogadores…" headerRight={<CompetitionExitControl />} />;

  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<div className="ml-auto"><CompetitionExitControl /></div>} />

      <div className="ui-shell flex-1 py-4 pb-32">
        <SectionHeader
          title="Escolha do seu Álbum"
          kicker={formation.name}
          actions={(
            <div className="w-32 sm:w-40" role="group" aria-label={`Elenco montado: ${filled} de ${size} vagas`}>
              <div className="mb-1 flex items-baseline justify-between text-xs text-[var(--ui-text-faint)]">
                <span>Elenco</span>
                <span><span className="font-display text-lg tabular-nums text-[var(--ui-text)]">{filled}</span> / {size}</span>
              </div>
              <Progress value={filled} max={size} tone={complete ? 'success' : 'brand'} className="h-1.5" aria-hidden="true" />
            </div>
          )}
        />

        <DraftTabs className="mt-4 max-w-md" tabs={[{ id: 'options', label: 'Escolher cartas' }, { id: 'team', label: 'Meu elenco', badge: `${filled}/${size}` }]} value={view} onChange={setView} />
        <div className="mt-4">
          {view === 'options' ? (
          <div className="xl:grid xl:grid-cols-[380px_minmax(0,1fr)] xl:items-start xl:gap-6">
          {/* As vagas: o campinho, os contadores e a lista de posições. No celular a lista corre numa faixa, para as cartas ficarem logo abaixo. */}
          <Panel density="compact" aria-label="Vagas do elenco" className="flex flex-col gap-3 max-xl:mb-4 max-xl:border-0 max-xl:bg-transparent max-xl:p-0 max-xl:shadow-none xl:sticky xl:top-4">
            <div className="flex items-center gap-4 max-xl:hidden">
              <MiniPitch formation={formation} players={placement} target={target} width={100} />
              <dl className="grid flex-1 grid-cols-2 gap-2 text-center">
                {counters.map(({ label, value, total }) => (
                  <div key={label} className="rounded-lg bg-[var(--ui-panel-inset)] px-2 py-2">
                    <dt className="text-[10.5px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{label}</dt>
                    <dd className="font-display text-xl tabular-nums text-[var(--ui-text)]">{value}<span className="text-sm text-[var(--ui-text-faint)]">/{total}</span></dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="flex snap-x gap-2 overflow-x-auto pb-1 xl:mx-0 xl:max-h-[calc(100dvh-27rem)] xl:min-h-64 xl:snap-none xl:flex-col xl:gap-1.5 xl:overflow-y-auto xl:overflow-x-hidden xl:pb-0 xl:pr-1" role="group" aria-label="Posições">
              {Array.from({ length: size }, (_, index) => {
                const card = drafted[index];
                const active = index === slot;
                return (
                  <div key={index} className="contents">
                    {index === STARTER_SLOTS ? <div className="mt-1.5 hidden items-center gap-2 text-[10.5px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)] xl:flex">Banco<span className="h-px flex-1 bg-[var(--ui-line-subtle)]" /></div> : null}
                    <div className={cn('flex min-h-12 w-max min-w-44 shrink-0 snap-start items-center rounded-xl border transition-colors xl:w-auto xl:shrink', active ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]', !card && !active && 'border-dashed')}>
                      <button type="button" onClick={() => setSlot(index)} aria-pressed={active} aria-label={card ? `${slotLabel(formation.id, index)}: ${card.shortName}. Trocar` : `${slotLabel(formation.id, index)}: vazia. Escolher`} className="flex min-w-0 flex-1 items-center gap-2 p-1.5 text-left">
                        <span className={cn('grid h-9 w-10 shrink-0 place-items-center rounded-lg font-display text-sm uppercase tracking-caps', active ? 'bg-[var(--ui-brand)] text-[var(--ui-bg)]' : 'bg-[var(--ui-panel-inset)] text-[var(--ui-text-soft)]')}>{slotLabel(formation.id, index)}</span>
                        {card ? <PlayerAvatar playerId={card.id} photoUrl={card.photoUrl} rarity={card.rarity} size={36} ring={false} /> : null}
                        <span className="min-w-0 flex-1">
                          <span className={cn('block whitespace-nowrap text-[13px] font-bold leading-tight', card ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]')}>{card ? card.shortName : 'Escolher'}</span>
                          {card && slotFit(formation.id, index, card) === 'secondary' ? <span className="block whitespace-nowrap text-[10.5px] font-bold leading-tight text-[var(--ui-warning)]">2ª posição</span> : null}
                        </span>
                        {card ? <span className="shrink-0 font-display text-lg tabular-nums text-[var(--ui-text-soft)]">{card.overall}</span> : <Plus size={15} aria-hidden="true" className="mr-1 shrink-0 text-[var(--ui-text-faint)]" />}
                      </button>
                      {card ? (
                        <button type="button" onClick={() => { run({ type: 'ALBUM_PICK_CLEAR', slot: index }); setSlot(index); }} aria-label={`Tirar ${card.shortName} do elenco`} className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)] active:bg-[var(--ui-danger-soft)]">
                          <X size={15} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* As cartas do Álbum que jogam na vaga escolhida. */}
          <section aria-label="Cartas do seu Álbum" className="min-w-0">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="ui-kicker">{slot >= STARTER_SLOTS ? 'Banco, qualquer posição' : 'Titular'}</div>
                <h2 className="font-display text-[26px] uppercase leading-none tracking-caps text-[var(--ui-text)]">{slotLabel(formation.id, slot)}</h2>
              </div>
              <span className="pb-0.5 text-[12.5px] tabular-nums text-[var(--ui-text-muted)]">{list.length} {list.length === 1 ? 'carta' : 'cartas'}</span>
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <label className="relative min-w-52 flex-1">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
                <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nome, clube ou país" aria-label="Buscar nas cartas do Álbum" className="w-full pl-9" />
              </label>
              {slot < STARTER_SLOTS && secondaryCount > 0 ? (
                <div role="group" aria-label="Tipo de posição" className="-mx-[var(--ui-gutter)] flex gap-2 overflow-x-auto px-[var(--ui-gutter)] sm:mx-0 sm:px-0">
                  <Chip className="shrink-0" selected={fit === 'all'} onClick={() => setFit('all')}>Todas {candidates.length}</Chip>
                  <Chip className="shrink-0" selected={fit === 'natural'} onClick={() => setFit('natural')}>Natural {naturalCount}</Chip>
                  <Chip className="shrink-0" selected={fit === 'secondary'} onClick={() => setFit('secondary')}>2ª posição {secondaryCount}</Chip>
                </div>
              ) : null}
            </div>
            {list.length === 0 && (!album || albumLoading) && ownedIds.length === 0 ? (
              <p role="status" className="py-8 text-center text-[13px] text-[var(--ui-text-muted)]">Carregando seu Álbum…</p>
            ) : list.length === 0 ? (
              <EmptyState title="Nenhuma carta para essa vaga" description={q ? 'Nenhuma carta com esse nome.' : 'Seu Álbum não tem mais cartas que joguem nessa posição, com os filtros das regras. Tire uma carta de outra vaga ou libere mais cartas nas regras.'} />
            ) : (
              <>
                <div className="grid grid-cols-2 justify-items-center [column-gap:var(--gx)] sm:grid-cols-3 xl:[column-gap:12px] xl:[grid-template-columns:repeat(auto-fill,minmax(var(--w),1fr))]" style={{ '--gx': `${REACH.left + REACH.right + 12}px`, '--w': `${Math.round(200 * CARD_SCALE) + REACH.left + REACH.right}px`, rowGap: REACH.top + REACH.bottom + 12, paddingTop: REACH.top, marginBottom: REACH.bottom + 16 } as CSSProperties}>
                  {cards}
                </div>
                {list.length > shown ? <div className="mt-5 flex justify-center"><Button intent="secondary" onClick={() => setShown(value => value + PAGE_SIZE)}>Mostrar mais ({list.length - shown})</Button></div> : null}
              </>
            )}
          </section>
          </div>
          ) : <TeamView formation={formation} drafted={drafted} coachId={state.selectedCoachId} className="mx-auto max-w-xl px-0" />}
        </div>
      </div>

      <FixedActionBar>
        <Button intent="secondary" size="large" onClick={() => run({ type: 'ALBUM_PICK_AUTOFILL' })} disabled={complete} title="Completa as vagas vazias com as melhores cartas do seu Álbum" className="min-w-0 flex-1">Completar vagas</Button>
        <Button intent="primary" size="large" onClick={() => run({ type: 'ALBUM_PICK_CONFIRM' })} disabled={!complete} className="min-w-0 flex-1">Confirmar elenco</Button>
      </FixedActionBar>
    </AppShell>
  );
}
