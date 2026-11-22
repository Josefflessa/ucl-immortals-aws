// The account area: profile, rankings, history and friends. The page only decides what to show; each section lives in
// `pages/account/` with its own state and loading, so a response arriving for one section does not re-render the others.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, type AccountProfile, type CompetitionHistoryEntry } from '../contexts/AccountContext';
import { useGame, type AccountSection } from '../contexts/GameContext';
import { profileAvatar, ProfileCoverLayer, profileCoverStyle } from '../components/account/ProfileLook';
import StyledName from '../components/account/StyledName';
import ReportPage from './ReportPage';
import AuthPanel from './account/AuthPanel';
import FriendsSection from './account/FriendsSection';
import HistorySection, { type HistoryKind } from './account/HistorySection';
import ProfileSection from './account/ProfileSection';
import RankingsSection from './account/RankingsSection';
import { AppShell, GameModal, PageContainer, Skeleton, TabPanel, Tabs, TopBar } from '../design-system';

export default function AccountPage() {
  const { state } = useGame();
  const { account, loading } = useAccount();
  const tab: AccountSection = state.accountSection;
  const [selectedHistory, setSelectedHistory] = useState<CompetitionHistoryEntry | null>(null);
  // Fica aqui para a aba escolhida sobreviver a abrir um relatório e voltar.
  const [historyKind, setHistoryKind] = useState<HistoryKind>('standard');
  useEffect(() => {
    if (tab !== 'history') setSelectedHistory(null);
  }, [tab]);

  // Full-screen preview of a profile (own or a friend's), shared by the profile and the friends sections.
  const [profilePreviewProfile, setProfilePreviewProfile] = useState<AccountProfile | null>(null);
  const profilePreviewOpenRef = useRef(false);
  const profilePreviewOwnsFullscreen = useRef(false);
  const releaseProfileFullscreen = useCallback(() => {
    if (!profilePreviewOwnsFullscreen.current) return;
    profilePreviewOwnsFullscreen.current = false;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  const openProfilePreview = useCallback((profile: AccountProfile) => {
    profilePreviewOpenRef.current = true;
    setProfilePreviewProfile(profile);
    if (!document.fullscreenEnabled || document.fullscreenElement) return;
    void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      profilePreviewOwnsFullscreen.current = true;
      if (!profilePreviewOpenRef.current) {
        releaseProfileFullscreen();
      }
    }).catch(() => {});
  }, [releaseProfileFullscreen]);
  const changeProfilePreview = (open: boolean) => {
    profilePreviewOpenRef.current = open;
    if (!open) {
      setProfilePreviewProfile(null);
      releaseProfileFullscreen();
    }
  };
  useEffect(() => () => releaseProfileFullscreen(), [releaseProfileFullscreen]);

  if (loading) {
    return <AppShell>{account ? null : <TopBar title="UCL IMMORTALS" />}<PageContainer narrow className="space-y-4 py-8"><Skeleton className="h-40 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-64 w-full" /></PageContainer></AppShell>;
  }

  if (!account) return <AuthPanel />;

  if (tab === 'history' && selectedHistory) {
    return <ReportPage
      key={selectedHistory.id}
      historyEntry={selectedHistory}
      hideTopBar
      onHistoryBack={() => {
        setSelectedHistory(null);
        window.scrollTo(0, 0);
      }}
    />;
  }

  return (
    <AppShell>
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <Tabs value={tab}>
          <TabPanel value="profile" className="space-y-5 pt-0"><ProfileSection openProfilePreview={openProfilePreview} /></TabPanel>
          <TabPanel value="records" className="space-y-5 pt-0"><RankingsSection openProfilePreview={openProfilePreview} /></TabPanel>
          <TabPanel value="history" className="space-y-5 pt-0"><HistorySection onSelect={setSelectedHistory} kind={historyKind} onKindChange={setHistoryKind} /></TabPanel>
          <TabPanel value="friends" className="space-y-5 pt-0"><FriendsSection openProfilePreview={openProfilePreview} /></TabPanel>
        </Tabs>
      </PageContainer>
      <GameModal
        open={profilePreviewProfile !== null}
        onOpenChange={changeProfilePreview}
        size="full"
        title={<span className="sr-only">Perfil de {profilePreviewProfile?.displayName ?? 'jogador'} em tela cheia</span>}
        closeLabel="Fechar visualização do perfil"
        bodyClassName="!p-0"
      >
        {profilePreviewProfile ? <div className="relative flex size-full min-h-full items-center justify-center overflow-hidden bg-black">
          <div className="profile-preview-stage relative isolate flex items-center justify-center" style={profileCoverStyle(profilePreviewProfile.coverKey, profilePreviewProfile.coverUrl, false)}>
            <ProfileCoverLayer coverKey={profilePreviewProfile.coverKey} coverUrl={profilePreviewProfile.coverUrl} dim={false} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0" style={{ background: 'linear-gradient(180deg, rgba(7,9,16,.06), rgba(7,9,16,.2) 58%, rgba(7,9,16,.48)), linear-gradient(90deg, rgba(7,9,16,.12), transparent 70%)' }} />
            <div className="relative z-10 flex size-full flex-col items-center justify-center gap-4 px-5 py-4 text-center sm:gap-8 sm:px-8 sm:py-8">
              <div className="drop-shadow-[0_5px_16px_rgba(0,0,0,.45)]">{profileAvatar(profilePreviewProfile.avatarUrl, profilePreviewProfile.avatarKey, profilePreviewProfile.displayName, profilePreviewProfile.avatarBackgroundKey, profilePreviewProfile.avatarFrameKey, 'size-28 sm:size-48 md:size-56')}</div>
              <h1 className="max-w-[90vw] font-ui text-3xl font-bold text-white drop-shadow-[0_3px_16px_rgba(0,0,0,.85)] sm:text-6xl">
                <StyledName name={profilePreviewProfile.displayName} styleKey={profilePreviewProfile.nameStyleKey} className="text-3xl sm:text-6xl" />
              </h1>
            </div>
          </div>
        </div> : null}
      </GameModal>
    </AppShell>
  );
}
