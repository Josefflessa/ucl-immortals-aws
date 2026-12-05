// Dev-only (#animacoes): the animations proposed for the game, each one playing alone so it can be approved one by one.
// Nothing here is wired into the game. Every animation is drawn from one time value, so the slider (or `?s=<id>&v=<variant>&t=<ms>`)
// freezes it at any instant. A tap on the stage (or Enter/Space) jumps to the end; with prefers-reduced-motion it starts at the end.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playSound, installUiSounds, type UiSound } from '../../audio/uiSound';
import BalanceDelta, { BALANCE_DURATION } from '../../components/motion/BalanceDelta';
import BracketAdvance, { BRACKET_DURATION } from '../../components/motion/BracketAdvance';
import { DefaultGoalSkin, FjordGoalSkin, GOAL_SKIN_DURATION, OlympusGoalSkin, ValhallaGoalSkin, type GoalSkinVariant } from '../../components/motion/GoalSkins';
import FanFront, { FAN_DURATION } from '../../components/motion/FanFront';
import EliminatedSeal,{ ELIMINATED_DURATION } from '../../components/motion/EliminatedSeal';
import SellCards, { sellCues, sellDuration } from '../../components/motion/SellCards';
import SigningCard, { SIGNING_DURATION } from '../../components/motion/SigningCard';
import TradeSwap, { TRADE_DURATION } from '../../components/motion/TradeSwap';
import ChampionMoment, { championDuration, type ChampionVariant } from '../../components/motion/ChampionMoment';
import MatchClash, { CLASH_CLUB_NAMES, CLASH_CLUB_SAMPLES, CLASH_CUES, CLASH_EXIT_AT, CLASH_SAMPLES } from '../../components/motion/MatchClash';
import { CLASH_SKINS, CLASH_SKIN_ORDER, type ClashSkin } from '../../components/motion/clashSkins';
import MissionStamps, { MISSION_SAMPLE, missionResultsCues, missionResultsDuration } from '../../components/motion/MissionStamps';
import { DISPLAY, GAME, MotionStage } from '../../components/motion/MotionParts';
import NationDraw, { CLUB_DRAW_MODES, NATION_DRAW_HEIGHT, NATION_DRAW_MODES, nationDrawCues, nationDrawDuration, type NationDrawMode } from '../../components/motion/NationDraw';
import { createKnockoutBracket } from '@shared/game/gameEngine';
import { DEFAULT_COMPETITION_FORMAT } from '@shared/game/competition';
import { playoffDrawBands } from '../../components/motion/drawData';
import KnockoutDraw, { KNOCKOUT_DRAW_HEIGHT, knockoutDrawCheckpoints, knockoutDrawCues, knockoutDrawPlan, type DrawBand, type DrawTeam } from '../../components/motion/KnockoutDraw';
import ListDraw, { listDrawCues, makeListDrawPlan, type DrawItem } from '../../components/motion/ListDraw';
import TraitIcon from '../../components/game/TraitIcon';
import { ALL_TRAIT_IDS, autoPickSquad } from '@shared/game/ruleset';
import { VARIANT_CATALOG } from '@shared/game/shop';
import ProjectLevelUp, { PROJECT_DURATION } from '../../components/motion/ProjectLevelUp';
import QualifiedSeal, { QUALIFIED_DURATION } from '../../components/motion/QualifiedSeal';
import ScoutReveal, { SCOUT_AUTO_TAPS } from '../../components/motion/ScoutReveal';
import TrainingGain, { trainingDuration } from '../../components/motion/TrainingGain';
import { useTimeline, type Cue } from '../../components/motion/useTimeline';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import { RulesDrawPreview, rulesDrawCues, rulesDrawDuration, SquadDrawPreview, squadDrawCues, squadDrawDuration, squadDrawCheckpoints } from '../../components/motion/CustomDrawPreviews';

