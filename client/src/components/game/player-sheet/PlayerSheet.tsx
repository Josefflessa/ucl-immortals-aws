// The player sheet shared by the squad modal (Meu Time) and the read-only report modal:
// identity + effective overall, the eight attributes (tap one to see where every point comes
// from), chemistry/positions summary and the grouped bonus breakdown.
import TraitIcon, { hasTraitArt } from '../TraitIcon';
import { ClipboardList, Crown, Dumbbell, GraduationCap, Hand, Handshake, HeartPulse, Link, Gem, Palette, Repeat, Scale, Star, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { INLINE_ICON } from '../inlineIcon';
import { useState } from 'react';
import { useChemistryOff } from '../../../hooks/useChemistryOff';
import { getRarityColor } from '@shared/game/gameData';
import PositionStrip from './PositionStrip';
import { getEvolutionLevel } from '@shared/game/gameEngine';
import { canonicalClubName } from '@shared/game/crests';
import PlayerPortrait from '../PlayerPortrait';
import BuffBreakdown from '../BuffBreakdown';
import { getCardVariants } from '../PlayerCard';
import { ATTR_LONG, ATTR_SHORT, type PlayerSheetModel, type SheetAttr } from './playerSheetModel';

const FONT = { fontFamily: 'var(--font-game), sans-serif' } as const;
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' } as const;
const SOURCE_COLORS: Record<string, string> = {
  album: '#D8B84E', chem: '#22C55E', goalkeeper: '#F59E0B', coach: '#E8C84A',
  trait: '#A78BFA', tactic: '#4FC3F7', globalChem: '#C9A84C', captain: '#F5B731',
  train: '#34D399', evolve: '#22C55E', specialization: '#22C55E', medical: '#22D3EE', lapidado: '#93C5FD',
};

/** Line icons for the attribute breakdown sources that have no trait artwork (same set the bonus list below uses). */
const SOURCE_ICONS: Record<string, LucideIcon> = {
  album: Star, chem: Link, position: Repeat, goalkeeper: Hand, coach: GraduationCap, trait: Palette, tactic: ClipboardList,
  globalChem: Star, captain: Crown, train: Dumbbell, specialization: Gem, char: Handshake, medical: HeartPulse, floor: Scale,
  lapidado: Gem,
};

function SourceIcon({ source }: { source: { key: string; trait?: string } }) {
  if (hasTraitArt(source.trait)) return <TraitIcon trait={source.trait} size={24} />;
  const Icon = SOURCE_ICONS[source.key];
  return Icon ? <Icon size={16} strokeWidth={2.4} aria-hidden="true" className="mx-1 shrink-0" /> : <span className="w-6" />;
}

export default function PlayerSheet({ model, collapsibleBreakdown = false }: { model: PlayerSheetModel; collapsibleBreakdown?: boolean }) {
  const [selected, setSelected] = useState<SheetAttr | null>(null);
  const { player, eff, chem } = model;
  const chemOff = useChemistryOff();
  const rarity = getRarityColor(player.rarity);
  const evolutionLevel = getEvolutionLevel(player);
  const selectedStat = selected ? model.stats.find(s => s.attr === selected) ?? null : null;
  const anyDelta = model.stats.some(s => s.delta !== 0);
  // Special characteristics right in the identity row, not only in the bonus breakdown.
  const variants = getCardVariants(player);

  return (
    <div className="overflow-hidden rounded-xl" style={{ background: 'rgba(7,7,15,.82)', border: `1px solid ${rarity}33` }}>
      {/* Identity + overall */}
      <div className="flex items-start gap-3 p-4 sm:items-center sm:gap-4">
        <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl sm:h-20 sm:w-20" style={{ background: '#10101d', border: `2px solid ${rarity}` }}>
          <PlayerPortrait playerId={player.id} photoUrl={player.photoUrl} alt={player.shortName} className="h-full w-full object-cover"
            style={{ objectPosition: 'center top', scale: '1.2' }}
            fallback={<span className="text-2xl" style={{ color: rarity }}>⚽</span>} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="whitespace-normal break-words text-xl font-black uppercase leading-tight text-white" style={DISPLAY}>{player.shortName}</div>
          <div className="mt-0.5 whitespace-normal break-words text-xs leading-snug text-[var(--ui-text-muted)]" style={FONT}>{canonicalClubName(player.club)} · {player.nation}</div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {!model.isStarter && <span className="rounded px-2 py-0.5 text-[12px] font-black" style={{ background: '#1c1c2e', color: 'var(--ui-brand)', ...FONT }}>RESERVA</span>}
            {variants.map(variant => (
              <span key={variant.key} title={variant.label} aria-label={variant.label} className="inline-flex">
                <TraitIcon trait={variant.key} fallback={variant.icon} size={22} />
              </span>
            ))}
            {model.fit === 'off' && <span className="rounded px-2 py-0.5 text-[12px] font-black leading-snug" style={{ background: '#EF444422', color: 'var(--ui-danger)', border: '1px solid #EF444444', ...FONT }}><TriangleAlert {...INLINE_ICON} />FORA DE POSIÇÃO · <span className="whitespace-nowrap">−15%</span></span>}
            {model.fit === 'secondary' && <span className="whitespace-nowrap rounded px-2 py-0.5 text-[12px] font-black" style={{ background: '#F59E0B22', color: '#F59E0B', border: '1px solid #F59E0B55', ...FONT }}><Repeat {...INLINE_ICON} />2ª POSIÇÃO · −10%</span>}
            {evolutionLevel > 0 && <span className="rounded px-2 py-0.5 text-[12px] font-black leading-none" style={{ background: 'linear-gradient(90deg,#0a7a2f,var(--ui-success))', color: '#04120a', letterSpacing: '0.06em' }}><Star {...INLINE_ICON} fill="currentColor" />NÍVEL {evolutionLevel}</span>}
          </div>
        </div>
        <div className="w-[4.5rem] flex-shrink-0 text-right sm:w-auto">
          <div className="text-[10px] font-bold leading-tight text-[var(--ui-text-faint)] sm:text-[12px]" style={FONT}>GERAL EFETIVO</div>
          <div className="flex items-baseline justify-end gap-1.5">
            {model.overallDelta !== 0 && <span className="text-xs font-bold" style={{ color: model.overallDelta > 0 ? 'var(--ui-success)' : 'var(--ui-danger)', ...FONT }}>{model.overallDelta > 0 ? '+' : ''}{model.overallDelta}</span>}
            <span className="text-3xl font-black leading-none text-white" style={DISPLAY}>{eff.overall}</span>
          </div>
          <div className="mt-1 text-[12px] font-bold text-[var(--ui-text-muted)]" style={FONT}>CARTA {model.originalOverall}</div>
        </div>
      </div>

      {/* Attributes — each one opens its sources */}
      <div className="grid grid-cols-4 border-t" style={{ borderColor: '#161626' }} role="group" aria-label="Atributos efetivos">
        {model.stats.map((s, i) => {
          const color = s.delta > 0 ? '#22C55E' : s.delta < 0 ? '#EF4444' : '#E8D080';
          const active = selected === s.attr;
          return (
            <button key={s.attr} type="button" onClick={() => setSelected(active ? null : s.attr)} aria-pressed={active}
              title={`${ATTR_LONG[s.attr]}: ver de onde vem cada ponto`}
              className={`flex flex-col items-center py-3 transition-colors hover:bg-white/5 ${(i + 1) % 4 === 0 ? '' : 'border-r'} ${i < 4 ? 'border-b' : ''}`}
              style={{ borderColor: '#161626', background: active ? 'rgba(201,168,76,.12)' : undefined, boxShadow: active ? 'inset 0 -2px 0 var(--ui-brand)' : undefined }}>
              <span className="text-caption font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={FONT}>{ATTR_SHORT[s.attr]}</span>
              <span className="text-lg font-black" style={{ color, ...FONT }}>{s.value}</span>
              <span className="text-[12px] font-bold" style={{ color, ...FONT }}>{s.delta !== 0 ? `${s.delta > 0 ? '+' : ''}${s.delta}` : ' '}</span>
            </button>
          );
        })}
      </div>

      {selectedStat ? (
        <div className="border-t px-4 py-3" style={{ borderColor: '#161626', background: '#0b0b14' }} aria-live="polite">
          <div className="flex items-center justify-between text-caption font-black tracking-wide-caps" style={FONT}>
            <span className="text-[var(--ui-text-soft)]">{ATTR_LONG[selectedStat.attr].toUpperCase()}</span>
            <button type="button" onClick={() => setSelected(null)} className="text-[var(--ui-text-muted)] hover:text-white">Fechar <X size={14} strokeWidth={2.6} aria-hidden="true" className="inline align-[-2px]" /></button>
          </div>
          <dl className="mt-2 space-y-1 text-[13px]" style={FONT}>
            <div className="flex justify-between gap-3 text-[var(--ui-text-muted)]"><dt>Valor da carta</dt><dd className="tabular-nums">{selectedStat.base}</dd></div>
            {selectedStat.sources.map(src => (
              <div key={src.key} className="flex items-start justify-between gap-3">
                <dt className="flex min-w-0 items-center gap-1" style={{ color: src.key === 'position' ? (model.fit === 'off' ? '#F87171' : '#EAB308') : SOURCE_COLORS[src.key] ?? variants.find(v => v.key === src.trait)?.color ?? 'var(--ui-text-soft)' }}><SourceIcon source={src} /> <span className="break-words">{src.label}</span></dt>
                <dd className="font-black tabular-nums" style={{ color: src.value > 0 ? '#22C55E' : '#EF4444' }}>{src.value > 0 ? '+' : ''}{src.value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t pt-1 font-black text-white" style={{ borderColor: '#1c1c2c' }}><dt>Total</dt><dd className="tabular-nums">{selectedStat.value}</dd></div>
          </dl>
        </div>
      ) : anyDelta ? (
        <div className="border-t px-4 py-2 text-[12px] text-[var(--ui-text-muted)]" style={{ borderColor: '#161626', ...FONT }}>
          Toque em um atributo para ver de onde vem cada ponto.
        </div>
      ) : null}

      {/* Chemistry + positions summary */}
      {!chemOff && <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3" style={{ borderColor: '#161626' }}>
        <div className="flex items-center gap-2">
          <span className="text-caption font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={FONT}>QUÍMICA INDIVIDUAL</span>
          {chem ? (
            <>
              <div className="flex gap-1" aria-hidden="true">
                {[0, 1, 2].map(i => <div key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: i < chem.score ? 'var(--ui-success)' : '#1a1a2e', boxShadow: i < chem.score ? '0 0 5px var(--ui-success)' : 'none', border: '1px solid rgba(255,255,255,.1)' }} />)}
              </div>
              <span className="text-[12px] font-black text-white" style={FONT}>{chem.score}/3</span>
            </>
          ) : <span className="text-[12px] font-bold text-[var(--ui-text-muted)]" style={FONT}>só para titulares</span>}
        </div>
      </div>}

      <PositionStrip player={player} isStarter={model.isStarter} role={model.formationRole} fit={model.fit} />

      <BuffBreakdown model={model} collapsible={collapsibleBreakdown} />
    </div>
  );
}
