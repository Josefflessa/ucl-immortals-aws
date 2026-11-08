// Dev-only (#tecnico): the coach selection screen of a competition, on its own, to review its phone layout
// (a strip of portraits and one detail card) and the desktop grid without starting a campaign.
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { GameProvider } from '../../contexts/GameContext';
import CoachPage from '../CoachPage';

export default function CoachPickPage() {
  return (
    <AccountProvider>
      <AlbumProvider>
        <GameProvider>
          <CoachPage />
        </GameProvider>
      </AlbumProvider>
    </AccountProvider>
  );
}