// Exemplo do sorteio na lista: as 35 características, 3 sorteadas (como o botão Sortear com N = 3).
const LIST_DRAW_ITEMS: DrawItem[] = VARIANT_CATALOG.filter(item => ALL_TRAIT_IDS.includes(item.key)).map(item => ({ id: item.key, title: item.label, art: <TraitIcon trait={item.key} fallback={item.icon} size={38} /> }));
const LIST_DRAW_PICKS = [4, 17, 29];
const LIST_DRAW_PLAN = makeListDrawPlan(LIST_DRAW_ITEMS.length, LIST_DRAW_PICKS, 340);
const CUSTOM_RULES_SAMPLES = {
  sorteio: [{ label: 'Competição', value: 'Liga e mata-mata · 16 times', changed: 1 }, { label: 'Montagem', value: 'Elenco sorteado · 2 reservas', changed: 2 }, { label: 'Cartas', value: 'Todos os países e clubes', changed: 0 }, { label: 'Partidas', value: 'Características liberadas', changed: 0 }, { label: 'Créditos e clube', value: '1500 créditos iniciais · Loja a 100%', changed: 1 }, { label: 'Adversários', value: 'Lendário · Padrão do jogo', changed: 1 }],
  hibrido: [{ label: 'Competição', value: 'Eliminatória direta · 16 times', changed: 2 }, { label: 'Montagem', value: 'Híbrido · 4 sorteadas · 4 reservas', changed: 3 }, { label: 'Cartas', value: 'Clubes: Real Madrid, Barcelona', changed: 1 }, { label: 'Partidas', value: 'Características liberadas · Pênaltis diretos', changed: 1 }, { label: 'Créditos e clube', value: '800 créditos iniciais · Loja a 120%', changed: 2 }, { label: 'Adversários', value: 'Imortal · Padrão do jogo', changed: 1 }],
};
const CUSTOM_SQUAD_SAMPLE = autoPickSquad(13, '4-3-3', (_needed, taken) => ALL_UNIQUE_CARDS.filter(player => !taken.includes(player.id))).filter((player): player is NonNullable<typeof player> => !!player);
const CUSTOM_HYBRID_SAMPLE = CUSTOM_SQUAD_SAMPLE.slice(0, 4);

// Exemplo do sorteio dos playoffs: as quatro faixas do formato de 24 times (9º/10º × 23º/24º até 15º/16º × 17º/18º), o time do jogador na segunda.
const dt = (rank: number, crestId: string, name: string, mine = false): DrawTeam => ({ rank, crestId, name, mine });
const KNOCKOUT_DRAW_BANDS: DrawBand[] = [
  { seeds: [dt(9, 'atletico-madrid', 'Atlético de Madrid'), dt(10, 'juventus', 'Juventus')], pool: [dt(23, 'celtic', 'Celtic'), dt(24, 'feyenoord', 'Feyenoord')], pairs: [1, 0] },
  { seeds: [dt(11, 'benfica', 'Você FC', true), dt(12, 'atalanta', 'Atalanta')], pool: [dt(21, 'ajax', 'Ajax'), dt(22, 'psv', 'PSV')], pairs: [0, 1] },
  { seeds: [dt(13, 'sporting-cp', 'Sporting'), dt(14, 'inter-milan', 'Inter de Milão')], pool: [dt(19, 'porto', 'Porto'), dt(20, 'milan', 'Milan')], pairs: [1, 0] },
  { seeds: [dt(15, 'arsenal', 'Arsenal'), dt(16, 'liverpool', 'Liverpool')], pool: [dt(17, 'barcelona', 'Barcelona'), dt(18, 'manchester-city', 'Manchester City')], pairs: [0, 1] },
];

// Modo Personalizado com 20 classificados: a chave de verdade (`createKnockoutBracket`) vira uma faixa só, quatro cabeças contra quatro.
const CUSTOM_CLUBS: [string, string][] = [
  ['real-madrid', 'Real Madrid'], ['bayern-munich', 'Bayern de Munique'], ['paris-saint-germain', 'PSG'], ['bayer-leverkusen', 'Leverkusen'], ['borussia-dortmund', 'Dortmund'],
  ['aston-villa', 'Aston Villa'], ['monaco', 'Monaco'], ['lille', 'Lille'], ['manchester-city', 'Manchester City'], ['inter-milan', 'Inter de Milão'],
  ['juventus', 'Juventus'], ['arsenal', 'Arsenal'], ['atletico-madrid', 'Atlético de Madrid'], ['liverpool', 'Liverpool'], ['barcelona', 'Barcelona'],
  ['sporting-cp', 'Sporting'], ['benfica', 'Você FC'], ['porto', 'Porto'], ['atalanta', 'Atalanta'], ['celtic', 'Celtic'],
];
const KNOCKOUT_DRAW_CUSTOM: DrawBand[] = playoffDrawBands(
  createKnockoutBracket(CUSTOM_CLUBS.map(([, name], i) => ({ teamId: `T${i + 1}`, teamName: name, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 })), { ...DEFAULT_COMPETITION_FORMAT, qualifiedTeams: 20 }) as never,
  id => { const [crestId, name] = CUSTOM_CLUBS[Number(id.slice(1)) - 1]; return { crestId, name, mine: crestId === 'benfica' }; },
);

