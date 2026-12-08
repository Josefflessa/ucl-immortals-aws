// UCL Immortals — explains WHERE a player's numbers come from, grouped as the player thinks
// about them: what belongs to the CARD, what comes from the TEAM (chemistry, captain, coach,
// tactic, teammates) and what only switches on DURING A MATCH. Everything is read from the
// player-sheet model, which is computed by the same engine functions the match uses.
import { INJURY_DEBUFF } from '@shared/game/discipline';
import TraitIcon from './TraitIcon';
import PlaystyleIcon from './PlaystyleIcon';
import { BookOpenCheck, ChevronsUp, ClipboardList, Dna, Dumbbell, GraduationCap, Hand, House, Link, Palette, Repeat, Star, Timer } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { useState } from 'react';
import {
  ARROGANTE_GOALS_PER_PENALTY, IMPROVISADOR_SECONDARY_CHEM, IMPROVISADOR_OOP_CHEM, DESENFREADO_CHEM_PER_BOOST, FAZ_TUDO_STARTS_TO_LEARN, FOMINHA_STAT_BOOST_PER_GOAL, FOMINHA_CHEM_PENALTY_PER_GOAL, POLIGLOTA_STAT_BOOST_PER_NATION, ARROGANTE_STAT_BOOST_PER_GOAL, DECIMO_HOMEM_STAT_BOOST, CORINGA_SECONDARY_STAT_BOOST, CORINGA_OOP_STAT_BOOST, ESTRIBADO_CREDITS_PER_BOOST,
  FORASTEIRO_STAT_BOOST, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, FRAGIL_MATCH_INJURY_CHANCE, FRAGIL_STAT_BOOST, fragilStatBoost, GARCOM_ASSISTS_PER_BOOST, GOLEADOR_GOALS_PER_BOOST, IDOLO_STAT_BOOST,
  INFORM_STAT_BOOST, LOBO_CHEM_PENALTY, LOBO_STAT_BOOST, MAGNATA_BASE_CREDIT_PERCENT, magnataPerStartPercent, MARTIR_INITIAL_DISTRIBUTION, COLECIONADOR_PER_RESERVE,
  LAPIDADOR_RESERVE_BOOST, APOSTADOR_STAT_BOOST_PER_WIN, AGREGADOR_STAT_BOOST_PER_TRAIT, HUMILDE_BRONZE_BOOST, HUMILDE_SILVER_BOOST, MIDIATICO_CREDITS_PER_GOAL, PADRINHO_GOALS_PER_BOOST, apostadorStatBoost, martirDistributionLimit, MERCENARIO_STAT_BOOST_PER_MISSION, NOE_CHEM_BONUS, PADRINHO_AFILHADO_BOOST, NOE_STAT_BOOST, OUTFIELD_GK_MULTIPLIER,
  PILAR_CHEM_BONUS, PIPOQUEIRO_KO_PENALTY, PIPOQUEIRO_LEAGUE_BOOST, pipoqueiroStatBoost, PRODIGIO_BOOST_PER_START, CAPITAO_NATO_BASE_MULTIPLIER, capitaoNatoMultiplier, TODOS_POR_UM_CHEM_BONUS, RESILIENTE_DEFEAT_BOOST,
  TODOS_POR_UM_STAT_BOOST, arroganteStatBoost, arroganteTeamPenalty, estribadoStatBoost,
  garcomStatBoost, goleadorStatBoost, mercenarioStatBoost, padrinhoStatBoost, prodigioStatBoost, pacienteStatBoost, pacienteEarnedStarts, encostadoStatBoost,
  PACIENTE_FREE_STARTS, PACIENTE_STAT_BOOST_PER_START, PACIENTE_CHEM_PER_START, ENCOSTADO_BOOST_PER_BENCH_GAME, MINIMALISTA_BOOST_PER_EMPTY_SLOT, CAPTAIN_BOOST, type CharBoost, type StatBreakdown,
} from '@shared/game/gameEngine';
import { getTacticById, POS_PT, type Player } from '@shared/game/gameData';
import { getCardVariants } from './PlayerCard';
import { ATTR_SHORT, SHEET_ATTRS, type PlayerSheetModel } from './player-sheet/playerSheetModel';
import { traitLabel } from '@shared/game/traits';
import { MASTERY, PRINCIPLES, type CharacteristicKey } from '@shared/game/coachMastery';
import { variantDescription, variantRuleNote, type ShopVariant } from '@shared/game/shop';
import { samePositionForSlot } from '@shared/game/positions';
import { useChemistryOff } from '../../hooks/useChemistryOff';

const GREEN = '#22C55E';
const RED = '#EF4444';
const MUTED = 'var(--ui-text-faint)';
const FONT = { fontFamily: 'var(--font-game), sans-serif' } as const;

type Chip = { text: string; color: string; dim?: boolean };

function ChipView({ text, color, dim }: Chip) {
  return (
    <span className="rounded-md px-2 py-1 text-[13px] font-black leading-tight"
      style={{ background: `${color}22`, color, border: `1px solid ${color}44`, opacity: dim ? 0.45 : 1, ...FONT }}>
      {text}
    </span>
  );
}

function Chips({ items }: { items: Chip[] }) {
  // Com a química desligada nas regras, as chips que falam dela saem.
  const shown = useChemistryOff() ? items.filter(c => !c.text.includes('QUÍMICA')) : items;
  if (shown.length === 0) return null;
  return <div className="flex flex-wrap gap-1">{shown.map((c, i) => <ChipView key={i} {...c} />)}</div>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 text-[12px] leading-snug text-[var(--ui-text-muted)]" style={FONT}>{children}</div>;
}

function Row({ icon, name, color, children }: { icon: React.ReactNode; name: string; color: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 py-2.5">
      <span className="inline-flex h-5 flex-shrink-0 items-center text-sm" style={{ color }} aria-hidden="true">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-caption font-black tracking-wide-caps" style={{ color, ...FONT }}>{name}</div>
        {children ? <div className="mt-1">{children}</div> : null}
      </div>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode[] }) {
  const rows = children.filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <section className="pt-2">
      <div className="flex items-baseline justify-between gap-2 border-b pb-1.5" style={{ borderColor: '#1c1c2c' }}>
        <h4 className="text-[12px] font-black tracking-[0.16em] text-[var(--ui-text-soft)]" style={FONT}>{title}</h4>
        <span className="text-right text-[12px] text-[var(--ui-text-faint)]" style={FONT}>{hint}</span>
      </div>
      <div className="divide-y" style={{ borderColor: '#141422' }}>{rows}</div>
    </section>
  );
}

const perAttr = (model: PlayerSheetModel, key: keyof StatBreakdown) =>
  SHEET_ATTRS.map(a => ({ a, v: model.eff.breakdown[a][key] as number })).filter(x => x.v !== 0);
const attrChips = (list: { a: (typeof SHEET_ATTRS)[number]; v: number }[], color: string): Chip[] =>
  list.map(({ a, v }) => ({ text: `${v > 0 ? '+' : ''}${v} ${ATTR_SHORT[a]}`, color: v < 0 ? RED : color }));

// ── Card characteristics ─────────────────────────────────────────────────────

type Variant = ReturnType<typeof getCardVariants>[number];

function integratedTraitDelta(model: PlayerSheetModel, key: CharacteristicKey, charBoost = model.charBoost): number {
  return (charBoost?.sources ?? [])
    .filter(source => source.type === 'maestria'
      && source.integratedTrait === key
      && source.integratedForId === model.player.id
      && (!source.integratedFromId || source.integratedFromId === model.player.id || (key === 'todosPorUm' && source.integratedFromId === 'todos-por-um')))
    .reduce((sum, source) => sum + source.flatAll, 0);
}

