// The account area: profile, rankings, history and friends. The page only decides what to show; each section lives in
// `pages/account/` with its own state and loading, so a response arriving for one section does not re-render the others.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { AppShell, GameModal, IconButton, PageContainer, Skeleton, TabPanel, Tabs, TopBar } from '../design-system';
import { RotateCw } from 'lucide-react';

export default function AccountPage() {
  const { state } = useGame();
  return <AccountSectionPage tab={state.accountSection} />;
}

export const AccountSectionPage = memo(function AccountSectionPage({ tab, active = true }: { tab: AccountSection; active?: boolean }) {
  const { account, loading } = useAccount();
  const [selectedHistory, setSelectedHistory] = useState<CompetitionHistoryEntry | null>(null);
  // Fica aqui para a aba escolhida sobreviver a abrir um relatório e voltar.
  const [historyKind, setHistoryKind] = useState<HistoryKind>('standard');
  useEffect(() => {
    if (tab !== 'history') setSelectedHistory(null);
  }, [tab]);
  // Opening an archived report does not change the game phase, so GameRouter's scroll reset does not run.
  useLayoutEffect(() => {
    if (tab === 'history' && selectedHistory) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [tab, selectedHistory]);

  // Full-screen preview of a profile (own or a friend's), shared by the profile and the friends sections.
  const [profilePreviewProfile, setProfilePreviewProfile] = useState<AccountProfile | null>(null);
  const [profilePreviewRotated, setProfilePreviewRotated] = useState(false);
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
      // Se a orientação estava travada, solta para o giro do celular valer aqui.
      try { screen.orientation.unlock(); } catch { /* sem suporte */ }
      if (!profilePreviewOpenRef.current) {
        releaseProfileFullscreen();
      }
    }).catch(() => {});
  }, [releaseProfileFullscreen]);
  const changeProfilePreview = (open: boolean) => {
    profilePreviewOpenRef.current = open;
    if (!open) {
      setProfilePreviewProfile(null);
      setProfilePreviewRotated(false);
      releaseProfileFullscreen();
    }
  };
  useEffect(() => {
    if (!active) { profilePreviewOpenRef.current = false; setProfilePreviewProfile(null); setProfilePreviewRotated(false); releaseProfileFullscreen(); }
  }, [active, releaseProfileFullscreen]);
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
      <PageContainer data-tab-slide-content wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <Tabs value={tab}>
          <TabPanel value="profile" className="space-y-5 pt-0"><ProfileSection openProfilePreview={openProfilePreview} /></TabPanel>
          <TabPanel value="records" className="space-y-5 pt-0"><RankingsSection active={active} openProfilePreview={openProfilePreview} /></TabPanel>
          <TabPanel value="history" className="space-y-5 pt-0"><HistorySection onSelect={setSelectedHistory} kind={historyKind} onKindChange={setHistoryKind} /></TabPanel>
          <TabPanel value="friends" className="space-y-5 pt-0"><FriendsSection active={active} openProfilePreview={openProfilePreview} /></TabPanel>
        </Tabs>
      </PageContainer>
      <GameModal
        open={active && profilePreviewProfile !== null}
        onOpenChange={changeProfilePreview}
        size="full"
        title={<span className="sr-only">Perfil de {profilePreviewProfile?.displayName ?? 'jogador'} em tela cheia</span>}
        closeLabel="Fechar visualização do perfil"
        className={profilePreviewRotated ? 'profile-preview--rotated' : undefined}
        headerExtra={<IconButton className="profile-preview-rotate" label={profilePreviewRotated ? 'Voltar à visualização normal' : 'Ver perfil na horizontal'} aria-pressed={profilePreviewRotated} onClick={() => setProfilePreviewRotated(value => !value)}><RotateCw size={20} aria-hidden="true" /></IconButton>}
        bodyClassName="!p-0"
      >
        {profilePreviewProfile ? <div className="relative flex size-full min-h-full items-center justify-center overflow-hidden bg-black">
          <div className="flex size-full items-center justify-center">
            <div className="profile-preview-stage relative isolate flex items-center justify-center" style={profileCoverStyle(profilePreviewProfile.coverKey, profilePreviewProfile.coverUrl, false)}>
              <ProfileCoverLayer coverKey={profilePreviewProfile.coverKey} coverUrl={profilePreviewProfile.coverUrl} dim={false} />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0" style={{ background: 'linear-gradient(180deg, rgba(7,9,16,.06), rgba(7,9,16,.2) 58%, rgba(7,9,16,.48)), linear-gradient(90deg, rgba(7,9,16,.12), transparent 70%)' }} />
              <div className="relative z-10 flex size-full flex-col items-center justify-center gap-[5cqh] px-[4cqh] pb-[6cqh] pt-[14cqh] text-center">
                <div className="drop-shadow-[0_5px_16px_rgba(0,0,0,.45)]">{profileAvatar(profilePreviewProfile.avatarUrl, profilePreviewProfile.avatarKey, profilePreviewProfile.displayName, profilePreviewProfile.avatarBackgroundKey, profilePreviewProfile.avatarFrameKey, 'size-[40cqh]')}</div>
                <h1 className="max-w-[90%] font-ui font-bold text-white drop-shadow-[0_3px_16px_rgba(0,0,0,.85)]" style={{ fontSize: '11cqh', lineHeight: 1.1 }}>
                  <StyledName name={profilePreviewProfile.displayName} styleKey={profilePreviewProfile.nameStyleKey} className="text-[11cqh]" />
                </h1>
              </div>
            </div>
          </div>
        </div> : null}
      </GameModal>
    </AppShell>
  );
});