// Exemplo do sorteio das oitavas, na ordem da transmissão (7º/8º primeiro, 1º/2º por último): cada par de cabeças enfrenta os dois vencedores
// da faixa de playoff do exemplo acima. As bolas levam a posição de cada vencedor na tabela.
const KNOCKOUT_DRAW_R16: DrawBand[] = [
  { seeds: [dt(7, 'monaco', 'Monaco'), dt(8, 'lille', 'Lille')], pool: [dt(9, 'atletico-madrid', 'Atlético de Madrid'), dt(23, 'celtic', 'Celtic')], pairs: [1, 0], label: '7–8 × 9–24' },
  { seeds: [dt(5, 'borussia-dortmund', 'Dortmund'), dt(6, 'aston-villa', 'Aston Villa')], pool: [dt(11, 'benfica', 'Você FC', true), dt(22, 'psv', 'PSV')], pairs: [1, 0], label: '5–6 × 11–22' },
  { seeds: [dt(3, 'paris-saint-germain', 'PSG'), dt(4, 'bayer-leverkusen', 'Leverkusen')], pool: [dt(13, 'sporting-cp', 'Sporting'), dt(19, 'porto', 'Porto')], pairs: [0, 1], label: '3–4 × 13–20' },
  { seeds: [dt(1, 'real-madrid', 'Real Madrid'), dt(2, 'bayern-munich', 'Bayern de Munique')], pool: [dt(16, 'liverpool', 'Liverpool'), dt(17, 'barcelona', 'Barcelona')], pairs: [1, 0], label: '1–2 × 15–18' },
];

interface Variant { id: string; label: string }
interface Preview {
  id: string;
  title: string;
  when: string;
  variants: Variant[];
  duration: (v: string) => number;
  cues: (v: string) => Cue[];
  /** Com isto o toque no palco (e Enter/Espaço) vai ao próximo ponto, um de cada vez e sem aviso, e a animação ganha o botão "Pular sorteio", que vai ao fim. */
  checkpoints?: (v: string) => number[];
  height?: number;
  tone?: string;
  render: (t: number, v: string, extra: { taps: (number | null)[]; tap: (i: number) => void; runKey: number }) => ReactNode;
}

/** Variante do Confronto: `fase:minha:dele` (e `:pc` para a tela larga). A skin de cada lado vale só para o lado dele. */
function clashSidesOf(variant: string): { data: string; mine: ClashSkin; theirs: ClashSkin } {
  const [data, mine, theirs] = variant.split(':');
  return { data, mine: CLASH_SKINS[mine] ?? CLASH_SKINS.classico, theirs: CLASH_SKINS[theirs] ?? CLASH_SKINS.classico };
}

