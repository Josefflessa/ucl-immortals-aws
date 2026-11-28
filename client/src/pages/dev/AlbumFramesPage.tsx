// Dev-only (#molduras): the album level frame (★1–★5) on a card, big and compact, plain and with
// one or two special traits (which recolour the ring), to review a themed edition of the frame
// next to the standard one.
import { useState } from 'react';
import type { Player } from '@shared/game/gameData';
import type { Team } from '@shared/game/gameEngine';
import GoalCelebration, { type GoalMoment } from '../../components/game/match/GoalCelebration';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import { BANNER_3_UNIQUE_CARDS } from '@shared/game/players/halloweenBannerCards';
import PlayerCard from '../../components/game/PlayerCard';
import type { AlbumLevel } from '../../components/game/AlbumLevelFrame';
import { DevOwnedItemsContext } from '../../contexts/AlbumContext';

const LEVELS: AlbumLevel[] = [1, 2, 3, 4, 5];
const suarez = BANNER_3_UNIQUE_CARDS[0];
const kane = ALL_UNIQUE_CARDS.find(card => card.id === 'kane_ballon_dor_2026_unico') as Player;
const lampard = ALL_UNIQUE_CARDS.find(card => card.id === 'lampard_unico') as Player;
const haaland = ALL_UNIQUE_CARDS.find(card => card.id === 'haaland_valhalla_unico') as Player;
const mbappe = ALL_UNIQUE_CARDS.find(card => card.id === 'mbappe_olimpo_unico') as Player;
const maradona = ALL_UNIQUE_CARDS.find(card => card.id === 'maradona_olimpo_unico') as Player;
const standard =ALL_UNIQUE_CARDS.find(card => card.id === 'rai_unico') ?? ALL_UNIQUE_CARDS[0];
// Kane's frame set is bought separately; the preview treats it as owned.
const OWNED_ITEMS = new Set(['kane-card-frame-set', 'olimpo-card-frame-set']);

const ROWS: Array<{ title: string; player: Player }> = [
  { title: 'Suárez Halloween', player: suarez },
  // Active traits only (not the retired ones in RETIRED_VARIANTS, shared/game/shop.ts).
  { title: 'Suárez com 1 característica (Coringa)', player: { ...suarez, coringa: true } as Player },
  { title: 'Suárez com 2 características (Coringa + Garçom)', player: { ...suarez, coringa: true, garcom: true } as Player },
  { title: 'Kane Bola de Ouro', player: kane },
  { title: 'Kane com 1 característica (Coringa)', player: { ...kane, coringa: true } as Player },
  { title: 'Kane com 2 características (Coringa + Garçom)', player: { ...kane, coringa: true, garcom: true } as Player },
  { title: 'Lampard Gênese (Temporada 0)', player: lampard },
  { title: 'Lampard com 1 característica (Coringa)', player: { ...lampard, coringa: true } as Player },
  { title: 'Lampard com 2 características (Coringa + Garçom)', player: { ...lampard, coringa: true, garcom: true } as Player },
  { title: 'Haaland Valhalla (Temporada 1)', player: haaland },
  { title: 'Haaland com 1 característica (Coringa)', player: { ...haaland, coringa: true } as Player },
  { title: 'Haaland com 2 características (Coringa + Garçom)', player: { ...haaland, coringa: true, garcom: true } as Player },
  { title: 'Mbappé Olimpo (Panteão do Olimpo)', player: mbappe },
  { title: 'Maradona Olimpo (Panteão do Olimpo)', player: maradona },
  { title: 'Maradona com 2 características (Coringa + Garçom)', player: { ...maradona, coringa: true, garcom: true } as Player },
  { title: 'Única comum, para comparar (moldura padrão)', player: standard },
];

// The real goal screen, with the themed card at ★5 scoring, to check the room left above it.
const HOME = { id: 'home', name: 'Meu Time', crestId: null, albumLevels: { [suarez.id]: 5, [standard.id]: 5 } } as unknown as Team;
const AWAY = { id: 'away', name: 'Rival', crestId: null } as unknown as Team;
const GOAL: GoalMoment = { teamId: 'home', minute: 31, scorer: suarez, scorerTeamId: 'home', assister: standard, assisterTeamId: 'home', ownGoal: false, scorerGoalCount: 1, homeScore: 1, awayScore: 0 };

export default function AlbumFramesPage() {
  const [goal, setGoal] = useState(false);
  return (
    <DevOwnedItemsContext.Provider value={OWNED_ITEMS}>
    <main style={{ minHeight: '100vh', background: '#0b0f1a', color: '#e5e7eb', padding: 24, fontFamily: 'system-ui' }}>
      <h1 style={{ fontSize: 20, marginBottom: 16 }}>Molduras de nível do álbum</h1>
      <button type="button" onClick={() => setGoal(true)} style={{ marginBottom: 24, padding: '6px 12px', border: '1px solid #475569', borderRadius: 8 }}>Tela de gol (★5)</button>
      {goal && <GoalCelebration goal={GOAL} homeTeam={HOME} awayTeam={AWAY} mine localTeamId="home" goalSkinKey={new URLSearchParams(location.search).get('skin')} onSkip={() => setGoal(false)} />}
      {ROWS.map(row => (
        <section key={row.title} style={{ marginBottom: 40 }}>
          <h2 style={{ fontSize: 15, opacity: .8, marginBottom: 28 }}>{row.title}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 48, alignItems: 'flex-end' }}>
            {LEVELS.map(level => (
              <figure key={level} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, margin: 0 }}>
                <PlayerCard player={row.player} albumLevel={level} scale={0.8} />
                <PlayerCard player={row.player} albumLevel={level} compact />
                <figcaption style={{ fontSize: 12, opacity: .7 }}>Nível {level}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
    </DevOwnedItemsContext.Provider>
  );
}
