// CONFRONTO — a abertura da partida: os dois times entram, se chocam no centro e o VS assenta.
// Depois o geral, a formação e o técnico de cada lado entram, e os escudos sobem até o placar para a partida começar.
// Quando tocaria: ao abrir a partida, antes do minuto 1 (o relógio só começa depois). É só apresentação, os dados já estão decididos.
// A cena tem um esqueleto único. A skin (`clashSkins.ts`) troca cores, painéis, placa do VS, entrada e mascotes, nunca a informação.
// Cada lado usa a skin de quem joga nele: a minha à esquerda e a do adversário (ou a padrão) à direita.
// Sem flash, brilho nem partículas: o impacto é um tranco curto na cena, o recuo dos escudos e a linha de encontro que engrossa.
import { useEffect, useRef, useState } from 'react';
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import type { Cue } from './useTimeline';
import { CLASH_SKINS, DEFAULT_CLASH_SKIN, type ClashMascot, type ClashSkin } from './clashSkins';
import { easeOut, easeOutBack, lerp, seg } from './motionMath';

export const CLASH_DURATION = 3550;
/** Em que instante os escudos começam a subir ao placar e o fundo começa a se desfazer: é aqui que a partida pode começar. */
export const CLASH_EXIT_AT = 2750;
const APPROACH = [150, 700];
const IMPACT = 700;
const ROWS = [1050, 1300, 1550];
const EXIT = [CLASH_EXIT_AT, 3450];
const CREST = 108;
// O que fica no meio e é compartilhado é fixo para todo mundo, qualquer que seja a skin de cada lado.
const SEAM: [number, number][] = [[50, 0], [50, 100]];
const LINE = 'rgba(255,255,255,.3)';
const ACCENT = 'var(--ui-brand-strong)';
const WHISTLE = 'APITO INICIAL';
const SHAKE = 8;
export const CLASH_CUES: Cue[] = [{ at: 520, sound: 'select' }, { at: 700, sound: 'revealSilver' }, { at: 2750, sound: 'confirm' }];
/** Quanto a camada de tom passa da tela de cada lado: maior que o maior tranco de qualquer skin (hoje 9 px). */
const SHAKE_BLEED = 24;

export interface ClashSide {
  crestId?: string;
  name: string;
  /** Geral do time: média do overall efetivo dos 11 titulares, a mesma conta de MatchFieldView. */
  overall: number;
  formation: string;
  coach: string;
}
/** Onde um escudo pousa no fim: o centro e a largura do escudo do placar real, em px da tela da cena. */
export interface ClashTarget { x: number; y: number; size: number }
export interface ClashData { stage: string; home: ClashSide; away: ClashSide }

export const CLASH_SAMPLES: Record<string, ClashData> = {
  liga: {
    stage: 'FASE DE LIGA · RODADA 3',
    home: { crestId: 'real-madrid', name: 'Você FC', overall: 86, formation: '4-3-3', coach: 'Ancelotti' },
    away: { crestId: 'bayern-munich', name: 'Bayern', overall: 83, formation: '4-2-3-1', coach: 'Kompany' },
  },
  final: {
    stage: 'FINAL · JOGO ÚNICO',
    home: { crestId: 'real-madrid', name: 'Você FC', overall: 90, formation: '4-3-3', coach: 'Ancelotti' },
    away: { crestId: 'manchester-city', name: 'Man. City', overall: 92, formation: '3-2-4-1', coach: 'Guardiola' },
  },
};

/** Amostras da prévia italiana: cada clube aparece com o próprio nome e escudo. */
export const CLASH_CLUB_NAMES: Record<string, string> = { juventus: 'Juventus', milan: 'Milan', 'inter-milan': 'Inter', napoli: 'Napoli' };
export const CLASH_CLUB_SAMPLES: Record<string, ClashData> = {
  juventus: { stage: 'FASE DE LIGA · RODADA 3', home: { crestId: 'juventus', name: 'Juventus', overall: 86, formation: '3-5-2', coach: 'Motta' }, away: { crestId: 'inter-milan', name: 'Inter', overall: 84, formation: '3-5-2', coach: 'Inzaghi' } },
  milan: { stage: 'FASE DE LIGA · RODADA 3', home: { crestId: 'milan', name: 'Milan', overall: 85, formation: '4-2-3-1', coach: 'Conceição' }, away: { crestId: 'napoli', name: 'Napoli', overall: 84, formation: '3-4-3', coach: 'Conte' } },
  'inter-milan': { stage: 'FASE DE LIGA · RODADA 3', home: { crestId: 'inter-milan', name: 'Inter', overall: 87, formation: '3-5-2', coach: 'Inzaghi' }, away: { crestId: 'milan', name: 'Milan', overall: 85, formation: '4-2-3-1', coach: 'Conceição' } },
  napoli: { stage: 'FASE DE LIGA · RODADA 3', home: { crestId: 'napoli', name: 'Napoli', overall: 84, formation: '3-4-3', coach: 'Conte' }, away: { crestId: 'juventus', name: 'Juventus', overall: 86, formation: '3-5-2', coach: 'Motta' } },
};

