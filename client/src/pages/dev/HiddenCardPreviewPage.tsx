// Dev-only: a carta com cada ocultação da regra "Esconder na escolha da carta". Compara a carta inteira (como na
// revisão do elenco), cada informação escondida sozinha, todas juntas e a carta compacta do campo e do banco.
import { useEffect } from 'react';
import { PLAYERS } from '@shared/game/gameData';
import { applyShopVariant } from '@shared/game/engine/draft';
import { CARD_INFO_KEYS, HIDEABLE_CARD_INFO, type CardInfoKey } from '@shared/game/ruleset';

import PlayerCard from '../../components/game/PlayerCard';
import { HiddenCardInfoContext } from '../../components/game/hiddenCardInfo';

const base = PLAYERS.find(player => player.id === 'mbappe_realmadrid') ?? PLAYERS[0];
const sample = applyShopVariant(base, 'goleador');

const cases: { title: string; hidden: CardInfoKey[] }[] = [
  { title: 'Nada escondido (revisão do elenco)', hidden: [] },
  ...CARD_INFO_KEYS.map(key => ({ title: `Só ${HIDEABLE_CARD_INFO[key].toLowerCase()}`, hidden: [key] })),
  { title: 'Clube + país', hidden: ['club', 'nation'] },
  { title: 'Overall e atributos + raridade', hidden: ['overall', 'rarity'] },
  { title: 'Tudo escondido', hidden: [...CARD_INFO_KEYS] },
];

export default function HiddenCardPreviewPage() {
  useEffect(() => { document.getElementById('splash')?.remove(); }, []);
  return (
    <div className="min-h-dvh bg-[var(--ui-bg)] p-4">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-6 gap-y-8 py-6" style={{ zoom: Number(new URLSearchParams(location.search).get("zoom") ?? 1) }}>
        {cases.map(({ title, hidden }) => (
          <figure key={title} className="flex flex-col items-center gap-2">
            <HiddenCardInfoContext.Provider value={new Set(hidden)}>
              <PlayerCard player={sample} lite scale={0.9} />
              <PlayerCard player={sample} lite compact />
            </HiddenCardInfoContext.Provider>
            <figcaption className="max-w-[180px] text-center text-sm font-bold text-[var(--ui-text-soft)]">{title}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