const PREVIEWS: Preview[] = [
  {
    id: 'saldo', title: 'Saldo', when: 'Toda vez que créditos são gastos ou ganhos.',
    variants: [{ id: 'gastar', label: 'Gastar 300' }, { id: 'ganhar', label: 'Ganhar 120' }],
    duration: () => BALANCE_DURATION, height: 240,
    cues: v => [{ at: 250, sound: v === 'gastar' ? 'spend' : 'coin' }],
    render: (t, v) => <BalanceDelta t={t} variant={v as 'gastar' | 'ganhar'} />,
  },
  {
    id: 'treino', title: 'Treino', when: 'Depois de confirmar "Treinar jogador", que agora mantém o modal aberto.',
    variants: [{ id: '1', label: 'Um treino' }, { id: '3', label: 'Três seguidos' }],
    duration: v => trainingDuration(Number(v)), height: 470, tone: '#FBBF24',
    cues: v => Array.from({ length: Number(v) }, (_, k) => ({ at: 450 + k * 1250, sound: 'confirm' as UiSound })),
    render: (t, v) => <TrainingGain t={t} hits={Number(v)} />,
  },
  {
    id: 'projeto', title: 'Evoluir projeto', when: 'Depois de confirmar "Evoluir" num projeto do clube.',
    variants: [{ id: 'training', label: 'Treinamento' }, { id: 'analysis', label: 'Análise' }, { id: 'betting', label: 'Palpites' }],
    duration: () => PROJECT_DURATION, height: 360,
    cues: () => [{ at: 520, sound: 'success' }],
    render: (t, v) => <ProjectLevelUp t={t} projectId={v} from={2} />,
  },
  {
    id: 'missao', title: 'Resultado das missões', when: 'Ao abrir o resultado das missões depois da partida: as concluídas e as expiradas.',
    variants: [{ id: 'mista', label: 'Uma concluída e uma expirada' }, { id: 'concluida', label: 'Só concluída' }, { id: 'expirada', label: 'Só expirada' }],
    duration: v => missionResultsDuration(v === 'mista' ? 2 : 1), height: 360, tone: '#22C55E',
    cues: v => missionResultsCues(v === 'mista' ? MISSION_SAMPLE : v === 'concluida' ? MISSION_SAMPLE.slice(0, 1) : MISSION_SAMPLE.slice(1)),
    render: (t, v) => <MissionStamps t={t} items={v === 'mista' ? MISSION_SAMPLE : v === 'concluida' ? MISSION_SAMPLE.slice(0, 1) : MISSION_SAMPLE.slice(1)} />,
  },
  {
    id: 'classificado', title: 'Classificado', when: 'No fim da fase de liga, quando o time avança.',
    variants: [{ id: 'direto', label: 'Direto' }, { id: 'playoff', label: 'Playoff' }],
    duration: () => QUALIFIED_DURATION, height: 380,
    cues: () => [{ at: 520, sound: 'success' }],
    render: (t, v) => <QualifiedSeal t={t} variant={v as 'direto' | 'playoff'} data={{ crest: { crestId: 'real-madrid', name: 'Você FC' }, line: v === 'direto' ? 'Direto ao mata-mata' : 'Vai aos playoffs', meta: v === 'direto' ? '3º lugar · 17 pts' : '14º lugar · 11 pts' }} />,
  },
  {
    id: 'confronto', title: 'Confronto (abertura da partida)', when: 'Ao abrir a partida, antes do minuto 1. O relógio só começa depois, e um toque pula. Cada lado usa a skin de quem joga nele: a minha à esquerda, a do adversário (ou a padrão) à direita.',
    variants: [
      { id: 'liga:classico:classico', label: 'Padrão · padrão' },
      ...CLASH_SKIN_ORDER.filter(key => key !== 'classico').map(key => ({ id: `liga:${key}:classico`, label: CLASH_CLUB_NAMES[key] ? `${CLASH_CLUB_NAMES[key]} · celular` : `Eu ${CLASH_SKINS[key].name} · ele padrão` })),
      ...Object.entries(CLASH_CLUB_NAMES).map(([key, club]) => ({ id: `liga:${key}:classico:pc`, label: `${club} · PC (tela larga)` })),
      { id: 'final:valhalla:coliseu', label: 'Valhalla × Coliseu · final' },
      { id: 'final:sengoku:egito', label: 'Sengoku × Templo do Sol · final' },
      { id: 'final:neon:atlantida', label: 'Neon × Atlântida · final' },
      { id: 'liga:egito:neon:pc', label: 'Templo do Sol × Neon · PC (tela larga)' },
    ],
    duration: () => CLASH_EXIT_AT, height: 700, tone: '#C9A84C',
    cues: () => CLASH_CUES,
    render: (t, v) => { const c = clashSidesOf(v); return <MatchClash t={t} data={CLASH_CLUB_SAMPLES[c.mine.key] ?? CLASH_SAMPLES[c.data]} skin={c.mine} opponentSkin={c.theirs} />; },
  },
  {
    id: 'sorteio-playoffs', title: 'Sorteio dos playoffs', when: 'No fim da fase de liga, antes do chaveamento: em cada faixa, os cabeças de chave recebem o adversário que sai da urna. O resultado já está decidido, a animação só o conta.',
    variants: [{ id: 'meu', label: 'Meu time (outras faixas rápidas)' }, { id: 'completo', label: 'Completo (todas na calma)' }, { id: 'personalizado', label: 'Modo Personalizado: 20 classificados (uma faixa de 4)' }],
    duration: v => knockoutDrawPlan(v === 'personalizado' ? KNOCKOUT_DRAW_CUSTOM : KNOCKOUT_DRAW_BANDS, v === 'meu').duration, height: KNOCKOUT_DRAW_HEIGHT, tone: '#E8C84A',
    cues: v => knockoutDrawCues(v === 'personalizado' ? KNOCKOUT_DRAW_CUSTOM : KNOCKOUT_DRAW_BANDS, v === 'meu'),
    checkpoints: v => knockoutDrawCheckpoints(v === 'personalizado' ? KNOCKOUT_DRAW_CUSTOM : KNOCKOUT_DRAW_BANDS, v === 'meu'),
    render: (t, v) => <KnockoutDraw t={t} bands={v === 'personalizado' ? KNOCKOUT_DRAW_CUSTOM : KNOCKOUT_DRAW_BANDS} onlyMine={v === 'meu'} />,
  },
  {
    id: 'sorteio-oitavas', title: 'Sorteio das oitavas', when: 'Depois dos playoffs: cada par de cabeças de chave (7º/8º, 5º/6º, 3º/4º, 1º/2º) enfrenta os vencedores de uma faixa de playoff, e o sorteio decide qual cabeça pega qual vencedor. Quartas e semifinais seguem a chave, sem novo sorteio.',
    variants: [{ id: 'meu', label: 'Meu time (outros pares rápidos)' }, { id: 'completo', label: 'Completo (todos na calma)' }],
    duration: v => knockoutDrawPlan(KNOCKOUT_DRAW_R16, v === 'meu').duration, height: KNOCKOUT_DRAW_HEIGHT, tone: '#E8C84A',
    cues: v => knockoutDrawCues(KNOCKOUT_DRAW_R16, v === 'meu'),
    checkpoints: v => knockoutDrawCheckpoints(KNOCKOUT_DRAW_R16, v === 'meu'),
    render: (t, v) => <KnockoutDraw t={t} bands={KNOCKOUT_DRAW_R16} onlyMine={v === 'meu'} phase="oitavas" />,
  },
  {
    id: 'chave', title: 'Avanço no chaveamento', when: 'Quando um confronto é decidido e a chave é mostrada.',
    variants: [{ id: 'unica', label: 'Oitavas → Quartas' }],
    duration: () => BRACKET_DURATION, height: 340,
    cues: () => [{ at: 1000, sound: 'select' }, { at: 1900, sound: 'confirm' }],
    render: t => <BracketAdvance t={t} />,
  },
  {
    id: 'campeao', title: 'Campeão', when: 'Quando a final é decidida.',
    variants: [{ id: 'meu', label: 'Seu time' }, { id: 'outro', label: 'Outro time' }],
    duration: v => championDuration(v as ChampionVariant), height: 470, tone: '#E8C84A',
    cues: v => (v === 'meu' ? [{ at: 1300, sound: 'champion' as UiSound }] : [{ at: 1300, sound: 'notify' as UiSound }]),
    render: (t, v) => <ChampionMoment t={t} variant={v as ChampionVariant} />,
  },
  {
    id: 'cacatalentos', title: 'Caça-Talentos', when: 'Depois de pagar o Caça-Talentos, no lugar de mostrar os quatro de uma vez.',
    variants: [{ id: 'toque', label: 'Ao toque' }, { id: 'auto', label: 'Sozinho' }],
    // "Ao toque" keeps the clock running so each tap can play its flip; "Sozinho" plays the four flips on its own.
    duration: v => (v === 'auto' ? 3900 : 20000), height: 520,
    cues: () => [{ at: 120, sound: 'tap' }],
    render: (t, v, extra) => <ScoutReveal t={t} taps={v === 'auto' ? SCOUT_AUTO_TAPS : extra.taps} onTap={v === 'auto' ? undefined : extra.tap} />,
  },
  {
    id: 'venda', title: 'Venda de reservas', when: 'Depois de confirmar a venda de uma ou mais reservas no Mercado.',
    variants: [{ id: 'lote', label: 'Três reservas' }],
    duration: () => sellDuration(3), height: 420, tone: '#E8C84A',
    cues: () => sellCues(3),
    render: t => <SellCards t={t} />,
  },
  {
    id: 'contratacao', title: 'Contratação', when: 'Depois de escolher um jogador (Caça-Talentos, pacote ou recrutamento do fim da rodada).',
    variants: [{ id: 'banco', label: 'Vai para o banco' }],
    duration: () => SIGNING_DURATION, height: 520, tone: '#E8C84A',
    cues: () => [{ at: 700, sound: 'revealGold' }, { at: 2650, sound: 'confirm' }],
    render: t => <SigningCard t={t} />,
  },
  {
    id: 'troca', title: 'Troca concluída', when: 'Quando os dois jogadores aceitam a troca (online).',
    variants: [{ id: 'unica', label: 'Troca de cartas' }],
    duration: () => TRADE_DURATION, height: 420, tone: '#60A5FA',
    cues: () => [{ at: 700, sound: 'select' }, { at: 1500, sound: 'success' }],
    render: t => <TradeSwap t={t} />,
  },
  {
    id: 'eliminado', title: 'Eliminado', when: 'Quando o clube é eliminado do mata-mata. O contraponto discreto do Classificado.',
    variants: [{ id: 'quartas', label: 'Quartas de final' }],
    duration: () => ELIMINATED_DURATION, height: 380, tone: '#EF4444',
    cues: () => [{ at: 900, sound: 'notify' }],
    render: t => <EliminatedSeal t={t} />,
  },
  {
    id: 'leque', title: 'Leque do Início', when: 'No Início do celular, ao tocar no leque de Únicas: as três cartas viram uma pilha, saem para os lados e o trio novo abre no lugar.',
    variants: [{ id: 'trocar', label: 'Trocar o trio' }],
    duration: () => FAN_DURATION, height: 400, tone: '#E8C84A',
    cues: () => [{ at: 550, sound: 'tap' }, { at: 800, sound: 'tap' }, { at: 1050, sound: 'tap' }, { at: 1750, sound: 'select' }, { at: 1980, sound: 'select' }, { at: 2210, sound: 'select' }],
    render: t => <FanFront t={t} />,
  },
  {
    id: 'personalizado-regras', title: 'Sorteio das regras', when: 'Ao tocar em Sortear no Modo Personalizado: as seções revelam o resultado já escolhido antes de abrir o editor. Somente prévia.',
    variants: [{ id: 'sorteio', label: 'Elenco sorteado' }, { id: 'hibrido', label: 'Híbrido' }],
    duration: v => rulesDrawDuration(CUSTOM_RULES_SAMPLES[v as keyof typeof CUSTOM_RULES_SAMPLES].length), height: 600, tone: '#E8C84A',
    cues: v => rulesDrawCues(CUSTOM_RULES_SAMPLES[v as keyof typeof CUSTOM_RULES_SAMPLES].length),
    render: (t, v) => <RulesDrawPreview t={t} rows={CUSTOM_RULES_SAMPLES[v as keyof typeof CUSTOM_RULES_SAMPLES]} />,
  },
  {
    id: 'personalizado-elenco', title: 'Sorteio do elenco', when: 'No Sorteio ou no começo do Híbrido: o país ou clube é revelado antes da carta. Toque no palco para avançar cada animação separadamente. Somente prévia.',
    variants: [{ id: 'completo', label: 'Livre · elenco completo' }, { id: 'pais', label: 'País · elenco completo' }, { id: 'clube', label: 'Clube · elenco completo' }, { id: 'hibrido', label: 'Livre · híbrido' }, { id: 'hibrido-pais', label: 'País · híbrido' }, { id: 'hibrido-clube', label: 'Clube · híbrido' }],
    duration: v => squadDrawDuration(v.startsWith('hibrido') ? 4 : CUSTOM_SQUAD_SAMPLE.length, v.includes('pais') ? 'nation' : v.includes('clube') ? 'club' : undefined), height: 690, tone: '#E8C84A',
    cues: v => squadDrawCues(v.startsWith('hibrido') ? 4 : CUSTOM_SQUAD_SAMPLE.length, v.includes('pais') ? 'nation' : v.includes('clube') ? 'club' : undefined),
    checkpoints: v => squadDrawCheckpoints(v.startsWith('hibrido') ? 4 : CUSTOM_SQUAD_SAMPLE.length, v.includes('pais') ? 'nation' : v.includes('clube') ? 'club' : undefined),
    render: (t, v) => <SquadDrawPreview t={t} players={v.startsWith('hibrido') ? CUSTOM_HYBRID_SAMPLE : CUSTOM_SQUAD_SAMPLE} hybrid={v.startsWith('hibrido')} group={v.includes('pais') ? 'nation' : v.includes('clube') ? 'club' : undefined} />,
  },
  {
    id: 'pais', title: 'País sorteado', when: 'No draft do Modo Personalizado com o estilo País sorteado: a cada escolha, e as cartas do país entram em seguida, no próprio draft (primeira escolha, depois de cada carta e a cada veto).',
    variants: NATION_DRAW_MODES.map(m => ({ id: m.id, label: m.label })),
    duration: v => nationDrawDuration(v as NationDrawMode), height: NATION_DRAW_HEIGHT, tone: '#E8C84A',
    cues: v => nationDrawCues(v as NationDrawMode),
    render: (t, v) => { const m = NATION_DRAW_MODES.find(item => item.id === v)!; return <NationDraw t={t} mode={m.id} from={m.from} to={m.to} />; },
  },
  {
    id: 'clube', title: 'Clube sorteado', when: 'No draft do Modo Personalizado com o estilo Clube sorteado: a mesma coreografia do País sorteado, com escudos no tambor. Ainda não está no draft, que mostra só o escudo no topo. Aprove para ligar.',
    variants: CLUB_DRAW_MODES.map(m => ({ id: m.id, label: m.label })),
    duration: v => nationDrawDuration(v as NationDrawMode), height: NATION_DRAW_HEIGHT, tone: '#E8C84A',
    cues: v => nationDrawCues(v as NationDrawMode),
    render: (t, v) => { const m = CLUB_DRAW_MODES.find(item => item.id === v)!; return <NationDraw t={t} mode={m.id} from={m.from} to={m.to} kind="club" />; },
  },
  {
    id: 'sorteio-lista', title: 'Sorteio na lista', when: 'No editor do Modo Personalizado, ao tocar em Sortear numa lista de características, países, clubes, formações, táticas, técnicos ou escudos: um tambor revela os itens já sorteados e os reúne na bandeja. Esta animação já está ligada ao editor.',
    variants: [{ id: 'tres', label: '3 de 35' }],
    duration: () => LIST_DRAW_PLAN.duration, height: LIST_DRAW_PLAN.tray.height, tone: '#E8C84A',
    cues: () => listDrawCues(LIST_DRAW_PLAN),
    render: t => <ListDraw t={t} plan={LIST_DRAW_PLAN} items={LIST_DRAW_ITEMS} noun="características" />,
  },
  {
    id: 'gol-padrao', title: 'Tela de gol: Padrão (hoje)', when: 'A tela de gol que existe hoje, para comparar (cópia fiel no tamanho do celular, e a versão "No PC" na tela larga, desenhada pelo mesmo esqueleto das skins). Quem não tem skin vê esta.',
    variants: [{ id: 'normal', label: 'Gol a favor' }, { id: 'hat', label: 'Hat-trick' }, { id: 'contra', label: 'Gol contra do rival' }, { id: 'against', label: 'Gol sofrido' }, { id: 'pc', label: 'No PC' }],
    duration: v => (v === 'against' ? 2800 : GOAL_SKIN_DURATION), height: 600, tone: '#FFD700',
    cues: () => [],
    render: (t, v) => <DefaultGoalSkin t={t} variant={v === 'pc' ? 'normal' : v as GoalSkinVariant} wide={v === 'pc'} />,
  },
  {
    id: 'gol-salao', title: 'Tela de gol: Salão de Valhalla', when: 'Skin da tela de gol (passe da Temporada 1). Mesmo esqueleto, mesma informação e mesmos tempos da Padrão: muda só a superfície. Vale só para o gol de quem a equipou.',
    variants: [{ id: 'normal', label: 'Gol' }, { id: 'hat', label: 'Hat-trick' }, { id: 'contra', label: 'Gol contra do rival' }, { id: 'pc', label: 'No PC' }],
    duration: () => GOAL_SKIN_DURATION, height: 600, tone: '#D9B46A',
    cues: () => [],
    render: (t, v) => <ValhallaGoalSkin t={t} variant={v === 'pc' ? 'normal' : v as GoalSkinVariant} wide={v === 'pc'} />,
  },
  {
    id: 'gol-fiorde', title: 'Tela de gol: Fiorde dos Corvos', when: 'Skin da tela de gol (passe da Temporada 1). Mesmo esqueleto, mesma informação e mesmos tempos da Padrão: muda só a superfície. Vale só para o gol de quem a equipou.',
    variants: [{ id: 'normal', label: 'Gol' }, { id: 'hat', label: 'Hat-trick' }, { id: 'contra', label: 'Gol contra do rival' }, { id: 'pc', label: 'No PC' }],
    duration: () => GOAL_SKIN_DURATION, height: 600, tone: '#2E9E8A',
    cues: () => [],
    render: (t, v) => <FjordGoalSkin t={t} variant={v === 'pc' ? 'normal' : v as GoalSkinVariant} wide={v === 'pc'} />,
  },
  {
    id: 'gol-olimpo', title: 'Tela de gol: Trovão do Olimpo', when: 'Skin da tela de gol (Panteão do Olimpo). Mesmo esqueleto, mesma informação e mesmos tempos da Padrão: muda só a superfície. Vale só para o gol de quem a equipou.',
    variants: [{ id: 'normal', label: 'Gol' }, { id: 'hat', label: 'Hat-trick' }, { id: 'contra', label: 'Gol contra do rival' }, { id: 'pc', label: 'No PC' }],
    duration: () => GOAL_SKIN_DURATION, height: 600, tone: '#D8B25A',
    cues: () => [],
    render: (t, v) => <OlympusGoalSkin t={t} variant={v === 'pc' ? 'normal' : v as GoalSkinVariant} wide={v === 'pc'} />,
  },
];

