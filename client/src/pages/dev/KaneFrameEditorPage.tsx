// Dev-only (#molduras-kane): ajuste do encaixe da moldura da Bola de Ouro do Kane, nível a nível.
// Os sliders movem a moldura sobre a carta (com a moldura padrão embaixo, como no jogo). "Salvar no
// código" grava os valores em KANE_GALA_PLACEMENT (AlbumLevelFrame.tsx) pelo servidor de dev.

import { useState } from 'react';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import PlayerCard from '../../components/game/PlayerCard';
import { KANE_GALA_PLACEMENT, type FramePlacement } from '../../components/game/AlbumLevelFrame';
import '../../index.css';

type Level = 1 | 2 | 3 | 4 | 5;
const LEVELS: Level[] = [1, 2, 3, 4, 5];
const kane = ALL_UNIQUE_CARDS.find(card => card.id === 'kane_ballon_dor_2026_unico')!;
const CARD_PX = 260; // largura da carta na prévia
const CARD_NATURAL = 200; // largura natural do PlayerCard (escala 1)
const round4 = (n: number) => Math.round(n * 10000) / 10000;

const RANGES: Record<keyof FramePlacement, [number, number, number]> = {
  left: [-0.05, 0.2, 0.0005],
  top: [-0.05, 0.25, 0.0005],
  width: [0.9, 1.35, 0.0005],
  height: [0.9, 1.35, 0.0005],
};

export default function KaneFrameEditorPage() {
  const [level, setLevel] = useState<Level>(2);
  const [values, setValues] = useState<Record<2 | 3 | 4 | 5, FramePlacement>>(() => ({ ...KANE_GALA_PLACEMENT }));
  const [saved, setSaved] = useState<Record<2 | 3 | 4 | 5, FramePlacement>>(() => ({ ...KANE_GALA_PLACEMENT }));
  const [showBox, setShowBox] = useState(true);
  const [frameOpacity, setFrameOpacity] = useState(1);
  const [status, setStatus] = useState('');

  // ★1 é a carta normal, sem a moldura da Bola de Ouro: fica aqui só para comparar.
  const isGala = level !== 1;
  const p = isGala ? values[level] : KANE_GALA_PLACEMENT[2];
  const dirty = isGala && JSON.stringify(values[level]) !== JSON.stringify(saved[level]);
  const scale = CARD_PX / CARD_NATURAL;
  const update = (key: keyof FramePlacement, value: number) => {
    if (!isGala) return;
    setValues(prev => ({ ...prev, [level]: { ...prev[level as 2 | 3 | 4 | 5], [key]: round4(value) } }));
  };

  const save = async () => {
    if (!isGala) return;
    setStatus('salvando...');
    const response = await fetch('/__dev/kane-frame', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ level, ...values[level] }),
    });
    if (!response.ok) { const body = (await response.json()) as { error?: string }; setStatus(`erro: ${body.error ?? "falhou"}`); return; }
    setSaved(prev => ({ ...prev, [level]: { ...values[level as 2 | 3 | 4 | 5] } }));
    setStatus(`nível ${level} salvo em AlbumLevelFrame.tsx`);
  };

  const slider = (key: keyof FramePlacement, label: string) => {
    const [min, max, step] = RANGES[key];
    return (
      <label className="flex items-center gap-3 text-sm">
        <span className="w-16 font-bold">{label}</span>
        <input type="range" min={min} max={max} step={step} value={p[key]} disabled={!isGala} onChange={event => update(key, Number(event.target.value))} className="flex-1" />
        <input type="number" step={step} value={p[key]} disabled={!isGala} onChange={event => update(key, Number(event.target.value))} className="w-24 rounded bg-black/40 px-2 py-1 font-mono text-xs" />
      </label>
    );
  };

  return (
    <main className="min-h-screen bg-[#0b1220] p-6 text-white">
      <div className="mx-auto flex max-w-5xl flex-row items-start gap-8">
        <div className="flex shrink-0 flex-col items-center gap-4">
          <style>{`.kane-gala-only [data-player-card] > img[src="/cards/card-frame.webp"], .kane-gala-only [data-player-card] > div[style*="z-index: 1"] { display: none !important; }`}</style>
          <div className={`relative${isGala ? " kane-gala-only" : ""}`} style={{ width: CARD_PX, height: CARD_PX * 243 / 150 }}>
            <div className="absolute inset-0" style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: CARD_NATURAL, height: CARD_NATURAL * 243 / 150 }}>
              <PlayerCard player={kane} scale={1} />
            </div>
            {isGala ? <img
              src={`/cards/kane-gala/album-level-${level}.webp`}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                left: `${-p.left * 100}%`,
                top: `${-p.top * 100}%`,
                width: `${p.width * 100}%`,
                height: `${p.height * 100}%`,
                maxWidth: 'none',
                pointerEvents: 'none',
                opacity: frameOpacity,
                zIndex: 10,
              }}
            /> : null}
            {showBox ? <div className="pointer-events-none absolute inset-0 border border-dashed border-cyan-300/70" style={{ zIndex: 11 }} /> : null}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {LEVELS.map(lv => (
              <button key={lv} type="button" onClick={() => setLevel(lv)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-bold ${lv === level ? 'border-[#e8c84a] bg-[#e8c84a]/15 text-[#f6dc7a]' : 'border-white/20 bg-white/5'}`}>
                ★{lv}{dirty && lv === level ? ' *' : ''}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-xs text-white/70">
            <label className="flex items-center gap-2"><input type="checkbox" checked={showBox} onChange={event => setShowBox(event.target.checked)} /> caixa da carta</label>
            <label className="flex items-center gap-2">moldura <input type="range" min={0} max={1} step={0.05} value={frameOpacity} onChange={event => setFrameOpacity(Number(event.target.value))} /></label>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <h1 className="text-xl font-black">{isGala ? `Moldura da Bola de Ouro · ★${level}` : 'Carta normal · ★1'}</h1>
          <p className="text-sm text-white/60">
            Ajuste até a janela da moldura coincidir com a caixa tracejada e com o escudo padrão embaixo. Esquerda e topo são o quanto a moldura passa para fora da carta; largura e altura são o tamanho dela em relação à carta.
          </p>
          {slider('left', 'Esquerda')}
          {slider('top', 'Topo')}
          {slider('width', 'Largura')}
          {slider('height', 'Altura')}
          <div className="flex gap-2">
            <button type="button" onClick={() => void save()} disabled={!dirty}
              className="flex-1 rounded-lg bg-[#e8c84a] px-4 py-2 font-black text-black disabled:opacity-40">Salvar no código</button>
            <button type="button" onClick={() => setValues(prev => ({ ...prev, [level]: { ...saved[level as 2 | 3 | 4 | 5] } }))} disabled={!dirty}
              className="rounded-lg border border-white/20 px-4 py-2 font-bold disabled:opacity-40">Desfazer</button>
          </div>
          {status ? <p className="text-sm text-white/70">{status}</p> : null}
          <pre className="overflow-x-auto rounded bg-black/40 p-3 text-xs text-white/70">{`${level}: { left: ${p.left}, top: ${p.top}, width: ${p.width}, height: ${p.height} }`}</pre>
        </div>
      </div>
    </main>
  );
}