/** Fold philosophy deltas into the teammate characteristic source they improve. */
export function integratedTeamSourceValues(
  base: CharBoost['sources'][number],
  sources: CharBoost['sources'],
  playerId: string,
): { flatAll: number; perStat: CharBoost['perStat'] } {
  const integrated = sources.filter(source => source.type === 'maestria'
    && source.integratedTrait === base.type
    && source.integratedForId === playerId
    && source.integratedFromId === base.fromId);
  const perStat = { ...base.perStat };
  for (const source of integrated) {
    for (const [key, value] of Object.entries(source.perStat)) {
      const attr = key as keyof typeof perStat;
      perStat[attr] = (perStat[attr] ?? 0) + (value ?? 0);
    }
  }
  return { flatAll: base.flatAll + integrated.reduce((sum, source) => sum + source.flatAll, 0), perStat };
}

export function withIntegratedTraitBonuses(
  variant: Variant,
  details: { chips: Chip[]; description: string },
  model: PlayerSheetModel,
  charBoost?: CharBoost,
): { chips: Chip[]; description: string } {
  const key = variant.key as CharacteristicKey;
  if (!(key in PRINCIPLES)) return details;
  // These nodes change the effect shown in another dedicated row, not this card's own trait row.
  if (key === 'capitaoNato' || key === 'lapidador') return details;
  const delta = integratedTraitDelta(model, key, charBoost);
  if (delta === 0) return details;

  // When the underlying characteristic already has a numeric all-attribute chip,
  // fold the node's delta into it instead of showing a second philosophy line.
  const chips = [...details.chips];
  const allAttributes = chips.findIndex(chip => /^[+−-]?\d+\s+(?:EM TUDO|EM CADA ATRIBUTO|EM TODOS OS ATRIBUTOS|EM TUDO AO TIME)/.test(chip.text));
  if (delta !== 0 && allAttributes >= 0) {
    chips[allAttributes] = {
      ...chips[allAttributes],
      text: chips[allAttributes].text.replace(/^([+−-]?)(\d+)/, (_match, sign: string, amount: string) => {
        const value = (sign === '−' || sign === '-' ? -1 : 1) * Number(amount) + delta;
        return `${value < 0 ? '−' : '+'}${Math.abs(value)}`;
      }),
    };
  } else {
    chips.push({
      text: key === 'todosPorUm'
        ? `+${delta} EM TODOS OS ATRIBUTOS`
        : `${delta > 0 ? '+' : ''}${delta} INTEGRADO À CARACTERÍSTICA`,
      color: variant.color,
    });
  }
  return { chips, description: details.description };
}

function variantState(variant: Variant, model: PlayerSheetModel): { active: boolean; inactiveReason?: string } {
  const sources = model.charBoost?.sources ?? [];
  switch (variant.key) {
    case 'decimoHomem': return model.isStarter ? { active: false, inactiveReason: 'precisa estar no banco' } : { active: true };
    case 'idolo': return model.isStarter ? { active: true } : { active: false, inactiveReason: 'só ativa se for titular' };
    case 'noe': return sources.some(s => s.type === 'noe') ? { active: true } : { active: false, inactiveReason: model.isStarter ? 'nenhum titular sem característica' : 'só ativa se for titular' };
    case 'poliglota': return sources.some(s => s.type === 'poliglota') ? { active: true } : { active: false, inactiveReason: model.isStarter ? 'nenhum titular ou reserva de outra nacionalidade' : 'só ativa se for titular' };
    case 'desenfreado': {
      if (sources.some(s => s.type === 'desenfreado')) return { active: true };
      if (!model.isStarter) return { active: false, inactiveReason: 'só ativa se for titular' };
      return { active: false, inactiveReason: 'precisa de mais química geral' };
    }
    case 'martir': return !model.isStarter
      ? { active: false, inactiveReason: 'só funciona se for titular' }
      : sources.some(s => s.type === 'martir' && s.fromId === model.player.id)
        ? { active: true }
        : { active: false, inactiveReason: 'distribua pontos aos dois titulares escolhidos' };
    case 'fominha': return !model.isStarter ? { active: false, inactiveReason: 'só ativa se for titular' } : (model.player.fominhaGoals ?? 0) > 0 ? { active: true } : { active: false, inactiveReason: 'ainda sem gols' };
    case 'forasteiro': return sources.some(s => s.type === 'forasteiro') ? { active: true } : { active: false, inactiveReason: model.isStarter ? 'nenhum titular tem clube e nacionalidade diferentes' : 'só ativa se for titular' };
    case 'todosPorUm': return sources.some(s => s.type === 'todosPorUm' || (s.type === 'maestria' && s.fromName === PRINCIPLES.todosPorUm.name)) ? { active: true } : { active: false, inactiveReason: 'os 11 titulares precisam ter a característica (ou 10 com o Princípio Um por Todos)' };
    case 'humilde': return sources.some(s => s.type === 'humilde' && s.fromId === model.player.id) ? { active: true } : { active: false, inactiveReason: model.isStarter ? 'só dá bônus se houver Bronze ou Prata titular no XI' : 'só ativa se for titular' };
    case 'agregador': {
      if (sources.some(s => s.type === 'agregador' && s.fromId === model.player.id)) return { active: true };
      if (!model.isStarter) return { active: false, inactiveReason: 'só ativa se for titular' };
      return { active: false, inactiveReason: sources.some(s => s.type === 'agregador') ? 'o efeito do Agregador já foi aplicado uma vez ao XI' : 'o efeito não está ativo nesta escalação' };
    }
    case 'sintonia':
    case 'linhagem': return sources.some(s => s.type === variant.key && s.fromId === model.player.id) ? { active: true } : { active: false, inactiveReason: model.isStarter ? 'sem bônus próprio nesta escalação' : 'só ativa se for titular' };
    case 'colecionador': return model.isStarter ? { active: true } : { active: false, inactiveReason: 'só ativa se for titular' };
    case 'minimalista': return !model.isStarter ? { active: false, inactiveReason: 'só ativa se for titular' } : (sources.find(s => s.type === 'minimalista')?.flatAll ?? 0) > 0 ? { active: true } : { active: false, inactiveReason: 'o banco está cheio, sem vaga vazia' };
    case 'pechincheiro': return { active: true };
    case 'padrinho':
    case 'mentor':
    case 'improvisador':
    case 'fazTudo':
    case 'lapidador': return model.isStarter ? { active: true } : { active: false, inactiveReason: 'só ativa se for titular' };
    default: {
      // Characteristics that grow over time: nothing accumulated yet means no effect yet.
      const growing: Record<string, number> = {
        estribado: estribadoStatBoost(model.credits),
        prodigio: prodigioStatBoost(model.player.prodigioStarts ?? 0),
        paciente: pacienteStatBoost(model.player.pacienteStarts ?? 0),
        encostado: encostadoStatBoost(model.player.encostadoBenchGames ?? 0),
        resiliente: (model.player.resilienteDefeats ?? 0) * RESILIENTE_DEFEAT_BOOST,
        goleador: goleadorStatBoost(model.player.goleadorGoals ?? 0),
        garcom: garcomStatBoost(model.player.garcomAssists ?? 0),
        arrogante: arroganteStatBoost(model.player.arroganteGoals ?? 0),
        mercenario: mercenarioStatBoost(model.player.mercenarioMissions ?? 0),
        apostador: apostadorStatBoost(model.player.apostadorWins ?? 0),
        colecionador: sources.find(s => s.type === 'colecionador')?.flatAll ?? 0,
      };
      return variant.key in growing && growing[variant.key] <= 0 ? { active: false, inactiveReason: 'ainda sem bônus acumulado' } : { active: true };
    }
  }
}

