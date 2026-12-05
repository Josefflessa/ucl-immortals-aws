// Prévias e cenas dos sorteios do Modo Personalizado: valores já decididos, sem sortear na UI.
import { POS_PT, getRarityColor, type Player } from '@shared/game/gameData';
import { canonicalClubName, crestIdForClub } from '@shared/game/crests';
import { describeRuleSections, type RuleSet } from '@shared/game/ruleset';
import { Bot, Check, Coins, Layers, Swords, Trophy, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Crest from '../game/Crest';
import PlayerAvatar from '../game/PlayerAvatar';
import PlayerCard from '../game/PlayerCard';
import { easeInOut, easeOut, lerp, pulse, seg } from './motionMath';
import type { Cue } from './useTimeline';
import NationDraw, { NATION_DRAW_HEIGHT, nationDrawCues, nationDrawDuration, type DrawKind } from './NationDraw';
import './customDrawPreviews.css';

/** Largura e altura de um elemento, para o layout em tela cheia (a carta e o tambor crescem com o espaço). */
function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, box] as const;
}

/** Quanto o tambor (palco de 420 x 290) cresce numa tela de w x h: ocupa bem a tela sem cortar nas laterais do celular. */
export const drumScaleFor = (w: number, h: number) => (w > 0 && h > 0 ? Math.max(0.85, Math.min(2.2, w / 460, h / 340)) : 1);

/** O palco do tambor de país ou clube, centrado e ampliado para a tela cheia. */
export function DrumStage({ scale, children }: { scale: number; children: ReactNode }) {
  return <div className="custom-draw__drum" aria-hidden="true"><div style={{ position: 'relative', width: 420, height: NATION_DRAW_HEIGHT, transform: `scale(${scale})` }}>{children}</div></div>;
}

const RARITY_LABELS = { unique: 'Única', immortal: 'Imortal', legendary: 'Lendária', gold: 'Ouro', silver: 'Prata', bronze: 'Bronze' } as const;

/** `changed`: quantas regras da seção diferem do padrão (omitido, o selo some). */
export interface DrawRuleRow { label: string; value: string; changed?: number }

const RULE_ICONS: Record<string, LucideIcon> = { Competição: Trophy, Montagem: Users, Cartas: Layers, Partidas: Swords, 'Créditos e clube': Coins, Adversários: Bot };

const RULES_START = 460;
const RULES_STEP = 520;
const RULES_REVEAL = 330;
export const rulesDrawDuration = (count: number) => (count <= 0 ? 600 : RULES_START + (count - 1) * RULES_STEP + RULES_REVEAL + 900);
export const RULES_DRAW_DURATION = rulesDrawDuration(6);
export const rulesDrawCues = (count: number): Cue[] =>
  Array.from({ length: Math.max(0, count) }, (_, i) => ({ at: RULES_START + i * RULES_STEP + RULES_REVEAL, sound: i === count - 1 ? 'confirm' : 'tap' }));

