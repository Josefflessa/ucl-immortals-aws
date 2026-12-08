import { getFlagUrl } from '../../game/PlayerCard';
import { canonicalClubName, crestIdForClub } from '@shared/game/crests';
import { PLAYERS, getRarityColor } from '@shared/game/gameData';
import { ALL_CLUBS, ALL_NATIONS, NUMERIC_RULES, REGULAR_RARITIES, type RegularRarity } from '@shared/game/ruleset';
import { ObjIcon } from '../../../design-system';
import { cn } from '../../../lib/utils';
import Crest from '../../game/Crest';
import { OptionArt } from '../PresetArt';
import { FilterPicker, OptionCards, RuleGroupHeading, RulePanel, StepperField, SwitchRow } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

const RARITY_LABELS: Record<RegularRarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal' };
const RARITY_COUNTS = Object.fromEntries(REGULAR_RARITIES.map(rarity => [rarity, PLAYERS.filter(player => player.rarity === rarity).length])) as Record<RegularRarity, number>;
const NATION_COUNTS = new Map<string, number>();
for (const player of PLAYERS) NATION_COUNTS.set(player.nation, (NATION_COUNTS.get(player.nation) ?? 0) + 1);
/** Países com mais jogadores primeiro. */
const NATIONS_BY_SIZE = [...ALL_NATIONS].sort((a, b) => (NATION_COUNTS.get(b) ?? 0) - (NATION_COUNTS.get(a) ?? 0) || a.localeCompare(b, 'pt-BR'));
const CLUB_COUNTS = new Map<string, number>();
for (const player of PLAYERS) { const club = canonicalClubName(player.club); CLUB_COUNTS.set(club, (CLUB_COUNTS.get(club) ?? 0) + 1); }
/** Clubes com mais jogadores primeiro. */
const CLUBS_BY_SIZE = [...ALL_CLUBS].sort((a, b) => (CLUB_COUNTS.get(b) ?? 0) - (CLUB_COUNTS.get(a) ?? 0) || a.localeCompare(b, 'pt-BR'));