export function variantDetails(variant: Variant, model: PlayerSheetModel, charBoost?: CharBoost): { chips: Chip[]; description: string } {
  const p: Player = model.player;
  const own = variant.color === '#FFFFFF' ? '#E5E7EB' : variant.color;
  switch (variant.key) {
    case 'inForm':
      return { chips: [{ text: `+${INFORM_STAT_BOOST} EM CADA ATRIBUTO`, color: GREEN }], description: `Já incluído nos valores impressos da carta.` };
    case 'lobo':
      return { chips: [{ text: `+${LOBO_STAT_BOOST} EM CADA ATRIBUTO`, color: GREEN }, { text: `−${LOBO_CHEM_PENALTY} QUÍMICA GERAL DO TIME`, color: RED }], description: `O bônus próprio já está nos valores da carta. Em troca, o time perde ${LOBO_CHEM_PENALTY} de química geral.` };
    case 'coringa': {
      const boost = charBoost?.sources.find(s => s.type === 'coringa' && s.fromId === p.id)?.flatAll;
      const secondary = CORINGA_SECONDARY_STAT_BOOST + (model.masteryNodes.has('p_coringa') ? MASTERY.coringaExtra : 0);
      const outOfPosition = CORINGA_OOP_STAT_BOOST + (model.masteryNodes.has('p_coringa') ? MASTERY.coringaExtra : 0);
      return {
        chips: [
          { text: 'SEM PENALIDADE DE POSIÇÃO', color: GREEN },
          { text: model.isStarter ? `+${boost ?? 0} EM TUDO` : `+${secondary} / +${outOfPosition} EM TUDO`, color: GREEN },
        ],
        description: `Se for titular, recebe +${secondary} em todos os atributos por cada titular em posição secundária e +${outOfPosition} por cada titular fora de posição. A contagem inclui o próprio Coringa se ele estiver numa dessas posições. Continua sem penalidade por jogar fora de posição. No gol, um jogador de linha ainda defende com ${Math.round(OUTFIELD_GK_MULTIPLIER * 100)}% da Defesa.`,
      };
    }
    case 'nomade':
      return { chips: [{ text: 'SEM VÍNCULO DE QUÍMICA', color: '#94A3B8' }], description: 'Característica aposentada: não cria vínculo de química com os titulares.' };
    case 'pilar':
      return { chips: [{ text: `+${PILAR_CHEM_BONUS} QUÍMICA GERAL DO TIME`, color: GREEN }], description: `Cada Pilar no XI acrescenta +${PILAR_CHEM_BONUS} à química geral do time.` };
    case 'martir': {
      const used = Object.values(p.martirDistribution ?? {}).reduce((sum, value) => sum + Math.max(0, Math.floor(value || 0)), 0);
      const limit = martirDistributionLimit(p.martirWins);
      const selfLoss = charBoost?.sources
        .filter(source => source.type === 'martir' && source.fromId === p.id && source.self)
        .reduce((sum, source) => sum + Math.abs(Math.min(0, source.flatAll ?? 0)), 0) ?? 0;
      const wins = Math.max(0, Math.floor(p.martirWins ?? 0));
      return {
        chips: [
          { text: selfLoss ? `−${selfLoss} EM TUDO` : 'SEM PONTOS DISTRIBUÍDOS', color: selfLoss ? RED : '#9CA3AF' },
          { text: `${used}/${limit} PONTOS DISTRIBUÍDOS`, color: GREEN },
        ],
        description: `Cada ponto distribuído tira 1 de todos os atributos do Mártir e dá +1 em todos os atributos a um dos dois titulares escolhidos. Ele começa com ${MARTIR_INITIAL_DISTRIBUTION} pontos, e cada vitória iniciada como titular libera mais 2. ${wins} vitória${wins === 1 ? '' : 's'} registrada${wins === 1 ? '' : 's'}${model.masteryNodes.has('p_martir') ? `. A cada ${MASTERY.martirReliefEvery} pontos transferidos, ele recupera +1 em todos os atributos` : ''}.`,
      };
    }
    case 'idolo': {
      const boost = IDOLO_STAT_BOOST + (model.masteryNodes.has('p_idolo') ? MASTERY.idoloExtra : 0);
      return {
        chips: [{ text: `+${boost} POR TITULAR DO MESMO CLUBE`, color: GREEN }],
        description: `Se for titular, cada colega titular do mesmo clube acrescenta +${boost} a todos os atributos de cada jogador do XI, incluindo o próprio Ídolo. Com vários Ídolos, cada jogador recebe apenas o maior bônus elegível.`,
      };
    }
    case 'decimoHomem':
      { const chem = model.chemistryPerTrait.decimoHomem;
      return {
        chips: [
          { text: `+${DECIMO_HOMEM_STAT_BOOST} EM TUDO AO TIME`, color: GREEN },
          { text: `+${chem} QUÍMICA GERAL`, color: GREEN },
        ],
        description: `Só funciona no banco: todo o XI recebe +${DECIMO_HOMEM_STAT_BOOST} em todos os atributos e o time ganha +${chem} de química geral.`,
      }; }
    case 'pipoqueiro': {
      const total = pipoqueiroStatBoost(p);
      const league = p.pipoqueiroLeagueStarts ?? 0;
      const ko = p.pipoqueiroKoStarts ?? 0;
      return {
        chips: [{ text: `${total >= 0 ? '+' : '−'}${Math.abs(total)} EM CADA ATRIBUTO`, color: total >= 0 ? GREEN : RED }],
        description: `Ganha +${PIPOQUEIRO_LEAGUE_BOOST} em todos os atributos por partida iniciada como titular na fase de liga (${league}) e perde ${PIPOQUEIRO_KO_PENALTY - (model.masteryNodes.has('p_pipoqueiro') ? MASTERY.pipoqueiroKoRelief : 0)} por partida iniciada como titular no mata-mata (${ko}).`,
      };
    }
    case 'noe':
      { const baseBoost = charBoost?.sources.find(s => s.type === 'noe' && s.fromId === p.id)?.flatAll ?? 0;
      const boost = baseBoost;
      const plain = baseBoost / NOE_STAT_BOOST;
      const perChem = NOE_CHEM_BONUS + (model.masteryNodes.has('p_noe') ? MASTERY.noeExtra : 0);
      const perPlain = NOE_STAT_BOOST + (model.masteryNodes.has('p_noe') ? MASTERY.noeExtra : 0);
      return { chips: [{ text: `+${boost} EM TUDO`, color: GREEN }, { text: `+${plain * perChem} QUÍMICA GERAL DO TIME`, color: GREEN }], description: `Se for titular, o Noé recebe +${perPlain} em todos os atributos por cada jogador titular sem característica especial. O time recebe +${perChem} de química geral por cada um.` }; }
    case 'forasteiro': {
      const source = charBoost?.sources.find(s => s.type === 'forasteiro' && s.fromId === p.id);
      const boost = source?.flatAll ?? 0;
      const penalty = source?.chemistryPenalty ?? 0;
      const partners = penalty / FORASTEIRO_CHEM_PENALTY_PER_PLAYER;
      const effectivePenalty = Math.max(0, penalty - (model.masteryNodes.has('p_forasteiro') ? partners * MASTERY.forasteiroChemRelief : 0));
      return {
        chips: source ? [
          { text: `+${boost} EM TUDO`, color: GREEN },
          { text: `−${effectivePenalty} QUÍMICA GERAL`, color: RED },
        ] : [],
        description: `Se for titular, recebe +${FORASTEIRO_STAT_BOOST} em todos os atributos por cada colega titular de outro clube e outra nacionalidade. Cada colega assim reduz ${FORASTEIRO_CHEM_PENALTY_PER_PLAYER - (model.masteryNodes.has('p_forasteiro') ? MASTERY.forasteiroChemRelief : 0)} da química geral do time.`,
      };
    }
    case 'colecionador': {
      const boost = charBoost?.sources.find(s => s.type === 'colecionador')?.flatAll;
      let description = `Se for titular, recebe +${COLECIONADOR_PER_RESERVE} em todos os atributos por jogador na reserva${model.masteryNodes.has('p_colecionador') ? ` e mais +1 a cada ${MASTERY.colecionadorExtraEvery} reservas` : ''}.`;
      return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO`, color: GREEN }], description };
    }
    case 'estribado': {
      const perCredits = model.masteryNodes.has('p_estribado') ? MASTERY.estribadoCreditsPerBoost : ESTRIBADO_CREDITS_PER_BOOST;
      return { chips: [{ text: `+${estribadoStatBoost(model.credits)} EM CADA ATRIBUTO`, color: GREEN }], description: `Recebe +1 em todos os atributos a cada ${perCredits} créditos disponíveis. O saldo atual é ${model.credits} créditos.` };
    }
    case 'todosPorUm': {
      const base = charBoost?.sources.find(s => s.type === 'todosPorUm')?.flatAll ?? 0;
      const node = model.masteryNodes.has('p_todosPorUm');
      const chemistry = model.chemBonuses.todosPorUm;
      return { chips: [
        ...(base > 0 ? [{ text: `+${base} EM TODOS OS ATRIBUTOS`, color: GREEN }] : []),
        ...(chemistry > 0 ? [{ text: `+${chemistry} QUÍMICA GERAL`, color: GREEN }] : []),
      ], description: `Quando os 11 titulares têm a característica, o XI recebe +${TODOS_POR_UM_STAT_BOOST} em todos os atributos e o time ganha +${TODOS_POR_UM_CHEM_BONUS} de química geral${node ? `. Com exatamente 10, o Princípio Um por Todos dá +${MASTERY.todosPorUmTen} em todos os atributos e +${MASTERY.todosPorUmTenChem} de química geral` : ''}.` };
    }
    case 'capitaoNato': {
      const wins = Math.max(0, Math.floor(p.capitaoNatoWins ?? 0));
      const base = CAPITAO_NATO_BASE_MULTIPLIER + (model.masteryNodes.has('p_capitaoNato') ? MASTERY.capitaoNatoBaseExtra : 0);
      const multiplier = base + wins;
      return { chips: [{ text: `BÔNUS DE CAPITÃO ×${multiplier}`, color: GREEN }, { text: `${wins} ${wins === 1 ? 'VITÓRIA' : 'VITÓRIAS'} COMO CAPITÃO`, color: GREEN }], description: `Quando ele é o capitão, o melhor atributo do time dá +${CAPTAIN_BOOST * multiplier} a todo o XI, em vez dos +${CAPTAIN_BOOST} habituais. O multiplicador começa em ×${base} e soma ×1 a cada vitória do time com ele como capitão, contada só enquanto tem a característica. A linha Capitão mostra o valor final.` };
    }
    case 'magnata':
      {
        const perStart = magnataPerStartPercent(model.masteryNodes);
        const starts = Math.max(0, p.magnataStarts ?? 0);
        const percent = MAGNATA_BASE_CREDIT_PERCENT + perStart * starts;
        return { chips: [{ text: `+${percent}% NOS CRÉDITOS-BASE`, color: GREEN }, { text: `${starts} ${starts === 1 ? 'PARTIDA' : 'PARTIDAS'} COMO TITULAR`, color: GREEN }], description: `Se for titular, aumenta os créditos-base da partida: +${MAGNATA_BASE_CREDIT_PERCENT}% na primeira partida e +${perStart}% a mais a cada partida como titular nesta competição. Não empilha com outros Magnatas, e o contador zera a cada competição.` };
      }
    case 'fragil': {
      const recoveries = Math.max(0, Math.floor(p.fragilRecoveries ?? (p.fragilRecovered ? 1 : 0)));
      const boost = fragilStatBoost(recoveries) + integratedTraitDelta(model, 'fragil', charBoost);
      return { chips: [
        { text: boost > 0 ? `+${boost} EM TUDO` : 'AGUARDA RECUPERAÇÃO', color: boost > 0 ? GREEN : MUTED, dim: boost === 0 },
        { text: `${Math.round(FRAGIL_MATCH_INJURY_CHANCE * 100)}% DE CHANCE DE LESÃO POR PARTIDA`, color: RED },
      ], description: `Como titular, tem ${Math.round(FRAGIL_MATCH_INJURY_CHANCE * 100)}% de chance de se lesionar em cada partida. Cada recuperação completa dá +${FRAGIL_STAT_BOOST + (model.masteryNodes.has('p_fragil') ? MASTERY.fragilExtra : 0)} em todos os atributos. ${model.masteryNodes.has('p_fragil') ? `Lesionado na partida, perde ${Math.round((INJURY_DEBUFF - MASTERY.fragilInjuryDebuffRelief) * 100)}% dos atributos, não ${Math.round(INJURY_DEBUFF * 100)}%. ` : ''}Já se recuperou ${recoveries} vez${recoveries === 1 ? '' : 'es'} e acumulou +${boost}.` };
    }
    case 'prodigio': {
      const starts = p.prodigioStarts ?? 0;
      const total = prodigioStatBoost(starts);
      return { chips: [{ text: `+${total} EM CADA ATRIBUTO`, color: GREEN }], description: `Ganha +${PRODIGIO_BOOST_PER_START} em todos os atributos por partida iniciada como titular${model.masteryNodes.has('p_prodigio') ? ` e mais +1 a cada ${MASTERY.prodigioExtraEvery} titularidades` : ''}. Já começou ${starts} partida${starts === 1 ? '' : 's'} como titular.` };
    }
    case 'paciente': {
      const starts = p.pacienteStarts ?? 0;
      const free = PACIENTE_FREE_STARTS - (model.masteryNodes.has('p_paciente') ? MASTERY.pacienteFreeStartsRelief : 0);
      const earned = pacienteEarnedStarts(starts, free);
      return { chips: earned > 0
        ? [{ text: `+${earned * PACIENTE_STAT_BOOST_PER_START} EM TUDO`, color: GREEN }, { text: `+${earned * PACIENTE_CHEM_PER_START} QUÍMICA GERAL`, color: GREEN }]
        : [{ text: `${starts} DE ${free} TITULARIDADES`, color: MUTED, dim: true }],
      description: `Sem bônus nas primeiras ${free} partidas como titular. A partir da ${free + 1}ª, cada nova titularidade soma +${PACIENTE_STAT_BOOST_PER_START} em todos os atributos e +${PACIENTE_CHEM_PER_START} de química geral (a química só vale com ele no XI). Já começou ${starts} partida${starts === 1 ? '' : 's'} como titular.` };
    }
    case 'encostado': {
      const games = p.encostadoBenchGames ?? 0;
      const perGame = ENCOSTADO_BOOST_PER_BENCH_GAME + (model.masteryNodes.has('p_encostado') ? MASTERY.encostadoExtra : 0);
      return { chips: [{ text: games > 0 ? `+${games * perGame} EM TUDO` : 'AGUARDA O BANCO', color: games > 0 ? GREEN : MUTED, dim: games === 0 }], description: `Ganha +${perGame} em todos os atributos por partida que passa no banco. O bônus acumula e permanece quando ele passa a ser titular. Já passou ${games} partida${games === 1 ? '' : 's'} no banco.` };
    }
    case 'minimalista': {
      const boost = charBoost?.sources.find(s => s.type === 'minimalista' && s.fromId === p.id)?.flatAll;
      const perSlot = MINIMALISTA_BOOST_PER_EMPTY_SLOT + (model.masteryNodes.has('p_minimalista') ? MASTERY.minimalistaExtra : 0);
      return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO`, color: GREEN }], description: `Se for titular, recebe +${perSlot} em todos os atributos por vaga vazia no banco. O banco comporta até 20 reservas, e o bônus é recalculado conforme ele muda.` };
    }
    case 'resiliente': {
      const defeats = p.resilienteDefeats ?? 0;
      const perDefeat = RESILIENTE_DEFEAT_BOOST + (model.masteryNodes.has('p_resiliente') ? MASTERY.resilienteExtra : 0);
      const accumulated = defeats * RESILIENTE_DEFEAT_BOOST + integratedTraitDelta(model, 'resiliente', charBoost);
      return { chips: [{ text: `+${accumulated} EM CADA ATRIBUTO`, color: GREEN }], description: `Ganha +${perDefeat} em todos os atributos por derrota do time na competição.` };
    }
    case 'goleador': {
      const goals = p.goleadorGoals ?? 0;
      const goalsPerBoost = model.masteryNodes.has('p_goleador') ? MASTERY.goleadorGoalsPerBoost : GOLEADOR_GOALS_PER_BOOST;
      const total = goleadorStatBoost(goals);
      return { chips: [{ text: `+${total} EM CADA ATRIBUTO`, color: GREEN }], description: `Ganha +1 em todos os atributos a cada ${goalsPerBoost} gols na competição. Já marcou ${goals}.` };
    }
    case 'garcom': {
      const assists = p.garcomAssists ?? 0;
      const total = garcomStatBoost(assists);
      return { chips: [{ text: `+${total} EM CADA ATRIBUTO`, color: GREEN }], description: `Ganha +${1 / GARCOM_ASSISTS_PER_BOOST + (model.masteryNodes.has('p_garcom') ? 1 / MASTERY.garcomExtraEvery : 0)} em todos os atributos por assistência. Já deu ${assists} assistência${assists === 1 ? '' : 's'}.` };
    }
    case 'arrogante': {
      const goals = p.arroganteGoals ?? 0;
      return {
        chips: [{ text: `+${arroganteStatBoost(goals)} EM TUDO`, color: GREEN }, ...(arroganteTeamPenalty(goals) > 0 ? [{ text: `−${arroganteTeamPenalty(goals)} AOS OUTROS TITULARES`, color: RED }] : [])],
        description: `Cada gol dá +${ARROGANTE_STAT_BOOST_PER_GOAL} em todos os atributos. A cada ${model.masteryNodes.has('p_arrogante') ? MASTERY.arroganteGoalsPerPenalty : ARROGANTE_GOALS_PER_PENALTY} gols, os outros titulares perdem 1 em todos os atributos. Já marcou ${goals}.`,
      };
    }
    case 'mercenario': {
      const missions = p.mercenarioMissions ?? 0;
      return { chips: [{ text: `+${mercenarioStatBoost(missions)} EM CADA ATRIBUTO`, color: GREEN }], description: `Ganha +${MERCENARIO_STAT_BOOST_PER_MISSION + (model.masteryNodes.has('p_mercenario') ? MASTERY.mercenarioExtra : 0)} em todos os atributos por missão concluída. Já concluiu ${missions}.` };
    }
    case 'padrinho': {
      const goals = p.padrinhoGoals ?? 0;
      const godchildBoost = PADRINHO_AFILHADO_BOOST + (model.masteryNodes.has('p_padrinho') ? MASTERY.padrinhoGodchildExtra : 0);
      const selfBoost = padrinhoStatBoost(goals) + integratedTraitDelta(model, 'padrinho', charBoost);
      const chips: Chip[] = [{ text: `+${godchildBoost} EM TUDO NO AFILHADO${model.godchild ? `: ${model.godchild.name.toUpperCase()}` : ''}`, color: own }];
      if (selfBoost > 0) chips.push({ text: `+${selfBoost} EM CADA ATRIBUTO NELE`, color: GREEN });
      return { chips, description: `Quando ambos começam como titulares, o afilhado recebe +${godchildBoost} em todos os atributos. Se você não escolher alguém, será apadrinhado o titular de maior geral. A cada ${PADRINHO_GOALS_PER_BOOST} gols elegíveis do afilhado nessas partidas, o Padrinho ganha +${1 + (model.masteryNodes.has('p_padrinho') ? 1 : 0)} permanente em todos os atributos. Já foram ${goals} gol${goals === 1 ? '' : 's'} elegível${goals === 1 ? '' : 'is'}${model.masteryNodes.has('p_padrinho') ? `. Padrinho Presente também dá +1 extra ao afilhado enquanto ambos começam titulares` : ''}.` };
    }
    case 'lapidador':
      return { chips: [{ text: `+${LAPIDADOR_RESERVE_BOOST} PERMANENTE NA RESERVA POR VITÓRIA`, color: own }], description: 'Cada vitória iniciada como titular dá +1 permanente em todos os atributos a cada jogador da reserva.' };
    case 'apostador': {
      const wins = p.apostadorWins ?? 0;
      const perWin = APOSTADOR_STAT_BOOST_PER_WIN + (model.masteryNodes.has('p_apostador') ? MASTERY.apostadorExtra : 0);
      return { chips: [{ text: `+${apostadorStatBoost(wins) + (model.masteryNodes.has('p_apostador') ? Math.max(0, wins) * MASTERY.apostadorExtra : 0)} EM CADA ATRIBUTO`, color: GREEN }], description: `Cada aposta vencida enquanto estiver no elenco dá +${perWin} permanente em todos os atributos. Já venceu ${wins}.` };
    }
    case 'humilde': {
      const boost = charBoost?.sources.find(s => s.type === 'humilde')?.flatAll;
      return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO AO TIME`, color: GREEN }], description: `Se for titular, cada Bronze titular dá +${HUMILDE_BRONZE_BOOST} e cada Prata titular dá +${HUMILDE_SILVER_BOOST} em todos os atributos ao XI${model.masteryNodes.has('p_humilde') ? `. Pés no Chão acrescenta +1 a cada ${MASTERY.humildeExtraEvery} titulares Bronze ou Prata` : ''}.` };
    }
    case 'agregador': {
      const boost = charBoost?.sources.find(s => s.type === 'agregador' && s.fromId === p.id)?.flatAll;
      {
        let description = `Se for titular, dá +${AGREGADOR_STAT_BOOST_PER_TRAIT} em todos os atributos ao XI por tipo diferente de característica especial entre os titulares. Cada tipo conta uma vez, mesmo com vários Agregadores.`;
        if (model.masteryNodes.has('p_agregador')) description += ` Mosaico também dá +${AGREGADOR_STAT_BOOST_PER_TRAIT} a cada ${MASTERY.agregadorReserveTypesPerBoost} tipos que só existam na reserva.`;
        return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO AO TIME`, color: GREEN }], description };
      }
    }
    case 'sintonia':
    case 'linhagem': {
      const boost = charBoost?.sources.find(s => s.type === variant.key && s.fromId === p.id)?.flatAll;
      return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO AO TIME`, color: GREEN }], description: `${variantDescription(variant.key)}${model.masteryNodes.has(`p_${variant.key}`) ? ` ${PRINCIPLES[variant.key].effects[0]}` : ''}` };
    }
    case 'pechincheiro': {
      const discount = model.masteryNodes.has('p_pechincheiro') ? Math.round(MASTERY.pechincheiroDiscount * 100) : 15;
      return { chips: [{ text: `LOJA ${discount}% MAIS BARATA`, color: GREEN }], description: `Enquanto estiver no elenco, seja titular ou reserva, reduz em ${discount}% o custo de Turbinar, remover características, comprar pacotes, usar o Caça-Talentos e trocar de técnico.` };
    }
    case 'mentor': {
      const countsDraws = model.masteryNodes.has('p_mentor');
      return { chips: [{ text: `+1 EVOLUÇÃO AO ELENCO POR ${countsDraws ? 'PARTIDA SEM DERROTA' : 'VITÓRIA'}`, color: GREEN }], description: `Quando começa titular, cada ${countsDraws ? 'vitória ou empate' : 'vitória'} dá +1 de progresso de evolução a todo o elenco, titulares e reservas.` };
    }
    case 'improvisador': {
      const secondary = IMPROVISADOR_SECONDARY_CHEM + (model.masteryNodes.has('p_improvisador') ? MASTERY.improvisadorSecondaryExtra : 0);
      const outOfPosition = IMPROVISADOR_OOP_CHEM + (model.masteryNodes.has('p_improvisador') ? MASTERY.improvisadorOopExtra : 0);
      return { chips: model.isStarter ? [{ text: `+${model.chemBonuses.improvisador} QUÍMICA GERAL`, color: model.chemBonuses.improvisador > 0 ? GREEN : '#94A3B8' }] : [{ text: `+${secondary} / +${outOfPosition} QUÍMICA GERAL`, color: GREEN }], description: `Se for titular, cada jogador em posição secundária acrescenta +${secondary} à química geral, e cada jogador fora de posição acrescenta +${outOfPosition}.` };
    }
    case 'desenfreado': {
      const boost = charBoost?.sources.find(s => s.type === 'desenfreado')?.flatAll;
      const perBoost = model.masteryNodes.has('p_desenfreado') ? MASTERY.desenfreadoChemPerBoost : DESENFREADO_CHEM_PER_BOOST;
      return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO AO TIME`, color: GREEN }], description: `Todo o XI ganha +1 em todos os atributos a cada ${perBoost} pontos de química geral acima de 100.` };
    }
    case 'fazTudo': {
      const learned = p.learnedPositions ?? [];
      const mastered = p.masteredPositions ?? [];
      const threshold = model.masteryNodes.has('p_fazTudo') ? MASTERY.fazTudoStartsToLearn : FAZ_TUDO_STARTS_TO_LEARN;
      const games = `${threshold} partida${threshold === 1 ? '' : 's'}`;
      return { chips: [...learned.filter(pos => !mastered.some(done => samePositionForSlot(done, pos))).map(pos => ({ text: `APRENDEU ${POS_PT[pos] ?? pos}`, color: GREEN })), ...mastered.map(pos => ({ text: `DOMINA ${POS_PT[pos] ?? pos}`, color: GREEN }))], description: `Aprende posições em duas etapas, cada uma com ${games} como titular na mesma posição. Fora de posição, ela vira secundária até o fim da competição. Já como secundária (aprendida ou da própria carta), vira a posição normal, sem penalidade.` };
    }
    case 'fominha': {
      const goals = p.fominhaGoals ?? 0;
      const chemPerGoal = FOMINHA_CHEM_PENALTY_PER_GOAL - (model.masteryNodes.has('p_fominha') ? MASTERY.fominhaChemRelief : 0);
      return { chips: [{ text: `+${goals * FOMINHA_STAT_BOOST_PER_GOAL} EM TUDO`, color: GREEN }, ...(goals > 0 ? [{ text: `−${goals * chemPerGoal} QUÍMICA GERAL`, color: RED }] : [])], description: `Se for titular, cada gol dele dá +${FOMINHA_STAT_BOOST_PER_GOAL} em todos os atributos e reduz em ${chemPerGoal} a química geral. ${goals} gol${goals === 1 ? '' : 's'} até agora.` };
    }
    case 'poliglota': {
      const boost = charBoost?.sources.find(s => s.type === 'poliglota' && s.fromId === p.id)?.flatAll;
      {
        let description = `Se for titular, recebe +${POLIGLOTA_STAT_BOOST_PER_NATION} em todos os atributos por cada nacionalidade diferente da dele entre titulares e reservas`;
        if (model.masteryNodes.has('p_poliglota')) description += `, mais +1 a cada ${MASTERY.poliglotaExtraEvery} nacionalidades diferentes`;
        return { chips: boost === undefined ? [] : [{ text: `+${boost} EM TUDO`, color: GREEN }], description: `${description}.` };
      }
    }
    case 'midiatico': {
      const credits = model.masteryNodes.has('p_midiatico') ? MASTERY.midiaticoCreditsPerGoal : MIDIATICO_CREDITS_PER_GOAL;
      return { chips: [{ text: `+${credits} CRÉDITOS POR GOL`, color: GREEN }], description: `Cada gol marcado depois de receber a característica rende ${credits} créditos, somados aos créditos da partida.` };
    }
    default:
      return { chips: [{ text: variant.label.toUpperCase(), color: own }], description: '' };
  }
}

