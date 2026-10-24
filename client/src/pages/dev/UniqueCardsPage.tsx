// Dev-only (#unicas): editor for the photo framing of Única cards.
// Pick a card, drag the photo, use the wheel (or the sliders) to resize it, fine-tune with the
// arrow keys, then "Salvar" writes photoX / photoY / photoW into UNIQUE_STYLE (PlayerCard.tsx)
// through the dev server (vite.config.ts). `?ids=a_unico,b_unico` limits the list.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import PlayerCard, { UNIQUE_STYLE } from '../../components/game/PlayerCard';

type Frame = { photoX: number; photoY: number; photoW: number };
const round = (n: number) => Math.round(n * 10) / 10;

export default function UniqueCardsPage() {
  const wanted = new URLSearchParams(location.search).get('ids')?.split(',').filter(Boolean);
  const cards = (wanted ? ALL_UNIQUE_CARDS.filter(card => wanted.includes(card.id)) : ALL_UNIQUE_CARDS).filter(card => UNIQUE_STYLE[card.id]);
  const [selectedId, setSelectedId] = useState(cards[cards.length - 1]?.id ?? '');
  const style = UNIQUE_STYLE[selectedId];
  const [frame, setFrame] = useState<Frame>(() => style ? { photoX: style.photoX, photoY: style.photoY, photoW: style.photoW } : { photoX: 0, photoY: 0, photoW: 100 });
  const [saved, setSaved] = useState<Frame | null>(null);
  const [status, setStatus] = useState('');
  const [, setTick] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; start: Frame } | null>(null);

  // Load the selected card's current framing.
  useEffect(() => {
    const current = UNIQUE_STYLE[selectedId];
    if (!current) return;
    const next = { photoX: current.photoX, photoY: current.photoY, photoW: current.photoW };
    setFrame(next);
    setSaved(next);
    setStatus('');
  }, [selectedId]);

  // Live preview: the card reads UNIQUE_STYLE when it renders, so write the edit there.
  useEffect(() => {
    const current = UNIQUE_STYLE[selectedId];
    if (!current) return;
    Object.assign(current, frame);
    setTick(tick => tick + 1);
  }, [frame, selectedId]);

  const update = (patch: Partial<Frame>) => setFrame(current => {
    const next = { ...current, ...patch };
    return { photoX: round(next.photoX), photoY: round(next.photoY), photoW: round(Math.max(20, Math.min(220, next.photoW))) };
  });

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start: frame };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const box = boxRef.current?.getBoundingClientRect();
    if (!start || !box) return;
    update({
      photoX: start.start.photoX + ((event.clientX - start.x) / box.width) * 100,
      photoY: start.start.photoY + ((event.clientY - start.y) / box.height) * 100,
    });
  };
  const onPointerUp = () => { drag.current = null; };

  // Wheel resizes around the photo's centre, so it does not drift away while scaling.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.shiftKey ? 0.5 : 2;
      setFrame(current => {
        const photoW = Math.max(20, Math.min(220, current.photoW + (event.deltaY < 0 ? step : -step)));
        return { photoX: round(current.photoX - (photoW - current.photoW) / 2), photoY: current.photoY, photoW: round(photoW) };
      });
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [selectedId]);

  // Arrow keys nudge (Shift = finer).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.tagName === 'INPUT') return;
      const step = event.shiftKey ? 0.2 : 1;
      if (event.key === 'ArrowLeft') update({ photoX: frame.photoX - step });
      else if (event.key === 'ArrowRight') update({ photoX: frame.photoX + step });
      else if (event.key === 'ArrowUp') update({ photoY: frame.photoY - step });
      else if (event.key === 'ArrowDown') update({ photoY: frame.photoY + step });
      else if (event.key === '+' || event.key === '=') update({ photoW: frame.photoW + step });
      else if (event.key === '-') update({ photoW: frame.photoW - step });
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const save = async () => {
    setStatus('Salvando…');
    try {
      const response = await fetch('/__dev/unique-style', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: selectedId, ...frame }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Falha ao salvar');
      setSaved(frame);
      setStatus('Salvo no código.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Falha ao salvar');
    }
  };

  const dirty = !saved || saved.photoX !== frame.photoX || saved.photoY !== frame.photoY || saved.photoW !== frame.photoW;
  const card = cards.find(entry => entry.id === selectedId);
  const slider = (label: string, key: keyof Frame, min: number, max: number) => (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-20 text-white/70">{label}</span>
      <input type="range" min={min} max={max} step={0.5} value={frame[key]} onChange={event => update({ [key]: Number(event.target.value) })} className="flex-1" />
      <input type="number" step={0.5} value={frame[key]} onChange={event => update({ [key]: Number(event.target.value) })} className="w-20 rounded bg-white/10 px-2 py-1 text-right" />
    </label>
  );

  return (
    <div className="flex min-h-screen gap-6 bg-[#0b0b14] p-6 text-white">
      <aside className="w-56 shrink-0 space-y-1 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 48px)' }}>
        <h1 className="mb-3 text-lg font-black">Cartas Únicas</h1>
        {cards.map(entry => (
          <button key={entry.id} type="button" onClick={() => setSelectedId(entry.id)}
            className={`block w-full rounded px-3 py-2 text-left text-sm ${entry.id === selectedId ? 'bg-[#e8c84a] font-bold text-black' : 'bg-white/5 hover:bg-white/10'}`}>
            {entry.shortName} <span className="opacity-60">· {entry.club}</span>
          </button>
        ))}
      </aside>

      <main className="flex flex-1 flex-wrap items-start gap-10">
        {card ? (
          <div className="flex flex-col items-center gap-3">
            {/* The overlay catches the drag; the card under it updates live. */}
            <div ref={boxRef} className="relative inline-block select-none">
              <PlayerCard key={`${card.id}-${frame.photoX}-${frame.photoY}-${frame.photoW}`} player={card} scale={1.8} />
              <div
                className="absolute inset-0 cursor-grab rounded-2xl outline-1 outline-dashed outline-white/25 active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                title="Arraste para mover · roda do mouse para mudar o tamanho"
              />
            </div>
            <p className="text-xs text-white/50">Arraste para mover · roda do mouse muda o tamanho (Shift = fino) · setas e +/− ajustam</p>
          </div>
        ) : null}

        <div className="w-[26rem] space-y-4">
          <h2 className="text-xl font-black">{card?.shortName}</h2>
          {slider('Esquerda', 'photoX', -60, 80)}
          {slider('Topo', 'photoY', -60, 80)}
          {slider('Largura', 'photoW', 20, 220)}
          <div className="flex gap-2">
            <button type="button" onClick={() => void save()} disabled={!dirty}
              className="flex-1 rounded-lg bg-[#e8c84a] px-4 py-2 font-black text-black disabled:opacity-40">Salvar no código</button>
            <button type="button" onClick={() => saved && setFrame(saved)} disabled={!dirty}
              className="rounded-lg border border-white/20 px-4 py-2 font-bold disabled:opacity-40">Desfazer</button>
          </div>
          {status ? <p className="text-sm text-white/70">{status}</p> : null}
          <pre className="overflow-x-auto rounded bg-black/40 p-3 text-xs text-white/70">{`photoX: ${frame.photoX}, photoY: ${frame.photoY}, photoW: ${frame.photoW}`}</pre>

          {/* Small sizes, as the card appears in the draft and the album. */}
          {card ? (
            <div className="flex items-end gap-4">
              <PlayerCard key={`s1-${frame.photoX}-${frame.photoY}-${frame.photoW}`} player={card} scale={0.8} />
              <PlayerCard key={`s2-${frame.photoX}-${frame.photoY}-${frame.photoW}`} player={card} compact />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