export default function PoolPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection, drawFilter, nationDrawItems, clubDrawItems, toggleRarity, viability } = ctx;
  return (
    <RulePanel title="Jogadores" description="Quais cartas podem aparecer no draft, no recrutamento, na loja e nos bots." art={<SectionArt id="pool" size={32} />} changed={changed.pool} onReset={reset.pool} issues={issuesBySection.get('pool') ?? []}>
      <OptionCards label="De onde vêm as cartas"
        options={[
          { value: 'catalog', title: 'Catálogo do jogo', description: 'Todas as cartas do jogo, filtradas pelas regras abaixo.', art: <OptionArt id="catalogo" /> },
          { value: 'album', title: 'Meu Álbum', description: 'Só as cartas que cada jogador tem no Álbum. Os bots seguem usando o catálogo.', art: <ObjIcon name="album" size={26} /> },
        ]}
        value={rules.pool.source} onChange={source => set({ pool: { ...rules.pool, source }, ...(source === 'catalog' && rules.build.method === 'album' ? { build: { ...rules.build, method: 'draft' as const } } : {}) })} />
      <div className="py-3.5">
        <div className="text-[15px] font-bold text-[var(--ui-text)]">Raridades</div>
        <div className="mt-2.5 grid grid-cols-5 gap-2" role="group" aria-label="Raridades">
          {REGULAR_RARITIES.map(rarity => {
            const on = rules.pool.rarities.includes(rarity);
            const color = getRarityColor(rarity);
            return (
              <button key={rarity} type="button" aria-pressed={on} onClick={() => toggleRarity(rarity)}
                className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition-[opacity,border-color]', on ? 'bg-[var(--ui-surface-2)]' : 'border-[var(--ui-line-subtle)] opacity-45')}
                style={on ? { borderColor: color } : undefined}>
                <img src={`/packs/${rarity}.webp`} alt="" aria-hidden="true" draggable={false} className="h-12 w-auto object-contain" />
                <span className="text-[11.5px] font-bold leading-tight" style={{ color: on ? color : undefined }}>{RARITY_LABELS[rarity]}</span>
                <span className="text-[10.5px] tabular-nums text-[var(--ui-text-faint)]">{RARITY_COUNTS[rarity]}</span>
              </button>
            );
          })}
        </div>
      </div>
      <FilterPicker label="Países" emptyHint="Todos os países. Marque para limitar o pool." countHint={n => `${n} ${n === 1 ? 'país' : 'países'} no pool.`} clearLabel="Todos os países"
        items={NATIONS_BY_SIZE.map(nation => ({ id: nation, title: nation, art: <img src={getFlagUrl(nation) ?? ''} alt="" aria-hidden="true" draggable={false} className="h-7 w-10 rounded-[3px] object-cover" /> }))}
        selected={rules.pool.nations} onClear={() => set({ pool: { ...rules.pool, nations: [] } })} onDraw={count => drawFilter('nations', ALL_NATIONS, nationDrawItems(), count)}
        onToggle={nation => set({ pool: { ...rules.pool, nations: ALL_NATIONS.filter(n => (n === nation ? !rules.pool.nations.includes(n) : rules.pool.nations.includes(n))) } })} />
      <FilterPicker label="Clubes" emptyHint="Todos os clubes. Marque para só ter jogadores deles." countHint={n => `${n} ${n === 1 ? 'clube' : 'clubes'} no pool. Vale junto com os países.`} clearLabel="Todos os clubes"
        items={CLUBS_BY_SIZE.map(club => ({ id: club, title: club, art: <Crest crestId={crestIdForClub(club)} name={club} size={40} /> }))}
        selected={rules.pool.clubs} onClear={() => set({ pool: { ...rules.pool, clubs: [] } })} onDraw={count => drawFilter('clubs', ALL_CLUBS, clubDrawItems(), count)}
        onToggle={club => set({ pool: { ...rules.pool, clubs: ALL_CLUBS.filter(c => (c === club ? !rules.pool.clubs.includes(c) : rules.pool.clubs.includes(c))) } })} />
      <StepperField label={NUMERIC_RULES.minOverall.label} hint="Cartas abaixo dessa nota não aparecem." value={rules.pool.minOverall} min={bounds('minOverall').min} max={Math.min(bounds('minOverall').max, rules.pool.maxOverall)} onChange={minOverall => set({ pool: { ...rules.pool, minOverall } })} />
      <StepperField label={NUMERIC_RULES.maxOverall.label} hint="Cartas acima dessa nota não aparecem." value={rules.pool.maxOverall} min={Math.max(bounds('maxOverall').min, rules.pool.minOverall)} max={bounds('maxOverall').max} onChange={maxOverall => set({ pool: { ...rules.pool, maxOverall } })} />
      <RuleGroupHeading>Álbum</RuleGroupHeading>
      <SwitchRow label="Bônus do Álbum" hint="Estrelas (★2–★5) e páginas completas do Álbum nas cartas. Desligado, todos jogam em igualdade." art={<ObjIcon name="album" size={24} />} checked={rules.build.albumBonuses !== false} onChange={albumBonuses => set({ build: { ...rules.build, albumBonuses } })} />
      <div className={cn('my-3.5 flex items-center gap-3 rounded-xl px-3.5 py-3', viability.ok ? 'bg-[var(--ui-panel-inset)]' : 'border border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)]')}>
        <ObjIcon name="jogadores" size={26} />
        <div className="min-w-0 text-[13px] leading-snug text-[var(--ui-text-soft)]">
          <b className="font-display text-[22px] tabular-nums text-[var(--ui-text)]">{viability.size}</b> cartas no pool
          {viability.ok
            ? <span className="text-[var(--ui-text-muted)]">, o bastante para {viability.capacity >= 8 ? 'salas cheias' : `${viability.capacity} ${viability.capacity === 1 ? 'jogador' : 'jogadores'} na mesma sala`}.</span>
            : <span>. {viability.problems[0]}</span>}
        </div>
      </div>
    </RulePanel>
  );
}