/** Resume um RuleSet real em 5 linhas curtas para a abertura do sorteio de regras. */
export function rulesDrawRows(rules: RuleSet): DrawRuleRow[] {
  const sections = describeRuleSections(rules);
  const val = (id: string, label: string) => sections.find(s => s.id === id)?.rows.find(r => r.label === label)?.value ?? '';
  const method = val('build', 'Como monta o time');
  const detail = rules.build.method === 'hybrid' ? `${val('build', 'Cartas sorteadas no início')} sorteadas` : rules.build.method === 'draft' ? val('build', 'Opções do draft') : rules.build.method === 'random' ? val('build', 'Estilo do sorteio') : '';
  const clubs = val('pool', 'Clubes'), nations = val('pool', 'Países'), rarities = val('pool', 'Raridades');
  const pool = clubs !== 'Todos' ? `Clubes: ${clubs}` : nations !== 'Todos' ? `Países: ${nations}` : rarities !== 'Todas' ? `Raridades: ${rarities}` : rules.pool.minOverall > 50 || rules.pool.maxOverall < 99 ? `Notas ${val('pool', 'Notas')}` : 'Todos os países e clubes';
  const traits = val('pool', 'Características especiais');
  const res = Number(val('build', 'Reservas no início') || rules.build.reserves);
  const reserves = res === 0 ? 'sem reservas' : res === 1 ? '1 reserva' : `${res} reservas`;
  const changed = (id: string) => sections.find(s => s.id === id)?.rows.filter(r => r.changed).length ?? 0;
  return [
    { label: 'Competição', value: `${val('format', 'Formato')} · ${val('format', 'Times')} times`, changed: changed('format') },
    { label: 'Montagem', value: `${detail && detail !== 'Aleatório' ? `${method} · ${detail}` : method} · ${reserves}`, changed: changed('build') },
    { label: 'Cartas', value: pool, changed: changed('pool') },
    { label: 'Partidas', value: `${traits === 'Nenhuma' ? 'Sem características' : traits === 'Todas' ? 'Características liberadas' : `${traits} características`}${val('match', 'Prorrogação no mata-mata') === 'Direto nos pênaltis' ? ' · Pênaltis diretos' : ''}`, changed: changed('match') },
    { label: 'Créditos e clube', value: `${val('economy', 'Créditos iniciais')} créditos iniciais · Loja a ${val('economy', 'Preço da loja')}`, changed: changed('economy') },
    { label: 'Adversários', value: `${val('bots', 'Dificuldade')} · ${val('bots', 'Força ao longo da copa')}`, changed: changed('bots') },
  ];
}

export const SQUAD_INTRO = 360;
const SQUAD_TIMING = { reveal: 480, hold: 900, fly: 420 };
export const stepLandAt = (s: { holdEnd: number; fly: number }) => s.holdEnd + Math.round(s.fly * 0.3);

export function makeSquadDrawPlan(count: number, group?: DrawKind) {
  let cursor = SQUAD_INTRO;
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const t = SQUAD_TIMING;
    const drumStart = cursor;
    const start = drumStart + (group ? nationDrawDuration(i === 0 ? 'first' : 'next') : 0);
    const step = { drumStart, start, ...t, revealEnd: start + t.reveal, holdEnd: start + t.reveal + t.hold, end: start + t.reveal + t.hold + t.fly };
    cursor = step.end;
    return step;
  });
}

export const squadDrawDuration = (count: number, group?: DrawKind) => (count <= 0 ? 600 : makeSquadDrawPlan(count, group).at(-1)!.end + 750);
export const squadDrawCheckpoints = (count: number, group?: DrawKind) => makeSquadDrawPlan(count, group).flatMap(step => group ? [step.start, step.end] : [step.end]);
export const squadDrawCues = (count: number, group?: DrawKind): Cue[] =>
  makeSquadDrawPlan(count, group).flatMap((s, i) => [
    ...(group ? nationDrawCues(i === 0 ? 'first' : 'next').map(cue => ({ ...cue, at: s.drumStart + cue.at })) : []),
    { at: s.start + Math.round(s.reveal * 0.52), sound: 'select' as const },
    { at: s.end, sound: (i === count - 1 ? 'confirm' : 'tap') as Cue['sound'] },
  ]);

export function squadDrawProgress(t: number, count: number, group?: DrawKind) {
  const steps = makeSquadDrawPlan(count, group);
  if (steps.length === 0) return { completed: 0, current: 0, done: true, displayed: 0, step: null as ReturnType<typeof makeSquadDrawPlan>[number] | null, steps };
  const completed = steps.filter(s => t >= s.end).length;
  const done = completed >= count;
  const current = done ? count - 1 : completed;
  const step = steps[current];
  return { completed, current, done, displayed: completed + (!done && t >= stepLandAt(step) ? 1 : 0), step, steps };
}

