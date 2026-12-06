// "Minhas cartas" with no cards yet: three empty sleeves in a fan waiting for cards, and the way to get them (open a pack in the Inventory).
import { Button, ObjIcon } from '../../design-system';
import { useGame } from '../../contexts/GameContext';

const SLEEVES = [
  { rotate: -9, y: 10, number: '001' },
  { rotate: 0, y: 0, number: '002' },
  { rotate: 9, y: 10, number: '003' },
];

export default function EmptyAlbumHero() {
  const { dispatch } = useGame();
  return (
    <div className="ui-panel ui-panel--inset flex flex-col items-center px-4 pb-6 pt-8 text-center">
      <div className="flex items-end justify-center" aria-hidden="true">
        {SLEEVES.map((sleeve, index) => (
          <div
            key={sleeve.number}
            className="relative grid aspect-[5/7] w-[84px] place-items-center rounded-[10px] border-2 border-dashed border-[var(--ui-line-strong)] bg-[var(--ui-surface-inset)] sm:w-[104px]"
            style={{ rotate: `${sleeve.rotate}deg`, translate: `0 ${sleeve.y}px`, marginLeft: index === 0 ? 0 : -14, zIndex: index === 1 ? 1 : 0 }}
          >
            <span className="font-display text-[26px] leading-none text-[var(--ui-text-faint)] sm:text-[32px]">{sleeve.number}</span>
          </div>
        ))}
      </div>
      <h3 className="mt-6 font-display text-[26px] uppercase leading-none tracking-display text-[var(--ui-text)]">Seu álbum espera as primeiras cartas</h3>
      <p className="mt-2 max-w-[34ch] text-body-sm text-[var(--ui-text-muted)]">Pacotes saem de campanhas, conquistas, páginas, do resgate diário e da Loja.</p>
      <Button intent="primary" className="mt-5" onClick={() => dispatch({ type: 'OPEN_INVENTORY' })}>
        <ObjIcon name="pacote" size={22} /> ABRIR PACOTES
      </Button>
    </div>
  );
}