// Team-effect characteristics received FROM teammates.
const TEAMCHAR: Record<string, { icon: string; label: string; color: string }> = {
  martir: { icon: '🩸', label: 'MÁRTIR', color: '#F87171' },
  idolo: { icon: '❤️', label: 'ÍDOLO', color: '#F59E0B' },
  coringa: { icon: '🃏', label: 'CORINGA', color: '#EF4444' },
  decimoHomem: { icon: '🪑', label: '12º HOMEM', color: '#14B8A6' },
  noe: { icon: '🛟', label: 'NOÉ', color: '#22D3EE' },
  forasteiro: { icon: '🧳', label: 'FORASTEIRO', color: '#A3E635' },
  colecionador: { icon: '🧩', label: 'COLECIONADOR', color: '#C084FC' },
  todosPorUm: { icon: '🤝', label: 'TODOS POR UM', color: '#4ADE80' },
  arrogante: { icon: '👑', label: 'ARROGANTE', color: '#E879F9' },
  padrinho: { icon: '🤵', label: 'PADRINHO', color: '#C4B5FD' },
  agregador: { icon: '🔗', label: 'AGREGADOR', color: '#A5ACC2' },
  humilde: { icon: '🌱', label: 'HUMILDE', color: '#FF2BD6' },
  fominha: { icon: '🍽️', label: 'FOMINHA', color: '#B32D45' },
  poliglota: { icon: '💬', label: 'POLIGLOTA', color: '#8FD6B4' },
  sintonia: { icon: '🔁', label: 'REPETIDOR', color: '#367126' },
  linhagem: { icon: '🚩', label: 'EMBAIXADOR', color: '#A2436D' },
  minimalista: { icon: '👕', label: 'MINIMALISTA', color: '#2E6C9E' },
  desenfreado: { icon: '🚀', label: 'DESENFREADO', color: '#D2A86E' },
};

