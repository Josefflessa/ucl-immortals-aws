// Dev-only preview (#moldura-animada): avatar frames with light moving over their own art, for approval.
// Nothing here is in the game. Wiring it later is one prop (`animation`) on FramedAvatar.

import { useState } from 'react';
import FramedAvatar from '../../components/account/AvatarFrame';
import type { FrameAnimation } from '../../components/account/AnimatedFrameLayer';
import { AVATAR_FRAMES } from '@shared/game/events';

type Mode = FrameAnimation | 'off';
const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'full', label: 'Completa', hint: 'Cada moldura com a sua receita: a arte brilha e descansa, uma luz corre pelas gemas e pelo metal, estrelas piscam nos pontos mais brilhantes e partículas do tema saem do anel (brasas, neve, bolhas, pólen).' },
  { id: 'sparkle', label: 'Reflexo e estrelas', hint: 'Só o reflexo diagonal e as estrelas, igual em todas.' },
  { id: 'shine', label: 'Só o reflexo', hint: 'Uma faixa de luz cruza a moldura e descansa, a cada 6,4 s.' },
  { id: 'off', label: 'Parada', hint: 'Como as molduras são hoje, para comparar.' },
];

function Portrait({ size }: { size: number }) {
  return (
    <div
      className="grid place-items-center rounded-full bg-gradient-to-b from-slate-500 to-slate-800 font-bold text-slate-200"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      J
    </div>
  );
}

function Avatar({ frameKey, mode, size }: { frameKey: string; mode: Mode; size: number }) {
  return (
    <FramedAvatar frameKey={frameKey} animation={mode === 'off' ? undefined : mode}>
      <Portrait size={size} />
    </FramedAvatar>
  );
}

export default function AnimatedFramePreviewPage() {
  const [mode, setMode] = useState<Mode>('full');
  const [picked, setPicked] = useState('noite-dos-imortais');
  const hint = MODES.find(m => m.id === mode)?.hint;
  const frames = AVATAR_FRAMES;
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-xl font-bold">Molduras animadas (prévia)</h1>
        <p className="mt-1 text-sm text-slate-400">
          A arte de cada moldura continua uma imagem só e nada novo é baixado. A luz é uma cópia da própria arte, mais clara, revelada por máscaras em movimento, então passa pelas gemas e pelo metal de verdade. Toque numa moldura para vê-la grande. Fora do jogo por enquanto.
        </p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Tipo de animação">
          {MODES.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-pressed={mode === m.id}
              className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${mode === m.id ? 'border-amber-300 bg-amber-300 text-slate-900' : 'border-slate-600 bg-slate-800 text-slate-200'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-300">{hint}</p>

        <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 px-4 pb-8 pt-10" aria-label="Moldura em destaque">
          <div className="flex flex-wrap items-end justify-center gap-10">
            <figure className="flex flex-col items-center gap-3">
              <Avatar frameKey={picked} mode="off" size={120} />
              <figcaption className="mt-6 text-xs text-slate-400">Parada</figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-3">
              <Avatar frameKey={picked} mode={mode} size={120} />
              <figcaption className="mt-6 text-xs text-slate-200">{mode === 'off' ? 'Parada' : 'Animada'}</figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-3">
              <Avatar frameKey={picked} mode={mode} size={56} />
              <figcaption className="mt-3 text-xs text-slate-400">Cabeçalho</figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-3">
              <Avatar frameKey={picked} mode={mode} size={40} />
              <figcaption className="mt-2 text-xs text-slate-400">Lista</figcaption>
            </figure>
          </div>
          <p className="mt-6 text-center text-xs text-slate-500">{picked}</p>
        </section>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {frames.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setPicked(f.key)}
              aria-pressed={picked === f.key}
              className={`flex flex-col items-center gap-5 rounded-xl border px-2 pb-4 pt-8 ${picked === f.key ? 'border-amber-300 bg-slate-800' : 'border-slate-800 bg-slate-900'}`}
            >
              <Avatar frameKey={f.key} mode={mode} size={72} />
              <span className="text-xs text-slate-400">{f.name}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">Com “reduzir movimento” ligado no sistema, a camada some e a moldura fica como sempre foi.</p>
      </div>
    </main>
  );
}