/** Cada linha revela uma parte do conjunto de regras já escolhido. */
export function RulesDrawPreview({ t, rows }: { t: number; rows: readonly DrawRuleRow[] }) {
  const complete = t >= rulesDrawDuration(rows.length) - 450;
  return (
    <div className="custom-draw custom-draw--rules"><div className="custom-draw__in">
      <div className="custom-draw__top"><span>MODO PERSONALIZADO</span><span>REGRAS</span></div>
      <div className="custom-draw__rules-body">
      <div className="custom-draw__heading"><small>{complete ? <><Check size={14} strokeWidth={3} aria-hidden="true" />CONFIGURAÇÃO PRONTA</> : 'DEFININDO AS REGRAS'}</small><strong>Um novo desafio</strong></div>
      <div className="custom-draw__rule-list">
        {rows.map((row, index) => {
          const start = RULES_START + index * RULES_STEP;
          const reveal = easeOut(seg(t, start, start + RULES_REVEAL));
          const sweep = easeInOut(seg(t, start - 200, start + 260));
          const Icon = RULE_ICONS[row.label] ?? Check;
          return (
            <div className="custom-draw__rule" key={row.label} data-on={reveal > 0.5 ? '' : undefined} style={{ opacity: 0.4 + reveal * 0.6, transform: `translateX(${(1 - reveal) * -10}px)` }}>
              <span className="custom-draw__number"><Icon aria-hidden="true" strokeWidth={2} /></span>
              <span className="custom-draw__rule-text"><small>{row.label}</small><strong style={{ opacity: reveal, transform: `translateY(${(1 - reveal) * 8}px)` }}>{row.value}</strong></span>
              {row.changed !== undefined ? <span className="custom-draw__badge" data-changed={row.changed > 0 ? '' : undefined} style={{ opacity: reveal }}>{row.changed === 0 ? 'Padrão' : `${row.changed} ${row.changed === 1 ? 'alterada' : 'alteradas'}`}</span> : null}
              <span className="custom-draw__rail" aria-hidden="true"><i style={{ transform: `scaleX(${sweep})` }} /></span>
            </div>
          );
        })}
      </div>
      </div>
    </div></div>
  );
}