export default function BuffBreakdown({ model, collapsible = false }: { model: PlayerSheetModel; collapsible?: boolean }) {
  const [open, setOpen] = useState(() => !collapsible || (typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches));
  const { eff, player } = model;
  const chemOff = useChemistryOff();
  const chem = chemOff ? undefined : model.chem;
  const variants = getCardVariants(player);
  const albumLevel = player.competitionAlbumLevel ?? 0;
  const pageBonus = player.competitionAlbumPageBonus ?? 0;
  const medical = Math.max(0, Math.floor(player.medicalReturnBoost ?? 0));
  const lapidado = Math.max(0, Math.floor(player.lapidadoBoost ?? 0));
  const train = perAttr(model, 'train');
  const evolution = [...perAttr(model, 'evolve'), ...perAttr(model, 'specialization')];
  const chemPerAttr = perAttr(model, 'chem');
  const coach = perAttr(model, 'coach');
  const tactic = perAttr(model, 'tactic');
  const captainAttr = model.captain ? SHEET_ATTRS.find(attr => ATTR_SHORT[attr] === model.captain?.stat) : undefined;
  const captainMasteryDelta = captainAttr
    ? (model.charBoost?.sources ?? [])
      .filter(source => source.type === 'maestria' && source.integratedTrait === 'capitaoNato' && source.integratedForId === player.id)
      .reduce((sum, source) => sum + (source.perStat[captainAttr] ?? 0), 0)
    : 0;
  const captain = [
    ...perAttr(model, 'captain'),
    ...(captainAttr && captainMasteryDelta !== 0 ? [{ a: captainAttr, v: captainMasteryDelta }] : []),
  ];
  const position = perAttr(model, 'position');
  const goalkeeper = eff.breakdown.defending.goalkeeper;
  const allCharSources = model.charBoost?.sources ?? [];
  const teammateSources = allCharSources.filter(s => !s.self && s.fromId !== player.id);
  const integratedForSource = (trait: string, fromId: string) => allCharSources
    .filter(source => source.type === 'maestria'
      && source.integratedTrait === trait
      && source.integratedForId === player.id
      && source.integratedFromId === fromId);
  const integrationHasDedicatedRow = (source: CharBoost['sources'][number]) => {
    if (!source.integratedTrait || source.integratedForId !== player.id) return false;
    if (source.integratedTrait === 'capitaoNato') return !!model.captain;
    if (source.integratedTrait === 'lapidador') return lapidado > 0;
    if (variants.some(variant => variant.key === source.integratedTrait)
      && (!source.integratedFromId || source.integratedFromId === player.id
        || (source.integratedTrait === 'todosPorUm' && source.integratedFromId === 'todos-por-um'))) return true;
    return !!source.integratedFromId && teammateSources.some(teamSource =>
      teamSource.type === source.integratedTrait && teamSource.fromId === source.integratedFromId);
  };
  // 🎓 Filosofia de Jogo: one line per node (and the Prime Assinatura) that touches this card.
  const masterySources = (model.charBoost?.sources ?? []).filter(s => {
    if (s.type !== 'maestria') return false;
    return !integrationHasDedicatedRow(s);
  });
  const global = eff.globalChemBonus;
  const hasGlobal = !chemOff && (global.passing > 0 || global.pace > 0 || global.special > 0);
  const tacticName = getTacticById(model.playStyle).name;

  const cardRows = [
    albumLevel > 0 && (
      <Row key="album" icon={<Star size={15} strokeWidth={2.4} fill="currentColor" />} name="ÁLBUM" color="#D8B84E">
        <Chips items={[{ text: `+${albumLevel} EM TODOS OS ATRIBUTOS`, color: '#D8B84E' }]} />
        <Note>Nível congelado no início da competição; acompanha a carta se ela for negociada.</Note>
      </Row>
    ),
    pageBonus > 0 && (
      <Row key="album-page" icon={<BookOpenCheck size={15} strokeWidth={2.4} />} name="PÁGINA COMPLETA" color="#67E8F9">
        <Chips items={[{ text: `+${pageBonus} EM TODOS OS ATRIBUTOS`, color: '#67E8F9' }]} />
        <Note>Página completa conferida no início da competição; o bônus fica fixo até o fim.</Note>
      </Row>
    ),
    ...variants.map(variant => {
      const state = variantState(variant, model);
      const details = withIntegratedTraitBonuses(variant, variantDetails(variant, model, model.charBoost), model, model.charBoost);
      const color = state.active ? (variant.color === '#FFFFFF' ? '#E5E7EB' : variant.color) : MUTED;
      const description = state.active || state.inactiveReason === 'ainda sem bônus acumulado'
        ? details.description
        : `Não está ativo agora porque ${state.inactiveReason}. ${details.description}`;
      const fullDescription = [description, variantRuleNote(variant.key as ShopVariant)].filter(Boolean).join(' ');
      return (
        <Row key={`v-${variant.key}`} icon={<TraitIcon trait={variant.key} fallback={variant.icon} size={28} />} color={color}
          name={`${variant.label.toUpperCase()}${state.active ? '' : state.inactiveReason === 'ainda sem bônus acumulado' ? ' · SEM BÔNUS AINDA' : ' · SEM EFEITO AGORA'}`}>
          <Chips items={details.chips.map(c => (state.active ? c : { ...c, dim: true }))} />
          <Note>{fullDescription}</Note>
        </Row>
      );
    }),
    model.traits.length > 0 && (
      <Row key="traits" icon={<Palette size={15} strokeWidth={2.4} />} name="ESTILOS DE JOGO" color="#A78BFA">
        <div className="space-y-1.5">
          {model.traits.map(t => (
            <div key={t.id} className="flex items-start gap-1.5">
              <PlaystyleIcon trait={t.id} fallback={t.icon} size={14} color="#A78BFA" className="mt-px flex-shrink-0" />
              <div className="min-w-0 text-[12px]" style={FONT}>
                <span className="font-black text-white">{traitLabel(t.id)}</span>
                {t.effect && <span className="font-bold text-[#A78BFA]"> — {t.effect}</span>}
                {t.keeperOnly && <span className="text-[var(--ui-text-muted)]"> (vale na defesa de chutes, não muda o atributo DEF)</span>}
                {t.flavor && <div className="text-[var(--ui-text-muted)]">{t.flavor}</div>}
              </div>
            </div>
          ))}
        </div>
      </Row>
    ),
    evolution.length > 0 && (
      <Row key="evolution" icon={<ChevronsUp size={15} strokeWidth={2.4} />} name="EVOLUÇÃO" color={GREEN}>
        <Chips items={attrChips(evolution, GREEN)} />
        <Note>Pontos de evolução e especialização aplicados nesta carta.</Note>
      </Row>
    ),
    train.length > 0 && (
      <Row key="train" icon={<Dumbbell size={15} strokeWidth={2.4} />} name="TREINO (LOJA)" color="#34D399">
        <Chips items={attrChips(train, '#34D399')} />
        <Note>Melhoria permanente comprada na loja.</Note>
      </Row>
    ),
    medical > 0 && (
      <Row key="medical" icon={<img src="/projects/medical.webp" alt="" className="h-4 w-4 object-contain" />} name="DEPARTAMENTO MÉDICO" color="#22D3EE">
        <Chips items={[{ text: `+${medical} EM CADA ATRIBUTO`, color: '#22D3EE' }]} />
        <Note>Bônus permanente acumulado ao voltar de lesões.</Note>
      </Row>
    ),
    lapidado > 0 && (
      <Row key="lapidado" icon={<TraitIcon trait="lapidado" size={16} />} name="LAPIDADO" color="#93C5FD">
        <Chips items={[{ text: `+${lapidado + integratedTraitDelta(model, 'lapidador')} EM CADA ATRIBUTO`, color: '#93C5FD' }]} />
        <Note>Bônus permanente recebido de Lapidadores em vitórias enquanto estava na reserva. A Lapidação do treinador já está incluída neste total.</Note>
      </Row>
    ),
  ];

  const teamRows = [
    chem && (
      <Row key="chem" icon={<Link size={15} strokeWidth={2.4} />} color={chem.oop ? RED : GREEN}
        name={`QUÍMICA INDIVIDUAL ${chem.score}/3 · ×${chem.multiplier.toFixed(2)}${chem.oop ? ' · FORA DE POSIÇÃO' : ''}`}>
        {chemPerAttr.length > 0 && <Chips items={attrChips(chemPerAttr, GREEN)} />}
        {chem.oop ? (
          <Note>Joga como <b>{chem.formationPos}</b>, mas é <b>{chem.nativePos}</b>: a química individual zera. Troque por alguém da posição.</Note>
        ) : chem.groups.length > 0 ? (
          <>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {chem.groups.map(g => (
                <span key={g.key} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] font-bold"
                  style={{ color: g.color, background: `${g.color}1A`, border: `1px solid ${g.color}44`, ...FONT }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: g.color }} />
                  {g.label} (+{g.points} cada): {g.names.join(', ')}
                </span>
              ))}
            </div>
            <Note>
              Soma <b className="text-[var(--ui-text-soft)]">{chem.rawPoints} pt{chem.rawPoints === 1 ? '' : 's'}</b>
              {chem.nextAt == null ? ' — química individual máxima.' : chem.rawPoints < chem.nextAt
                ? <> — faltam <b className="text-[var(--ui-brand-strong)]">{chem.nextAt - chem.rawPoints}</b> para o próximo nível.</>
                : ' — suficiente para o nível atual.'}
            </Note>
          </>
        ) : (
          <Note>Na posição certa, mas sem vínculos (clube, nação ou país do clube) com os titulares.</Note>
        )}
      </Row>
    ),
    hasGlobal && (
      <Row key="global" icon={<Star size={15} strokeWidth={2.4} />} name="QUÍMICA DO TIME" color="#C9A84C">
        <Chips items={[
          ...(global.passing > 0 ? [{ text: `+${global.passing} PAS`, color: '#C9A84C' }] : []),
          ...(global.pace > 0 ? [{ text: `+${global.pace} RIT`, color: '#C9A84C' }] : []),
          ...(global.special > 0 ? [{ text: `+${global.special} EM TODOS`, color: '#C9A84C' }] : []),
        ]} />
        <Note>Bônus da química geral do time, igual para todos os titulares.</Note>
      </Row>
    ),
    !chemOff && model.chemBonuses.maestria > 0 && (
      <Row key="vestiario-unido" icon={<GraduationCap size={15} strokeWidth={2.4} />} name="VESTIÁRIO UNIDO" color="#E8C84A">
        <Chips items={[{ text: `+${model.chemBonuses.maestria} QUÍMICA GERAL`, color: '#E8C84A' }]} />
        <Note>Bônus da filosofia: +1 de química geral a cada 2 características diferentes no elenco.</Note>
      </Row>
    ),
    captain.length > 0 && model.captain && (
      <Row key="captain" icon={<img src="/roles/captain.webp" alt="" className="h-4 w-4 object-contain" />} name={`CAPITÃO: ${model.captain.name.toUpperCase()}${model.captain.auto ? ' (AUTOMÁTICO)' : ''}`} color="#F5B731">
        <Chips items={attrChips(captain, '#F5B731')} />
        <Note>
          {model.captain.isThisPlayer ? 'Ele é o capitão: ' : ''}todo o time ganha +{model.captain.amount} em {model.captain.stat}, o melhor atributo do capitão.
          {model.captain.auto ? ' Nenhum capitão foi escolhido, então o jogo usa o titular de maior geral. Escolha em Funções de jogo.' : ''}
        </Note>
      </Row>
    ),
    (coach.length > 0 || eff.activeCoachEffects.length > 0) && (
      <Row key="coach" icon={<GraduationCap size={15} strokeWidth={2.4} />} name={`TREINADOR${model.coachName ? `: ${model.coachName.toUpperCase()}` : ''}`} color="#E8C84A">
        <Chips items={attrChips(coach, '#E8C84A')} />
        {eff.activeCoachEffects.length > 0 && <Note>Ativo agora: {eff.activeCoachEffects.join(' · ')}</Note>}
      </Row>
    ),
    masterySources.length > 0 && (
      <Row key="mastery" icon={<GraduationCap size={15} strokeWidth={2.4} />} name="FILOSOFIA DO TREINADOR" color="#E8C84A">
        <div className="space-y-1">
          {masterySources.map((src, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5 text-[12px]" style={FONT}>
              <span className="font-black text-white">{src.fromName}</span>
              <Chips items={[
                ...(src.flatAll !== 0 ? [{ text: `${src.flatAll > 0 ? '+' : ''}${src.flatAll} EM CADA ATRIBUTO`, color: src.flatAll < 0 ? RED : '#E8C84A' }] : []),
                ...Object.entries(src.perStat as Record<string, number>).map(([k, v]) => ({ text: `+${v} ${ATTR_SHORT[k as keyof typeof ATTR_SHORT] ?? k}`, color: '#E8C84A' })),
              ]} />
            </div>
          ))}
        </div>
      </Row>
    ),
    tactic.length > 0 && (
      <Row key="tactic" icon={<ClipboardList size={15} strokeWidth={2.4} />} name={`TÁTICA: ${tacticName.toUpperCase()}`} color="#4FC3F7">
        <Chips items={attrChips(tactic, '#4FC3F7')} />
      </Row>
    ),
    position.length > 0 && (
      <Row key="position" icon={<Repeat size={15} strokeWidth={2.4} />} name={eff.isOOP ? 'FORA DE POSIÇÃO · −15%' : 'POSIÇÃO SECUNDÁRIA · −10%'} color={eff.isOOP ? RED : '#EAB308'}>
        <Chips items={attrChips(position, eff.isOOP ? RED : '#EAB308')} />
        <Note>Penalidade nos atributos por jogar fora da posição de origem.</Note>
      </Row>
    ),
    model.outfieldInGoal && (
      <Row key="gk" icon={<Hand size={15} strokeWidth={2.4} />} name="JOGADOR DE LINHA NO GOL" color="#F59E0B">
        <Chips items={[{ text: `${goalkeeper} DEF`, color: '#F59E0B' }]} />
        <Note>Jogadores de linha aproveitam {Math.round(OUTFIELD_GK_MULTIPLIER * 100)}% da Defesa no gol.</Note>
      </Row>
    ),
    ...teammateSources.map((src, i) => {
      const vis = TEAMCHAR[src.type];
      const { flatAll, perStat } = integratedTeamSourceValues(src, allCharSources, player.id);
      if (flatAll === 0 && !Object.values(perStat).some(Boolean)) return null;
      return (
        <Row key={`mate-${i}`} icon={<TraitIcon trait={src.type} fallback={vis.icon} size={28} />} name={`${vis.label} — DE ${src.fromName.toUpperCase()}`} color={vis.color}>
          <Chips items={[
            ...(flatAll !== 0 ? [{ text: `${flatAll > 0 ? '+' : ''}${flatAll} EM CADA ATRIBUTO`, color: flatAll < 0 ? RED : vis.color }] : []),
            ...Object.entries(perStat as Record<string, number>).filter(([, value]) => value !== 0).map(([k, v]) => ({ text: `${v > 0 ? '+' : ''}${v} ${ATTR_SHORT[k as keyof typeof ATTR_SHORT] ?? k}`, color: v < 0 ? RED : vis.color })),
          ]} />
        </Row>
      );
    }),
  ];

  const matchRows = [
    ...model.situations.map(s => (
      <Row key={`sit-${s.label}`} icon={<Timer size={15} strokeWidth={2.4} />} name={s.label.toUpperCase()} color="#FBBF24">
        <Chips items={s.effects.map(e => ({ text: e, color: '#FBBF24' }))} />
        {s.replaces.length > 0 && <Note>Substitui {s.replaces.join(', ')} (não soma).</Note>}
        <Note>
          Nessa situação o geral efetivo vai de <b className="text-[var(--ui-text-soft)]">{model.eff.overall}</b> a <b className="text-[var(--ui-text-soft)]">{s.overall}</b>
          {' '}({s.overallDelta >= 0 ? '+' : ''}{s.overallDelta}).
        </Note>
      </Row>
    )),
    model.homeBonus > 0 && (
      <Row key="home" icon={<House size={15} strokeWidth={2.4} />} name="JOGANDO EM CASA" color="#60A5FA">
        <Chips items={[{ text: `+${model.homeBonus} EM CADA ATRIBUTO`, color: '#60A5FA' }]} />
        <Note>Vale nos lances das partidas em casa (projeto Estádio). A final em jogo único é em campo neutro.</Note>
      </Row>
    ),
    model.keeper && (
      <Row key="keeper" icon={<Hand size={15} strokeWidth={2.4} />} name={`DEFESA DE CHUTES: ${model.keeper.rating}`} color="#22D3EE">
        <Note>
          É o valor usado contra finalizações e pênaltis: DEF {eff.defending}
          {model.keeper.traitBonus > 0 ? <> + <b className="text-[var(--ui-text-soft)]">{model.keeper.traitBonus}</b> dos estilos de goleiro</> : null}.
        </Note>
      </Row>
    ),
  ];

  const total = [...cardRows, ...teamRows, ...matchRows].filter(Boolean).length;

  return (
    <div className="border-t px-4 py-3" style={{ borderColor: '#161626', background: '#09090f' }}>
      <button type="button" onClick={() => collapsible && setOpen(v => !v)} disabled={!collapsible}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left disabled:cursor-default">
        <span className="text-caption font-black tracking-wide-caps text-[var(--ui-text-soft)]" style={FONT}><Dna {...INLINE_ICON} />DE ONDE VEM CADA BÔNUS</span>
        {collapsible && <span className="text-[12px] font-bold text-[var(--ui-text-muted)]" style={FONT}>{open ? 'Ocultar ▴' : `Ver ${total} fonte${total === 1 ? '' : 's'} ▾`}</span>}
      </button>
      {open && (total === 0 ? (
        <div className="mt-2 text-sm text-[var(--ui-text-muted)]" style={FONT}>Sem modificadores ativos — atributos no valor da carta.</div>
      ) : (
        <div className="mt-1 space-y-2">
          <Group title="DA CARTA" hint="vale em qualquer time">{cardRows}</Group>
          <Group title="DO TIME" hint="química, capitão, técnico, tática">{teamRows}</Group>
          <Group title="SÓ NA PARTIDA" hint="situações do jogo">{matchRows}</Group>
        </div>
      ))}
    </div>
  );
}
