// Como uma skin de Confronto aparece fora da partida: uma miniatura (passe, Inventário, cartão do evento) e a pré-visualização inteira,
// que toca a abertura de verdade com a skin escolhida de um lado e a padrão do outro. Só mostra, nada aqui concede ou equipa.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEFAULT_CLASH_SKIN_KEY } from '@shared/game/clashSkins';
import { Button } from '../../design-system';
import { useMediaQuery } from '../../lib/useMediaQuery';
import MatchClash, { CLASH_CLUB_SAMPLES, CLASH_EXIT_AT, CLASH_SAMPLES, type ClashData } from './MatchClash';
import { CLASH_SKINS, DEFAULT_CLASH_SKIN } from './clashSkins';
import { useTimeline } from './useTimeline';

/** A chave da skin padrão (a conta não guarda a padrão: `null` vale como ela). */
export const clashSkinOrDefault = (key: string | null | undefined) => (key && CLASH_SKINS[key] ? CLASH_SKINS[key] : CLASH_SKINS[DEFAULT_CLASH_SKIN]);

/** Miniatura 3:4 da skin: o fundo dela e os dois escudos de arte (ou os anéis da padrão) lado a lado. */
export function ClashSkinThumb({ skinKey, className, style }: { skinKey: string | null | undefined; className?: string; style?: React.CSSProperties }) {
  const skin = clashSkinOrDefault(skinKey ?? DEFAULT_CLASH_SKIN_KEY);
  const art = skin.art;
  return (
    <span className={`relative block aspect-[3/4] overflow-hidden rounded-md border border-white/15 ${className ?? ''}`} style={{ background: `linear-gradient(180deg, ${skin.palette.field[0]}, ${skin.palette.field[1]})`, ...style }} aria-hidden="true">
      {art?.wallpaper ? <img src={art.wallpaper.portrait} alt="" draggable={false} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" /> : null}
      <span className="absolute inset-x-0 top-[34%] flex justify-center">
        {([['mine', skin.palette.mine], ['theirs', skin.palette.theirs]] as const).map(([side, color], index) => (
          art
            ? <img key={side} src={side === 'mine' ? art.disc.mine : art.disc.theirs} alt="" draggable={false} loading="lazy" decoding="async" className="w-[46%] shrink-0" style={{ marginLeft: index === 1 ? '-8%' : 0 }} />
            : <span key={side} className="block aspect-square w-[40%] shrink-0 rounded-full border-2" style={{ borderColor: color, marginLeft: index === 1 ? '-4%' : 0 }} />
        ))}
      </span>
    </span>
  );
}

/**
 * A pré-visualização grande: a abertura toca uma vez e fica na tela com tudo à mostra. "Ver de novo" repete. Sem som.
 * O palco tem tamanho fixo (celular 360×640, PC 960×600) e é reduzido por inteiro para caber na largura e na altura que há,
 * em vez de espremer os textos num quadro pequeno.
 */
export function ClashSkinShowcase({ skinKey, className, data, opponentSkinKey, maxViewportHeightRatio = 0.6, allowUpscale = false }: { skinKey: string | null | undefined; className?: string; data?: ClashData; opponentSkinKey?: string | null; maxViewportHeightRatio?: number; allowUpscale?: boolean }) {
  const skin = clashSkinOrDefault(skinKey);
  const showcaseData = data ?? CLASH_CLUB_SAMPLES[skinKey ?? ''] ?? CLASH_SAMPLES.liga;
  const opponentSkin = opponentSkinKey ? clashSkinOrDefault(opponentSkinKey) : showcaseData.away.crestId ? CLASH_SKINS[showcaseData.away.crestId] ?? CLASH_SKINS[DEFAULT_CLASH_SKIN] : CLASH_SKINS[DEFAULT_CLASH_SKIN];
  const pc = useMediaQuery('(min-width: 1024px)');
  const [stageW, stageH] = pc ? [960, 600] : [360, 640];
  const [runKey, setRunKey] = useState(0);
  // Termina no choque, com tudo à mostra (a subida dos escudos ao placar só faz sentido na partida de verdade). Com reduzir movimento já nasce no fim.
  const { t } = useTimeline({ duration: CLASH_EXIT_AT, cues: [], frozen: null, runKey });
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      const fit = Math.min(el.clientWidth / stageW, (window.innerHeight * maxViewportHeightRatio) / stageH);
      setScale(Math.max(0.3, allowUpscale ? fit : Math.min(1, fit)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [stageW, stageH, maxViewportHeightRatio, allowUpscale]);
  useEffect(() => { setRunKey(key => key + 1); }, [skinKey]);
  return (
    <div ref={box} className={`grid w-full justify-items-center gap-3 ${className ?? ''}`}>
      <div className="relative overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)]" style={{ width: stageW * scale, height: stageH * scale }}>
        <div className="absolute left-0 top-0" style={{ width: stageW, height: stageH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <MatchClash t={t} data={showcaseData} skin={skin} opponentSkin={opponentSkin} />
        </div>
      </div>
      <Button type="button" intent="secondary" onClick={() => setRunKey(key => key + 1)}>VER DE NOVO</Button>
    </div>
  );
}