/** Tranco do impacto: abalo que decai depressa. Determinístico em `t`, então um quadro congelado é estável. */
function shake(t: number, amount: number) {
  const u = seg(t, IMPACT, IMPACT + 340);
  if (u <= 0 || u >= 1) return { x: 0, y: 0 };
  const a = amount * (1 - u) * (1 - u);
  return { x: Math.sin(u * 38) * a, y: Math.cos(u * 31) * a * 0.6 };
}

const VS_PLATE = 'M32 3a29 29 0 1 0 0.01 0Z';

function Row({ label, left, right, t, at, big }: { label: string; left: string | number; right: string | number; t: number; at: number; big?: boolean }) {
  const p = easeOut(seg(t, at, at + 340));
  // Número: conta de 0 até o valor, só mostra o caminho (o valor já está decidido).
  const k = typeof left === 'number' ? easeOut(seg(t, at + 60, at + 760)) : 1;
  const show = (v: string | number) => (typeof v === 'number' ? Math.round(v * k) : v);
  const size = big ? 40 : 20;
  return (
    <div style={{ opacity: p, display: 'grid', gridTemplateColumns: '1fr 86px 1fr', alignItems: 'center', columnGap: 8 }}>
      <div style={{ textAlign: 'right', transform: `translateX(${(1 - p) * -18}px)` }}>
        <span className="tabular-nums" style={{ ...DISPLAY, fontSize: size, lineHeight: 1, color: '#fff' }}>{show(left)}</span>
      </div>
      <span style={{ ...GAME, textAlign: 'center', fontSize: 11, fontWeight: 800, letterSpacing: '.14em', color: 'var(--ui-text-muted)' }}>{label}</span>
      <div style={{ transform: `translateX(${(1 - p) * 18}px)` }}>
        <span className="tabular-nums" style={{ ...DISPLAY, fontSize: size, lineHeight: 1, color: '#fff' }}>{show(right)}</span>
      </div>
    </div>
  );
}

/** O mascote de um lado, de pé atrás do escudo (a base dele fica na base do escudo, então a cabeça sobe por trás). Acompanha o escudo na entrada, no recuo e na subida ao placar. */
function Mascot({ art, side, x, y, scale, fade }: { art: ClashMascot; side: 1 | -1; x: number; y: number; scale: number; fade: number }) {
  // A arte olha para um lado só: espelha para o lado de cada time olhar para o centro.
  const flip = (side === -1) === Boolean(art.facesLeft);
  return (
    <img src={art.src} alt="" aria-hidden="true" draggable={false}
      style={{ position: 'absolute', left: `${x}%`, top: `calc(${y}% + ${CREST / 2 - 2}px)`, width: art.width, marginLeft: -art.width / 2 + side * -art.outset, transformOrigin: '50% 100%', transform: `translateY(-100%) scale(${scale}) scaleX(${flip ? -1 : 1})`, opacity: fade }} />
  );
}

/**
 * Cada lado do choque usa a skin de quem joga nele: a metade da esquerda (o jogador) usa a skin do jogador, a da direita usa a skin do adversário, ou a padrão
 * se ele não tiver. A skin define as duas variantes de posição (`mine` = esquerda, `theirs` = direita), então duas pessoas com a mesma skin ainda ficam
 * em lados com cores diferentes. O que é global (linha de encontro, placa do VS, entrada, tranco, apito e sons) vem da skin do jogador.
 */
