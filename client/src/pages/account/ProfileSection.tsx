import { memo, useEffect, useState } from 'react';
import { Check, Palette, Heart, LogOut, Maximize2, Pencil, Users } from 'lucide-react';
import { useAccount, type AccountProfile, type AchievementsPayload, type ProfileRecordEntry, type ScoreLeaderboardPosition } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import AppearanceEditor from '../../components/account/AppearanceEditor';
import { ShowcaseEditor } from '../../components/account/Achievements';
import DreamTeamCard from '../../components/account/DreamTeamCard';
import StyledName from '../../components/account/StyledName';
import { profileAvatar, ProfileCoverLayer, profileCoverStyle } from '../../components/account/ProfileLook';
import { Button, ConfirmDialog, GameModal, Input, Panel, StatusBanner } from '../../design-system';

import { formatMonthYear, ProfileCareerContent } from './parts';

/** The own profile: cover, career, records, achievements, name editor, appearance and sign-out. */
function ProfileSection({ openProfilePreview }: { openProfilePreview: (profile: AccountProfile) => void }) {
  const { dispatch } = useGame();
  const { account, logout, updateProfile, refreshProfileIfStale, getOwnAchievements, peekOwnAchievements, updateShowcase, peekFriends, getFriends, getOwnRecordHighlights, peekOwnRecordHighlights, getScoreLeaderboardPosition, peekScoreLeaderboardPosition } = useAccount();
  const accountId = account?.id ?? null;
  const [scorePosition, setScorePosition] = useState<ScoreLeaderboardPosition | null>(() => peekScoreLeaderboardPosition());
  const [scorePositionLoading, setScorePositionLoading] = useState(false);
  const [ownRecords, setOwnRecords] = useState<ProfileRecordEntry[]>(() => peekOwnRecordHighlights() ?? []);
  const [ownRecordsLoading, setOwnRecordsLoading] = useState(false);
  const [ownAchievements, setOwnAchievements] = useState<AchievementsPayload | null>(() => peekOwnAchievements());
  const [ownAchievementsLoading, setOwnAchievementsLoading] = useState(false);
  const [showcaseEditorOpen, setShowcaseEditorOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [nameEditorOpen, setNameEditorOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // The friend count in the header starts from the last list the account loaded and is refreshed when the profile opens.
  const [friendCount, setFriendCount] = useState(() => (peekFriends() ?? []).filter(friend => friend.status === 'accepted').length);
  const handleLogout = async () => {
    setLogoutBusy(true);
    setLogoutError('');
    try {
      await logout();
      dispatch({ type: 'SET_PHASE', phase: 'menu' });
    } catch {
      setLogoutError('Não foi possível sair da conta. Tente novamente.');
    } finally {
      setLogoutBusy(false);
    }
  };

  useEffect(() => {
    if (!accountId) return undefined;
    setError('');
    setNotice('');
    let active = true;
    void refreshProfileIfStale().then(refreshed => {
      if (active && !refreshed) setError('Não foi possível atualizar os dados do perfil. Tente abrir esta aba novamente.');
    });
    void getFriends().then(rows => { if (active) setFriendCount(rows.filter(friend => friend.status === 'accepted').length); }).catch(() => { /* keep the count already shown */ });
    const cachedPosition = peekScoreLeaderboardPosition();
    if (cachedPosition) setScorePosition(cachedPosition);
    setScorePositionLoading(!cachedPosition);
    void getScoreLeaderboardPosition().then(setScorePosition).catch(err => setError(err.message)).finally(() => setScorePositionLoading(false));
    const cachedRecords = peekOwnRecordHighlights();
    if (cachedRecords) setOwnRecords(cachedRecords);
    setOwnRecordsLoading(!cachedRecords);
    void getOwnRecordHighlights().then(setOwnRecords).catch(() => { /* the profile still shows without the record highlights */ }).finally(() => setOwnRecordsLoading(false));
    const cachedAchievements = peekOwnAchievements();
    if (cachedAchievements) setOwnAchievements(cachedAchievements);
    setOwnAchievementsLoading(!cachedAchievements);
    void getOwnAchievements()
      .then(payload => { if (active) setOwnAchievements(payload); })
      // The rest of the profile still works without achievements.
      .catch(err => { if (active) { if (!cachedAchievements) setOwnAchievements(null); console.error('[account] conquistas indisponíveis:', err); } })
      .finally(() => { if (active) setOwnAchievementsLoading(false); });
    return () => { active = false; };
  }, [accountId, refreshProfileIfStale, getFriends, getOwnRecordHighlights, peekOwnRecordHighlights, getOwnAchievements, peekOwnAchievements, getScoreLeaderboardPosition, peekScoreLeaderboardPosition]);

  const openNameEditor = () => {
    if (!account) return;
    setNameDraft(account.displayName);
    setNameError('');
    setNameEditorOpen(true);
  };

  const saveDisplayName = async () => {
    const displayName = nameDraft.trim();
    if (!displayName) {
      setNameError('Informe um nome de exibição.');
      return;
    }
    setNameBusy(true);
    setNameError('');
    try {
      await updateProfile({ displayName });
      setNotice('Nome atualizado.');
      setNameEditorOpen(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Não foi possível atualizar o nome.');
    } finally {
      setNameBusy(false);
    }
  };

  if (!account) return null;
  const coverStyle = profileCoverStyle(account.coverKey, account.coverUrl);

  return (
    <>
      {logoutError ? <StatusBanner tone="danger" title="Não foi possível sair">{logoutError}</StatusBanner> : null}
      <Panel className="relative isolate overflow-hidden" style={coverStyle}>
        {/* The cover fills the whole card; it darkens towards the bottom, where the name and numbers sit. */}
        <ProfileCoverLayer coverKey={account.coverKey} coverUrl={account.coverUrl} />
        <div className="relative h-[8.5rem] sm:h-40 lg:h-48 xl:h-60">
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            <Button type="button" intent="ghost" onClick={() => openProfilePreview(account)} aria-label="Visualizar perfil em tela cheia" title="Visualizar perfil em tela cheia" className="size-10 min-h-10 w-10 justify-center border border-white/20 bg-black/55 p-0 text-white backdrop-blur-sm hover:bg-black/75">
              <Maximize2 size={16} aria-hidden="true" />
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" intent="ghost" onClick={() => setAppearanceOpen(true)} aria-label="Personalizar perfil" title="Personalizar perfil" className="size-10 min-h-10 w-10 justify-center border border-white/20 bg-black/55 p-0 text-white backdrop-blur-sm hover:bg-black/75">
                <Palette size={15} aria-hidden="true" />
              </Button>
              <Button type="button" intent="ghost" loading={logoutBusy} onClick={() => setLogoutConfirmOpen(true)} aria-label="Sair da conta" title="Sair da conta" className="size-10 min-h-10 w-10 justify-center border border-red-300/30 bg-black/55 p-0 text-red-200 backdrop-blur-sm hover:bg-red-950/70 sm:w-auto sm:px-3.5">
                {!logoutBusy ? <LogOut size={15} aria-hidden="true" /> : null}<span className="hidden text-xs sm:inline">SAIR</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Who: the avatar, the name and the numbers. Centred on phones. */}
        <div className="relative px-4 pb-5 sm:px-6 lg:px-8 lg:pb-6 xl:px-10 xl:pb-8">
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:gap-5 sm:text-left">
            <div className="-mt-12 shrink-0 sm:-mt-14 xl:-mt-20">
              {profileAvatar(account.avatarUrl, account.avatarKey, account.displayName, account.avatarBackgroundKey, account.avatarFrameKey, 'size-24 sm:size-28 xl:size-40')}
            </div>
            <div className="mt-3 min-w-0 flex-1 sm:mt-0 sm:pb-1">
              <div className="flex min-w-0 items-center justify-center gap-1 sm:justify-start">
                <h1 className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)] sm:text-3xl xl:text-4xl"><StyledName name={account.displayName} styleKey={account.nameStyleKey} /></h1>
                <Button type="button" intent="ghost" aria-label="Editar nome de exibição" title="Editar nome de exibição" onClick={openNameEditor} className="size-9 min-h-9 shrink-0 rounded-full px-0 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"><Pencil size={14} aria-hidden="true" /></Button>
              </div>
              <p className="mt-0.5 truncate text-sm text-[var(--ui-text-soft)]">@{account.username}<span aria-hidden="true" className="mx-1.5 text-[var(--ui-text-faint)]">·</span>Desde {formatMonthYear(account.createdAt)}</p>
            </div>
            <div className="mt-4 flex w-full items-stretch gap-2 sm:mt-0 sm:w-auto sm:pb-1">
              <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex-none sm:px-4">
                <Users size={15} aria-hidden="true" className="text-[var(--ui-text-muted)]" />
                <span className="text-sm font-bold tabular-nums text-[var(--ui-text)]">{friendCount}</span>
                <span className="text-xs text-[var(--ui-text-muted)]">{friendCount === 1 ? 'amigo' : 'amigos'}</span>
              </div>
              <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex-none sm:px-4" aria-label={`${account.likeCount ?? 0} curtidas no perfil`}>
                <Heart size={15} aria-hidden="true" className="text-rose-300" />
                <span className="text-sm font-bold tabular-nums text-[var(--ui-text)]">{account.likeCount ?? 0}</span>
                <span className="text-xs text-[var(--ui-text-muted)]">{(account.likeCount ?? 0) === 1 ? 'curtida' : 'curtidas'}</span>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      {notice ? <StatusBanner tone="success" title="Tudo certo">{notice}</StatusBanner> : null}

      <ProfileCareerContent
        twoColumns
        scorePosition={scorePosition}
        scorePositionLoading={scorePositionLoading}
        competitionsCompleted={account.stats.competitionsCompleted}
        finishCounts={account.stats.finishCounts}
        finishCountsByDifficulty={account.stats.finishCountsByDifficulty}
        records={ownRecords}
        recordsLoading={ownRecordsLoading}
        achievements={ownAchievements}
        achievementsLoading={ownAchievementsLoading}
        onEditShowcase={ownAchievements ? () => setShowcaseEditorOpen(true) : undefined}
        dreamTeam={<DreamTeamCard profile={account} isOwn />}
      />
      {ownAchievements ? (
        <ShowcaseEditor
          open={showcaseEditorOpen}
          onOpenChange={setShowcaseEditorOpen}
          payload={ownAchievements}
          records={ownRecords}
          onSave={async items => {
            // An empty pick goes back to the automatic mural, which the server fills.
            await updateShowcase(items);
            setOwnAchievements(await getOwnAchievements());
          }}
        />
      ) : null}
      <ConfirmDialog
        open={logoutConfirmOpen}
        onOpenChange={setLogoutConfirmOpen}
        title="Sair da conta?"
        description="Seu histórico, recordes e campanha salva continuam guardados na sua conta."
        confirmLabel="Sair"
        onConfirm={() => { setLogoutConfirmOpen(false); void handleLogout(); }}
      />
      <GameModal
        open={nameEditorOpen}
        onOpenChange={open => { setNameEditorOpen(open); if (!open) setNameError(''); }}
        title="EDITAR NOME"
        subtitle="Esse é o nome que aparece no seu perfil, no ranking e para seus amigos."
        size="wide"
        closeLabel="Fechar edição do nome"
        footer={<div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" intent="ghost" disabled={nameBusy} onClick={() => setNameEditorOpen(false)} className="w-full sm:w-auto">CANCELAR</Button><Button type="button" intent="primary" loading={nameBusy} onClick={() => void saveDisplayName()} className="w-full sm:w-auto"><Check size={15} /> SALVAR NOME</Button></div>}
      >
        <div className="min-w-0 space-y-3">
          {nameError ? <StatusBanner tone="danger" title="Não foi possível salvar">{nameError}</StatusBanner> : null}
          <label className="block min-w-0 space-y-2"><span className="ui-kicker">NOME DE EXIBIÇÃO</span><Input autoFocus value={nameDraft} maxLength={40} onChange={event => setNameDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void saveDisplayName(); }} /></label>
          {/* Live preview: big as on the profile, small as in the ranking. */}
          <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-center sm:p-4">
            <div className="w-full min-w-0 overflow-hidden font-ui text-[clamp(1.5rem,8vw,2.25rem)] font-bold leading-tight text-[var(--ui-text)]">{account?.nameStyleKey ? <StyledName name={nameDraft.trim() || 'Seu nome'} styleKey={account.nameStyleKey} className="w-full" /> : <span className="block w-full truncate">{nameDraft.trim() || 'Seu nome'}</span>}</div>
            <div className="mt-2 w-full min-w-0 overflow-hidden text-sm font-bold text-[var(--ui-text)]">{account?.nameStyleKey ? <StyledName name={nameDraft.trim() || 'Seu nome'} styleKey={account.nameStyleKey} size="sm" className="w-full" /> : <span className="block w-full truncate">{nameDraft.trim() || 'Seu nome'}</span>}</div>
          </div>
          <p className="text-xs text-[var(--ui-text-muted)]">O estilo do nome fica em Personalizar, junto com a foto, a moldura e a capa.</p>
        </div>
      </GameModal>
      <AppearanceEditor open={appearanceOpen} onOpenChange={setAppearanceOpen} />
    </>
  );
}

export default memo(ProfileSection);