/** Cada carta surge no destaque, com um halo, e entra na lista do elenco. */
export function SquadDrawPreview({ t, players, hybrid, group, showAlbumLevel = false }: { t: number; players: readonly Player[]; hybrid: boolean; group?: DrawKind; showAlbumLevel?: boolean }) {
  const cards = useMemo(() => players.map(card => ({ card, club: canonicalClubName(card.club), crestId: crestIdForClub(card.club) })), [players]);
  const { current, done, displayed, step, steps } = squadDrawProgress(t, players.length, group);
  const listRef = useRef<HTMLDivElement>(null);
  const [rootRef, root] = useBox<HTMLDivElement>();
  const [spotRef, spot] = useBox<HTMLDivElement>();
  const heroScale = spot.w > 0 ? Math.max(0.6, Math.min(1.5, Math.min(spot.w / 200, spot.h / 324) * 0.9)) : 0.68;

  useEffect(() => {
    const el = listRef.current;
    if (el && el.scrollHeight > el.clientHeight && displayed > 0) (el.children[displayed - 1] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [displayed]);

  const tiers = useMemo(() => (Object.keys(RARITY_LABELS) as (keyof typeof RARITY_LABELS)[]).map(rarity => ({ rarity, count: players.filter(card => card.rarity === rarity).length })).filter(tier => tier.count > 0), [players]);
  const average = players.length ? Math.round(players.reduce((sum, card) => sum + card.overall, 0) / players.length) : 0;
  const player = !done ? players[current] : undefined;
  const inDrum = !!group && !!step && !done && t < step.start;
  const intro = easeOut(seg(t, 0, SQUAD_INTRO * 0.75));
  const reveal = step ? easeOut(seg(t, step.start, step.revealEnd)) : 1;
  const fly = step ? easeInOut(seg(t, step.holdEnd, step.end)) : 0;
  const finish = done ? easeOut(seg(t, step?.end ?? 0, (step?.end ?? 0) + 420)) : 0;

  return (
    <div className="custom-draw custom-draw--squad" ref={rootRef}><div className="custom-draw__in">
      <div className="custom-draw__top"><span>MODO PERSONALIZADO</span><span>{hybrid ? 'HÍBRIDO' : 'SORTEIO'}</span></div>
      <div className="custom-draw__progress" aria-hidden="true"><i style={{ transform: `scaleX(${players.length ? displayed / players.length : 1})` }} /></div>
      <div className="custom-draw__heading">{!done ? <small>SORTEANDO AS CARTAS</small> : null}<strong>{done ? (hybrid ? 'O draft continua' : 'Elenco definido') : 'Seu elenco'}</strong></div>
      <div className="custom-draw__squad-body" style={inDrum ? { visibility: 'hidden' } : undefined}>
        <div className="custom-draw__spotlight" aria-hidden="true" ref={spotRef}>
          {player && step ? <span className="custom-draw__halo" style={{ width: 200 * heroScale * 1.35, height: 324 * heroScale * 1.2, opacity: (t < step.start ? 0 : reveal) * (1 - fly) }} /> : null}
          {player && step ? (
            <div className="custom-draw__hero" style={{ width: 200 * heroScale, height: 324 * heroScale, opacity: reveal * (1 - fly), transform: `translate(calc(var(--fly-x) * ${fly}), calc(var(--fly-y) * ${fly} + ${(1 - reveal) * 18}px)) rotate(${fly * 3}deg) scale(${0.88 + reveal * 0.12 - fly * 0.22})` }}>
              <PlayerCard player={player} lite flat scale={heroScale} showAlbumLevel={showAlbumLevel} />
            </div>
          ) : done ? (
            <div className="custom-draw__summary" style={{ opacity: finish, transform: `translateY(${(1 - finish) * 10}px)` }}>
              <div className="custom-draw__average"><small>NOTA MÉDIA</small><strong>{average}</strong></div>
              <div className="custom-draw__tiers">{tiers.map(({ rarity, count }) => <span key={rarity} style={{ color: getRarityColor(rarity) }}>{count}× {RARITY_LABELS[rarity]}</span>)}</div>
              <div className="custom-draw__faces">{players.map((card, index) => <PlayerAvatar key={`${card.id}-${index}`} playerId={card.id} photoUrl={card.photoUrl} rarity={card.rarity} size={44} rounded="rounded-lg" ring />)}</div>
            </div>
          ) : null}
        </div>
        <div className="custom-draw__roster" aria-label={`${displayed} de ${players.length} cartas reveladas`}>
          <div className="custom-draw__roster-title"><span>CARTAS</span><strong>{displayed}<small> / {players.length}</small></strong></div>
          <div className="custom-draw__roster-list" ref={listRef}>
            {cards.map(({ card, club, crestId }, index) => {
              const rowStep = steps[index];
              const landAt = rowStep ? stepLandAt(rowStep) : 0;
              const landing = !rowStep || t >= rowStep.end ? 1 : easeOut(seg(t, landAt, rowStep.end));
              const flash = rowStep ? pulse(t, landAt, rowStep.end + 320) : 0;
              return (
                <div key={`${card.id}-${index}`} className="custom-draw__roster-row" data-on={landing > 0 && t < (rowStep?.end ?? 0) + 600 ? '' : undefined} style={{ '--rar': getRarityColor(card.rarity), ...(flash > 0 ? { backgroundColor: `rgba(232, 200, 74, ${(flash * 0.14).toFixed(3)})` } : {}) } as CSSProperties}>
                  {landing > 0 ? (
                    <div className="custom-draw__roster-player" style={{ opacity: landing, transform: `translateX(${(1 - landing) * -8}px)` }}>
                      <small className="custom-draw__pos">{POS_PT[card.position] ?? card.position}</small>
                      <Crest crestId={crestId} name={club} size={20} />
                      <span className="custom-draw__roster-identity"><strong>{card.shortName}</strong><small>{club}</small></span>
                      <b className="custom-draw__roster-rating" style={{ color: getRarityColor(card.rarity) }}>{card.overall}</b>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </div>
      {inDrum && group && player && step ? (
        <DrumStage scale={drumScaleFor(root.w, root.h)}>
          <NationDraw t={Math.max(0, t - step.drumStart)} mode={current === 0 ? 'first' : 'next'} kind={group} to={group === 'nation' ? player.nation : canonicalClubName(player.club)} />
        </DrumStage>
      ) : null}
    </div>
  );
}
