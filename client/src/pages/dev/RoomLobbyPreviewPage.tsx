// Dev-only: a sala de espera online com dados simulados. Query: ?jogadores=1..4 &convidado=1 &personalizada=1 &perfil=0
import { AppShell } from '../../design-system';
import RoomLobby from '../../components/game/RoomLobby';
import { createStandardRules } from '@shared/game/ruleset';

export default function RoomLobbyPreviewPage() {
  const query = new URLSearchParams(location.search);
  const count = Number(query.get('jogadores') ?? 2);
  const players = ['Lessa', 'Marcos', 'Ana', 'Beto'].slice(0, count).map((name, index) => ({
    id: `p${index}`, socketId: `s${index}`, name,
    profile: query.get('perfil') === '0' ? null : { avatarKey: 'olimpo', avatarUrl: ['/avatars/olimpo/zeus.webp', '/avatars/olimpo/ares.webp', '/avatars/olimpo/apolo.webp', '/avatars/olimpo/afrodite.webp'][index], avatarBackgroundKey: 'default', avatarFrameKey: ['ascensao-atena', null, 'ascensao-hades', 'ascensao-hermes'][index], nameStyleKey: index === 0 ? 'olimpo-raio' : index === 2 ? 'olimpo-marmore' : null, coverUrl: ['/profile-covers/arena-crepusculo.webp', null, '/profile-covers/crypt.webp', null][index] },
  }));
  const guest = query.get('convidado') === '1';
  return (
    <AppShell immersive className="relative overflow-hidden">
      <RoomLobby
        roomCode="QWXZ" players={players as never} hostId="p0" socketId={guest ? 's1' : 's0'} isHost={!guest}
        ruleSet={query.get('personalizada') === '1' ? createStandardRules() : null}
        formatSummary="Liga + mata-mata · 36 times · Playoff, oitavas, quartas, semifinal e final" difficulty="gold"
        canInvite onInvite={() => undefined} onEditRules={() => undefined} onStart={() => undefined} menu={<button type="button" className="ui-icon-btn">⋮</button>}
      />
    </AppShell>
  );
}