export default function MatchClash({ t, data = CLASH_SAMPLES.liga, skin = CLASH_SKINS[DEFAULT_CLASH_SKIN], opponentSkin, reveal = false, targets = null }: { t: number; data?: ClashData; skin?: ClashSkin; opponentSkin?: ClashSkin; /** No jogo: o fundo se desfaz no fim e deixa ver a tela da partida por baixo (a mesma tela). Na prévia fica falso e a cena traz um placar de exemplo. */ reveal?: boolean; /** Os escudos pousam nestes pontos (os escudos do placar real). Sem isso, sobem para os cantos de cima. */ targets?: { mine: ClashTarget; theirs: ClashTarget } | null }) {
  const { home, away } = data;
  const left = skin;
  const right = opponentSkin ?? CLASH_SKINS[DEFAULT_CLASH_SKIN];
  // O papel de parede tem uma versão em retrato (celular) e uma em paisagem (PC): vale a proporção da própria cena.
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const wide = box.w > box.h;
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Se alguma das metades tem papel de parede, o título e os dados se acomodam à cena dele (título no teto, dados acima da faixa do chão).
  const wall = Boolean(left.art?.wallpaper || right.art?.wallpaper);
  const panels = easeOut(seg(t, 0, 520));
  const exit = easeOut(seg(t, EXIT[0], EXIT[1]));
  const sk = shake(t, SHAKE);
  // O encontro comprime os painéis por um instante e engrossa a linha: o impacto lido na cena, sem luz.
  const bump = Math.sin(Math.PI * seg(t, IMPACT, IMPACT + 260));
  const approach = seg(t, APPROACH[0], APPROACH[1]);
  const fly = approach * approach;
  const recoil = easeOutBack(seg(t, IMPACT, IMPACT + 320));
  const CY = 40;
  const crestPos = (side: 1 | -1) => {
    const start = { x: side === -1 ? -26 : 126, y: CY };
    const hit = { x: side === -1 ? 38 : 62, y: CY };
    const rest = { x: side === -1 ? 29 : 71, y: CY };
    return t < IMPACT ? { x: lerp(start.x, hit.x, fly), y: lerp(start.y, hit.y, fly) } : { x: lerp(hit.x, rest.x, recoil), y: CY };
  };
  const toBoard = easeOut(seg(t, EXIT[0] + 80, EXIT[1]));
  // Destino: o escudo do placar real (px da tela convertidos para % da coluna do conteúdo) ou, sem ele, os cantos de cima.
  const columnW = Math.min(box.w || 1, 520);
  const columnLeft = ((box.w || 1) - columnW) / 2;
  const destOf = (side: 1 | -1) => {
    const target = side === -1 ? targets?.mine : targets?.theirs;
    if (!target || !box.w || !box.h) return { x: side === -1 ? 11 : 89, y: 6.5, scale: 0.3 };
    return { x: ((target.x - columnLeft) / columnW) * 100, y: (target.y / box.h) * 100, scale: target.size / CREST };
  };
  const place = (side: 1 | -1) => {
    const base = crestPos(side);
    const dest = destOf(side);
    return { x: lerp(base.x, dest.x, toBoard), y: lerp(base.y, dest.y, toBoard), scale: lerp(1, dest.scale, toBoard) };
  };
  const hm = place(-1);
  const aw = place(1);
  const body = 1 - exit;
  const names = easeOut(seg(t, 520, 900));
  const stamp = easeOutBack(seg(t, IMPACT + 20, IMPACT + 300));
  const rule = easeOut(seg(t, 250, 800));
  const top = easeOut(seg(t, 300, 700));
  const whistle = easeOut(seg(t, 1900, 2200));
  const ring = easeOut(seg(t, 180, 620));
  const seamPts = SEAM.map(([x, y]) => `${x},${y}`);
  const minePoly = ['0,0', ...seamPts, '0,100'].join(' ');
  const theirsPoly = ['100,0', '100,100', ...[...seamPts].reverse()].join(' ');
  const seamLine = seamPts.join(' ');
  // As mesmas metades, em porcentagem, para recortar o fundo de cada skin.
  const clipOf = (pts: string) => `polygon(${pts.split(' ').map(p => p.split(',').map(n => `${n}%`).join(' ')).join(', ')})`;
  const mineClip = clipOf(minePoly);
  const theirsClip = clipOf(theirsPoly);
  const mascotFade = easeOut(seg(t, 380, 800)) * body;
  const COLUMN = 520;
  const shakeT = `translate(${sk.x}px, ${sk.y}px)`;
  const vsOn = (t >= IMPACT + 20 ? 1 : 0) * body;
  const sides = [
    { side: -1 as const, s: left, color: left.palette.mine, tint: left.palette.mine, art: left.art?.disc.mine, mascot: left.mascots?.mine, p: hm, d: home, clip: mineClip },
    { side: 1 as const, s: right, color: right.palette.theirs, tint: right.palette.theirs, art: right.art?.disc.theirs, mascot: right.mascots?.theirs, p: aw, d: away, clip: theirsClip },
  ];
  return (
    <div ref={rootRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: reveal ? 'transparent' : `linear-gradient(180deg, ${left.palette.field[0]}, ${left.palette.field[1]})` }}>
      {/* Fundo de cada metade, da skin de cada lado: o campo e, se houver, o papel de parede (chega num leve avanço de câmera e sai quando a partida vai começar). */}
      {sides.map(({ side, s, clip }) => {
        const w = s.art?.wallpaper;
        return (
          <div key={side} aria-hidden="true" style={{ position: 'absolute', inset: 0, clipPath: clip, opacity: reveal ? body : 1, background: `linear-gradient(180deg, ${s.palette.field[0]}, ${s.palette.field[1]})` }}>
            {w ? (
              <>
                <img src={wide ? w.wide : w.portrait} alt="" draggable={false}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: easeOut(seg(t, 0, 420)) * body, transform: `scale(${lerp(1.06, 1, easeOut(seg(t, 0, 2400)))})`, willChange: 'transform' }} />
                {/* Escurece de leve o fundo todo e, com mais força, só a beira de baixo (o chão de algumas skins é claro e o apito precisa ler sobre ele). */}
                <i style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(5,7,13,.74) 0%, rgba(5,7,13,.5) 9%, rgba(5,7,13,.22) 22%, rgba(5,7,13,.22) 100%)', opacity: easeOut(seg(t, 0, 420)) * body }} />
              </>
            ) : null}
          </div>
        );
      })}
      {/* O placar que recebe os escudos (de exemplo, só na prévia: no jogo o placar é o da própria partida, por baixo). */}
      {reveal ? null : <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 52, opacity: easeOut(seg(t, EXIT[0] + 300, EXIT[1])), borderBottom: '1px solid var(--ui-line-subtle)', background: 'rgba(5,7,13,.6)', display: 'grid', placeItems: 'center' }}>
        <span className="tabular-nums" style={{ ...DISPLAY, fontSize: 26, color: '#fff', letterSpacing: '.12em' }}>0 – 0</span>
      </div>}

      {/* Camada da tela toda: o tom de cada time. Treme junto com o conteúdo, mas é maior que a tela pela margem do tranco, para o tremor nunca descobrir as bordas. */}
      <div style={{ position: 'absolute', inset: -SHAKE_BLEED, transform: shakeT }}>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: body }}>
          <polygon points={minePoly} fill={left.palette.mine} fillOpacity={left.art?.wallpaper ? 0.12 : 0.2} transform={`translate(${(1 - panels) * -100 - exit * 30 + bump * 1.6} 0)`} />
          <polygon points={theirsPoly} fill={right.palette.theirs} fillOpacity={right.art?.wallpaper ? 0.12 : 0.2} transform={`translate(${(1 - panels) * 100 + exit * 30 - bump * 1.6} 0)`} />
          <polyline points={seamLine} fill="none" stroke={LINE} strokeOpacity={panels} strokeWidth={1.5 + bump * 3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      {/* Coluna do conteúdo: no celular ocupa a tela, no PC fica centrada e não se espalha. */}
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: `min(100%, ${COLUMN}px)`, transform: `translateX(-50%) ${shakeT}` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: wall ? '3.5%' : '8%', textAlign: 'center', opacity: top * body, transform: `translateY(${(1 - top) * -8}px)`, ...GAME }}>
          <div style={wall ? { display: 'inline-block', padding: '7px 18px', borderRadius: 8, background: 'rgba(8,11,18,.88)', border: `1px solid ${LINE}`, fontSize: 12, fontWeight: 800, letterSpacing: '.2em', color: 'var(--ui-text)' } : { fontSize: 12, fontWeight: 800, letterSpacing: '.2em', color: 'var(--ui-text-soft)' }}>{data.stage}</div>
          {wall ? null : <div style={{ margin: '8px auto 0', height: 1, width: `${rule * 56}%`, background: LINE }} />}
        </div>

        {/* Peça de arte atrás de cada escudo de clube (da skin do lado, se trouxer): rola na entrada, treme no impacto e se vai antes dos escudos subirem. */}
        {sides.map(({ side, s, art }) => {
          if (!art || !s.art) return null;
          const size = s.art.disc.size;
          const wobbleU = seg(t, IMPACT, IMPACT + 520);
          const roll = (1 - easeOut(approach)) * 230 * side * -1 + Math.sin(wobbleU * 22) * 7 * (1 - wobbleU) * side * -1 * (wobbleU > 0 && wobbleU < 1 ? 1 : 0);
          const gone = 1 - easeOut(seg(t, EXIT[0], EXIT[0] + 380));
          return <img key={side} src={art} alt="" aria-hidden="true" draggable={false} style={{ position: 'absolute', left: `${crestPos(side).x}%`, top: `${crestPos(side).y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, opacity: ring * gone, transform: `rotate(${roll}deg) scale(${lerp(0.85, 1, ring)})`, willChange: 'transform' }} />;
        })}

        {/* Anel de cada escudo sem arte: marca o time e some quando o escudo vai ao placar. */}
        {sides.map(({ side, art, p, tint }) => (art ? null : (
          <div key={side} style={{ position: 'absolute', left: `${p.x}%`, top: `${p.y}%`, width: CREST + 24, height: CREST + 24, marginLeft: -(CREST + 24) / 2, marginTop: -(CREST + 24) / 2, borderRadius: '50%', border: `2px solid ${tint}`, opacity: 0.8 * ring * body, transform: `scale(${lerp(0.7, 1, ring)})` }} />
        )))}

        {/* O espaço do mascote de cada lado: só desenha se a skin do lado trouxer a arte. */}
        {sides.map(({ side, mascot, p }) => (mascot ? <Mascot key={side} art={mascot} side={side} x={p.x} y={p.y} scale={p.scale} fade={mascotFade} /> : null))}

        {sides.map(({ side, d, color }) => (
          <div key={side} style={{ position: 'absolute', top: wall ? '53.2%' : '57%', left: side === -1 ? '3%' : '53%', width: '44%', textAlign: 'center', opacity: names * body, transform: `translateX(${(1 - names) * side * 30}px)` }}>
            <div style={{ ...DISPLAY, fontSize: 22, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</div>
            <div style={{ margin: '6px auto 0', width: 36, height: 3, background: color, borderRadius: 2 }} />
          </div>
        ))}

        {/* Os três dados ficam centrados na faixa entre os nomes e o apito (com papel de parede, terminam acima da faixa do chão); o apito fica embaixo, sobre o chão, seja qual for a altura da cena. */}
        <div style={{ position: 'absolute', left: '4%', right: '4%', top: wall ? '58.5%' : '66%', bottom: wall ? '18%' : '9%', opacity: body, display: 'grid', alignContent: 'center', gap: 12 }}>
          <Row label="GERAL" left={home.overall} right={away.overall} t={t} at={ROWS[0]} big />
          <Row label="FORMAÇÃO" left={home.formation} right={away.formation} t={t} at={ROWS[1]} />
          <Row label="TÉCNICO" left={home.coach} right={away.coach} t={t} at={ROWS[2]} />
        </div>

        <div style={{ position: 'absolute', left: 0, right: 0, bottom: '4.5%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, opacity: whistle * body, ...GAME }}>
          <i style={{ width: `${whistle * 14}%`, height: 1, background: LINE }} />
          <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '.26em', color: ACCENT }}>{WHISTLE}</span>
          <i style={{ width: `${whistle * 14}%`, height: 1, background: LINE }} />
        </div>

        {/* Escudos de clube: eles é que viajam até o placar. */}
        {sides.map(({ side, p, d }) => (
          <div key={side} style={{ position: 'absolute', left: `${p.x}%`, top: `${p.y}%`, width: CREST, height: CREST, marginLeft: -CREST / 2, marginTop: -CREST / 2, transform: `scale(${p.scale})`, willChange: 'transform' }}>
            <Crest crestId={d.crestId} name={d.name} size={CREST} />
          </div>
        ))}

        {/* VS por último: fica por cima dos dois escudos, no vão entre eles, e treme junto. */}
        <svg aria-hidden="true" viewBox="0 0 64 64" style={{ position: 'absolute', left: '50%', top: `${CY}%`, width: 60, height: 60, marginLeft: -30, marginTop: -30, opacity: vsOn, transform: `scale(${lerp(2.2, 1, stamp)})` }}>
          <path d={VS_PLATE} fill="var(--ui-surface-1)" stroke={ACCENT} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <div style={{ position: 'absolute', left: '50%', top: `${CY}%`, width: 60, height: 60, marginLeft: -30, marginTop: -30, display: 'grid', placeItems: 'center', opacity: vsOn, transform: `scale(${lerp(2.2, 1, stamp)})` }}>
          <span style={{ ...DISPLAY, fontSize: 23, color: ACCENT, letterSpacing: '.04em' }}>VS</span>
        </div>
      </div>
    </div>
  );
}
