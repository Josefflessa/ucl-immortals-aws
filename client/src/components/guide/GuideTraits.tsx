// Lista de todas as características especiais em uso (as aposentadas ficam de fora porque o pool do draft não as traz).
// O nome e o texto vêm do próprio jogo (o mesmo da dica da carta), então acompanham qualquer mudança de regra.
import { PLAYERS } from '@shared/game/gameData';
import { DRAFT_VARIANT_POOL } from '@shared/game/engine/draft';
import { getCardVariants, getPlayerCardVariantDescription } from '../game/PlayerCard';
import TraitIcon from '../game/TraitIcon';

const CHAMFER = 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)';
const base = PLAYERS[0];

const titleCase = (text: string) => text.toLowerCase().replace(/(^|\s)([a-zà-ú0-9º])/g, (_, space: string, letter: string) => space + letter.toUpperCase());

export default function GuideTraits({ keys }: { keys: string[] }) {
  const rows = keys.filter(key => (DRAFT_VARIANT_POOL as readonly string[]).includes(key)).map(flag => {
    const stub = { ...base, [flag]: true } as typeof base;
    const variant = getCardVariants(stub).find(item => item.key === flag);
    return { flag, label: titleCase(variant?.label ?? flag), text: getPlayerCardVariantDescription(stub) };
  });
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {rows.map(row => (
        <li key={row.flag} className="flex items-start gap-3 border-2 border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] p-2" style={{ clipPath: CHAMFER }}>
          <span className="grid h-[44px] w-[44px] flex-none place-items-center"><TraitIcon trait={row.flag} size={42} /></span>
          <span className="min-w-0 text-[13px] leading-snug text-[var(--ui-text-muted)]"><strong className="block text-[14px] font-semibold text-[var(--ui-text)]">{row.label}</strong>{row.text}</span>
        </li>
      ))}
    </ul>
  );
}
