// Dev-only (#animacoes): the animations proposed for the game, each one playing alone so it can be approved one by one.
// Nothing here is wired into the game. Every animation is drawn from one time value, so the slider (or `?s=<id>&v=<variant>&t=<ms>`)
// freezes it at any instant. A tap on the stage (or Enter/Space) jumps to the end; with prefers-reduced-motion it starts at the end.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playSound, installUiSounds, type UiSound } from '../../audio/uiSound';
import BalanceDelta, { BALANCE_DURATION } from '../../components/motion/BalanceDelta';
import BetResult, { betDuration, type BetVariant } from '../../components/motion/BetResult';
import BracketAdvance, { BRACKET_DURATION } from '../../components/motion/BracketAdvance';
import ChemistryTier, { CHEMISTRY_DURATION } from '../../components/motion/ChemistryTier';
import EliminatedSeal, { ELIMINATED_DURATION } from '../../components/motion/EliminatedSeal';
import PhilosophyNode, { PHILOSOPHY_DURATION } from '../../components/motion/PhilosophyNode';
import SellCards, { SELL_DURATION } from '../../components/motion/SellCards';
import SigningCard, { SIGNING_DURATION } from '../../components/motion/SigningCard';
import TradeSwap, { TRADE_DURATION } from '../../components/motion/TradeSwap';
import ChampionMoment, { championDuration, type ChampionVariant } from '../../components/motion/ChampionMoment';
import MissionDone, { MISSION_DURATION } from '../../components/motion/MissionDone';
import { DISPLAY, GAME, MotionStage } from '../../components/motion/MotionParts';
import ProjectLevelUp, { PROJECT_DURATION } from '../../components/motion/ProjectLevelUp';
import QualifiedSeal, { QUALIFIED_DURATION } from '../../components/motion/QualifiedSeal';
import ScoutReveal, { SCOUT_AUTO_TAPS } from '../../components/motion/ScoutReveal';
import TrainingGain, { trainingDuration } from '../../components/motion/TrainingGain';
import { useTimeline, type Cue } from '../../components/motion/useTimeline';

interface Variant { id: string; label: string }
interface Preview {
  id: string;
  title: string;
  when: string;
  variants: Variant[];
  duration: (v: string) => number;
  cues: (v: string) => Cue[];
  height?: number;
  tone?: string;
  render: (t: number, v: string, extra: { taps: (number | null)[]; tap: (i: number) => void }) => ReactNode;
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
    id: 'missao', title: 'Missão concluída', when: 'Ao abrir o resultado de uma missão cumprida.',
    variants: [{ id: 'unica', label: 'Missão cumprida' }],
    duration: () => MISSION_DURATION, height: 380, tone: '#22C55E',
    cues: () => [{ at: 650, sound: 'success' }, { at: 1900, sound: 'coin' }],
    render: t => <MissionDone t={t} />,
  },
  {
    id: 'aposta', title: 'Aposta', when: 'Quando o bilhete é revelado depois da rodada.',
    variants: [{ id: 'exato', label: 'Placar exato' }, { id: 'resultado', label: 'Resultado certo' }, { id: 'perdida', label: 'Perdida' }],
    duration: v => betDuration(v as BetVariant), height: 400,
    cues: v => (v === 'perdida' ? [] : [{ at: 700, sound: v === 'exato' ? 'revealGold' as UiSound : 'success' as UiSound }, { at: 1500, sound: 'coin' as UiSound }]),
    render: (t, v) => <BetResult t={t} variant={v as BetVariant} />,
  },
  {
    id: 'classificado', title: 'Classificado', when: 'No fim da fase de liga, quando o time avança.',
    variants: [{ id: 'direto', label: 'Direto' }, { id: 'playoff', label: 'Playoff' }],
    duration: () => QUALIFIED_DURATION, height: 380,
    cues: () => [{ at: 520, sound: 'success' }],
    render: (t, v) => <QualifiedSeal t={t} variant={v as 'direto' | 'playoff'} />,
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
    duration: () => SELL_DURATION, height: 420, tone: '#E8C84A',
    cues: () => [{ at: 1000, sound: 'coin' }, { at: 1520, sound: 'coin' }, { at: 2040, sound: 'coin' }],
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
    id: 'quimica', title: 'Nível de química', when: 'Quando uma contratação, troca ou mudança de escalação leva a química para um nível acima.',
    variants: [{ id: 'sobe', label: '62 → 78, passa o 75' }],
    duration: () => CHEMISTRY_DURATION, height: 420,
    cues: () => [{ at: 1250, sound: 'confirm' }, { at: 1500, sound: 'success' }],
    render: t => <ChemistryTier t={t} />,
  },
  {
    id: 'filosofia', title: 'Filosofia do técnico', when: 'Depois de confirmar um nó da árvore de filosofia (o ponto já foi gasto).',
    variants: [{ id: 'no', label: 'Libera Posse' }],
    duration: () => PHILOSOPHY_DURATION, height: 400,
    cues: () => [{ at: 400, sound: 'select' }, { at: 1200, sound: 'success' }],
    render: t => <PhilosophyNode t={t} />,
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
  const { t, skip } = useTimeline({ duration, cues, frozen, runKey });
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
      if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLElement && event.target.getAttribute('role') === 'button')) { event.preventDefault(); skip(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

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
      <div className="motion-page__inner">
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

        <MotionStage height={preview.height} tone={preview.tone} onSkip={skip}>
          {preview.render(t, variant, { taps, tap })}
        </MotionStage>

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