function readHash() {
  const query = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const s = PREVIEWS.find(p => p.id === query.get('s')) ?? PREVIEWS[0];
  const v = s.variants.find(item => item.id === query.get('v'))?.id ?? s.variants[0].id;
  const t = query.get('t');
  return { s: s.id, v, t: t !== null && t !== '' && !Number.isNaN(Number(t)) ? Number(t) : null };
}

export default function MotionPreviewPage() {
  const initial = useMemo(readHash, []);
  const [selected, setSelected] = useState(initial.s);
  const [variant, setVariant] = useState(initial.v);
  const [frozen, setFrozen] = useState<number | null>(initial.t);
  const [runKey, setRunKey] = useState(0);
  const [taps, setTaps] = useState<(number | null)[]>([null, null, null, null]);
  const preview = PREVIEWS.find(p => p.id === selected) ?? PREVIEWS[0];
  const duration = preview.duration(variant);
  const cues = useMemo(() => preview.cues(variant), [preview, variant]);
  const { t, skip, seek } = useTimeline({ duration, cues, frozen, runKey });
  const checkpoints = useMemo(() => preview.checkpoints?.(variant) ?? null, [preview, variant]);
  // Toque no palco: vai ao próximo ponto da animação, sem aviso de que é de um em um. O botão "Pular sorteio" (some quando o sorteio acaba) vai ao fim.
  const nextStep = checkpoints?.find(point => point > t + (preview.id === 'personalizado-elenco' ? 0 : 120));
  const stepSkip = () => { if (nextStep !== undefined) seek(nextStep); };
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => { installUiSounds(); }, []);
  useEffect(() => {
    const query = new URLSearchParams({ s: selected, v: variant });
    if (frozen !== null) query.set('t', String(Math.round(frozen)));
    history.replaceState(null, '', `#animacoes?${query}`);
  }, [selected, variant, frozen]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLElement && event.target.getAttribute('role') === 'button')) {
        event.preventDefault();
        // Como o toque no palco: nos sorteios, um de cada vez.
        if (checkpoints) { if (nextStep !== undefined) seek(nextStep); } else skip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip, seek, checkpoints, nextStep]);

  const replay = () => { setFrozen(null); setTaps([null, null, null, null]); setRunKey(k => k + 1); };
  const choose = (id: string) => { const next = PREVIEWS.find(p => p.id === id)!; setSelected(id); setVariant(next.variants[0].id); setFrozen(null); setTaps([null, null, null, null]); setRunKey(k => k + 1); };
  const chooseVariant = (id: string) => { setVariant(id); setFrozen(null); setTaps([null, null, null, null]); setRunKey(k => k + 1); };
  const tap = (index: number) => {
    setTaps(list => list.map((value, i) => (i === index ? tRef.current : value)));
    playSound(index === 0 ? 'revealGold' : index === 1 ? 'revealSilver' : 'revealBronze');
  };
  const sounds = cues.map(cue => cue.sound).filter((sound, i, list) => list.indexOf(sound) === i);

  return (
    <main className="motion-page">
      <div className={variant === 'pc' || variant.endsWith(':pc') ? 'motion-page__inner motion-page__inner--wide' : 'motion-page__inner'}>
        <h1 style={{ ...DISPLAY, fontSize: 28, letterSpacing: '.03em' }}>Prévia de animações</h1>
        <p style={{ ...GAME, marginTop: 4, fontSize: 13, color: 'var(--ui-text-muted)' }}>Nada disto está no jogo. Aprove cada uma.</p>

        <div className="motion-chips" style={{ marginTop: 14 }} role="group" aria-label="Animação">
          {PREVIEWS.map((p, i) => (
            <button key={p.id} type="button" className="motion-chip" aria-pressed={p.id === selected} onClick={() => choose(p.id)}>{i + 1} · {p.title}</button>
          ))}
        </div>

        <h2 style={{ ...DISPLAY, fontSize: 24, marginTop: 22 }}>{PREVIEWS.indexOf(preview) + 1}. {preview.title}</h2>
        <p style={{ ...GAME, marginTop: 2, marginBottom: 12, fontSize: 14, color: 'var(--ui-text-soft)' }}>{preview.when}</p>

        {preview.variants.length > 1 && (
          <div className="motion-chips" style={{ marginBottom: 12 }} role="group" aria-label="Versão">
            {preview.variants.map(item => (
              <button key={item.id} type="button" className="motion-chip" aria-pressed={item.id === variant} onClick={() => chooseVariant(item.id)}>{item.label}</button>
            ))}
          </div>
        )}

        <MotionStage height={preview.height} tone={preview.tone} onSkip={checkpoints ? stepSkip : skip}>
          {preview.render(t, variant, { taps, tap, runKey })}
        </MotionStage>

        {checkpoints && preview.id !== 'personalizado-elenco' && frozen === null && nextStep !== undefined && t < checkpoints[checkpoints.length - 1] ? (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
            <button type="button" className="motion-chip" style={{ minWidth: 160 }} onClick={skip}>Pular sorteio</button>
          </div>
        ) : null}

        <div style={{ ...GAME, marginTop: 14, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="motion-chip" style={{ minWidth: 96, color: 'var(--ui-brand-strong)', borderColor: 'var(--ui-brand-line)' }} onClick={replay}>Repetir</button>
            <input className="motion-slider" type="range" min={0} max={duration} step={10} value={Math.round(t)} aria-label="Instante da animação" onChange={event => setFrozen(Number(event.target.value))} />
          </div>
          <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ui-text-muted)' }}>
            <span>{Math.round(t)} ms{frozen !== null ? ' · congelado' : ''}</span>
            <span>duração {(duration / 1000).toFixed(1)} s</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ui-text-muted)' }}>Som: {sounds.length ? sounds.join(', ') : 'nenhum'}{preview.id === 'cacatalentos' && variant === 'toque' ? ' · toque em cada carta para revelar' : ''}</div>
        </div>
      </div>
    </main>
  );
}
