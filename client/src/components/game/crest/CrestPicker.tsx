// The crest picker of the phone: a sheet with the search and the league on top and the crests below.
// One tap picks a crest and closes the sheet, so choosing never means scrolling a page and then finding the button.
import { useMemo, useState } from 'react';
import { Ban, Lock } from 'lucide-react';
import { NATIONAL_TEAM_CRESTS, PLAYABLE_CREST_CATALOG, PLAYABLE_CRESTS } from '@shared/game/crests';
import SelectMenu from '../../account/SelectMenu';
import { EmptyState, GameModal, Input } from '../../../design-system';
import { NATIONAL_TEAMS_TAB, leagueOption } from './leagueOptions';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

interface CrestPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedId: string | null;
  /** National-team crests the account has unlocked (the rest show a lock). */
  unlockedIds: readonly string[];
  /** Competição personalizada: só estes escudos entram (null = todos, com as seleções). */
  allowedIds?: readonly string[] | null;
  /** null means "no crest": the club keeps its initials. */
  onPick: (crestId: string | null) => void;
}

export default function CrestPicker({ open, onOpenChange, selectedId, unlockedIds, allowedIds = null, onPick }: CrestPickerProps) {
  const catalog = useMemo(
    () => (allowedIds ? PLAYABLE_CREST_CATALOG.map(group => ({ ...group, crests: group.crests.filter(crest => allowedIds.includes(crest.id)) })).filter(group => group.crests.length > 0) : PLAYABLE_CREST_CATALOG),
    [allowedIds],
  );
  const [openLeague, setOpenLeague] = useState(catalog[0]?.league ?? '');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const nationalOpen = openLeague === NATIONAL_TEAMS_TAB;
  const shown = useMemo(() => {
    if (search) return [...PLAYABLE_CRESTS, ...(allowedIds ? [] : NATIONAL_TEAM_CRESTS)].filter(crest => (!allowedIds || allowedIds.includes(crest.id)) && crest.name.toLowerCase().includes(search));
    if (nationalOpen && !allowedIds) return NATIONAL_TEAM_CRESTS;
    return catalog.find(group => group.league === openLeague)?.crests ?? [];
  }, [search, nationalOpen, openLeague, allowedIds, catalog]);

  const choose = (crestId: string | null) => {
    onPick(crestId);
    onOpenChange(false);
  };

  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      title="Escolha o escudo"
      stickyTop={(
        <div className="flex flex-col gap-2 px-4 pb-3 pt-4">
          <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar clube ou seleção" aria-label="Buscar clube ou seleção" type="search" />
          {!search ? (
            <SelectMenu
              label="Liga"
              value={nationalOpen ? NATIONAL_TEAMS_TAB : openLeague}
              onChange={setOpenLeague}
              appearance="neutral"
              className="w-full"
              buttonClassName="w-full justify-between"
              options={[
                ...(allowedIds ? [] : [leagueOption(NATIONAL_TEAMS_TAB, NATIONAL_TEAM_CRESTS)]),
                ...catalog.map(group => leagueOption(group.league, group.crests)),
              ]}
            />
          ) : null}
        </div>
      )}
    >
      <div className="grid grid-cols-3 gap-2 px-4 pb-6 min-[380px]:grid-cols-4">
        <button
          type="button"
          onClick={() => choose(null)}
          aria-pressed={selectedId === null}
          className={cn('flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center', selectedId === null ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}
        >
          <Ban size={22} aria-hidden="true" className="text-[var(--ui-text-muted)]" />
          <span className="text-[11px] font-semibold leading-tight text-[var(--ui-text-soft)]" style={GAME}>Sem escudo</span>
        </button>
        {shown.map(crest => {
          const unlocked = crest.teamType !== 'national-team' || unlockedIds.includes(crest.id);
          const selected = selectedId === crest.id;
          return (
            <button
              key={crest.id}
              type="button"
              disabled={!unlocked}
              aria-pressed={selected}
              onClick={() => choose(crest.id)}
              title={unlocked ? undefined : 'Conclua o evento Brasil em Campo para desbloquear'}
              className={cn('relative flex min-h-[104px] flex-col items-center justify-start gap-1.5 rounded-xl border px-1.5 py-2.5', selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] shadow-[0_0_12px_rgba(201,168,76,.28)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]', !unlocked && 'cursor-not-allowed opacity-55')}
            >
              <img src={crest.url} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" className={cn('size-11 object-contain', !unlocked && 'grayscale')} style={{ borderRadius: crest.clipToCircle ? '50%' : undefined }} />
              {!unlocked ? <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full border border-white/10 bg-black/75 text-white/80"><Lock size={11} aria-hidden="true" /></span> : null}
              {/* The full name, on up to two lines: a club's name is never cut with an ellipsis. */}
              <span className={cn('w-full text-center text-[11px] font-semibold leading-tight [overflow-wrap:anywhere]', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-soft)]')} style={GAME}>{crest.name}</span>
            </button>
          );
        })}
      </div>
      {search && shown.length === 0 ? <EmptyState className="mx-4" title="Nenhum clube encontrado" description={`Não achamos “${query}”. Confira a grafia ou procure pelo nome curto do clube.`} /> : null}
    </GameModal>
  );
}
