import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playSound, type UiSound } from '../../audio/uiSound';
import { merchantMediaSource } from '../../lib/merchantMedia';

const SNAPSHOT_MAX = 1280;

export type ShopKeeperId = 'pacotes' | 'banners' | 'cosmeticos';

/** The poster covers startup. Modals show a snapshot so the video layer cannot flicker through the backdrop. */
export default function ShopKeeper({ id, active, modalOpen }: { id: ShopKeeperId; active: boolean; modalOpen: boolean }) {
  const [failed, setFailed] = useState(false);
  const [src] = useState(() => merchantMediaSource(`/shop/${id}.mp4`));
  const video = useRef<HTMLVideoElement>(null);
  const snapshot = useRef<HTMLCanvasElement>(null);
  const showSnapshot = active && modalOpen;
  useLayoutEffect(() => {
    const player = video.current;
    if (!player) return;
    if (active && !modalOpen) {
      void player.play().catch(() => undefined);
      return;
    }
    player.pause();
    const frame = snapshot.current;
    if (!frame || player.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const context = frame.getContext('2d');
    if (!context) return;
    // Behind the blurred modal a 1280px frame is plenty; a full 1920x1080 copy costs several times more.
    const k = Math.min(1, SNAPSHOT_MAX / player.videoWidth);
    frame.width = Math.round(player.videoWidth * k);
    frame.height = Math.round(player.videoHeight * k);
    context.drawImage(player, 0, 0, frame.width, frame.height);
    frame.style.visibility = 'visible';
  }, [id, active, modalOpen]);
  const cover = 'pointer-events-none absolute inset-0 size-full select-none object-cover';
  return failed || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? (
    <picture>
      <source media="(min-aspect-ratio: 1/1)" srcSet={`/shop/${id}-wide.webp`} />
      <img src={`/shop/${id}-portrait.webp`} alt="" draggable={false} decoding="async" className={cover} />
    </picture>
  ) : (
    <>
      {showSnapshot ? (
        <>
          <img src={`/shop/${id}-poster.webp`} alt="" draggable={false} className={cover} />
          <canvas ref={snapshot} aria-hidden="true" className={`${cover} invisible`} />
        </>
      ) : null}
      <video ref={video} src={src} poster={`/shop/${id}-poster.webp`} loop muted playsInline aria-hidden="true" onError={() => setFailed(true)} className={`${cover}${showSnapshot ? ' invisible' : ''}`} />
    </>
  );
}

const SPEAKER: Record<ShopKeeperId, { name: string; voice: UiSound; face: string }> = {
  pacotes: { name: 'Barney', voice: 'voiceBarbudo', face: '56% 25%' },
  banners: { name: 'Larry', voice: 'voiceRaposa', face: '45% 30%' },
  cosmeticos: { name: 'Clotilde', voice: 'voiceCoruja', face: '51% 29%' },
};

/** Cut corners, like the game's gold buttons. */
export const CUT = '[clip-path:polygon(14px_0,calc(100%_-_14px)_0,100%_14px,100%_calc(100%_-_14px),calc(100%_-_14px)_100%,14px_100%,0_calc(100%_-_14px),0_14px)]';

/** What the merchant says: typed out letter by letter with the merchant's own voice; a tap finishes the line, then moves to the next (after the last it goes back to `loopFrom`, so the chat never runs out). Mount it with a new `key` to restart the script. */
export function ShopKeeperDialog({ id, lines, loopFrom, paused }: { id: ShopKeeperId; lines: readonly string[]; loopFrom: number; paused: boolean }) {
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(0);
  const text = lines[line] ?? '';
  const done = shown >= text.length;

  useEffect(() => {
    setShown(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0);
  }, [text]);
  useEffect(() => {
    if (paused || done) return;
    const timer = window.setInterval(() => setShown(count => count + 1), 30);
    return () => window.clearInterval(timer);
  }, [paused, done]);
  useEffect(() => {
    if (!paused && shown > 0 && !done && shown % 2 === 0 && text[shown - 1] !== ' ') playSound(SPEAKER[id].voice);
  }, [paused, shown, done, text, id]);

  const advance = () => (done ? setLine(current => (current + 1 < lines.length ? current + 1 : loopFrom)) : setShown(text.length));

  const { name, face } = SPEAKER[id];
  return (
    <button
      type="button"
      onClick={advance}
      aria-label={`${name}: ${text}`}
      className="group relative mt-10 block min-h-24 w-full cursor-pointer text-left text-base leading-relaxed text-[var(--ui-text)] [transform:translateZ(0)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)] sm:mt-12 sm:min-h-28 sm:text-xl xl:mt-16 xl:min-h-36 xl:text-3xl"
    >
      <span aria-hidden="true" className={`absolute inset-0 bg-gradient-to-b from-[var(--ui-brand-hover)] via-[var(--ui-brand)] to-[#6b5420] ${CUT}`} />
      <span aria-hidden="true" className={`absolute inset-[2px] bg-gradient-to-b from-[#1d1d2e] to-[#0a0a12] ${CUT}`} />
      <span aria-hidden="true" className="absolute -top-10 left-4 flex items-end gap-3 sm:-top-12 sm:left-6 xl:-top-16 xl:left-8 xl:gap-5">
        <span className="size-16 shrink-0 rounded-full border-[3px] border-[var(--ui-brand-strong)] bg-[#0a0a12] bg-no-repeat shadow-[0_0_0_3px_#0a0a12,0_6px_14px_rgba(0,0,0,0.7)] sm:size-20 xl:size-28 xl:border-4" style={{ backgroundImage: `url(/shop/${id}-portrait.webp)`, backgroundSize: '250%', backgroundPosition: face }} />
        <span className="mb-1.5 -skew-x-12 bg-gradient-to-b from-[var(--ui-brand-strong)] to-[var(--ui-brand)] px-4 pt-0.5 shadow-[0_3px_0_#6b5420] xl:mb-3 xl:px-6">
          <span className="block skew-x-12 [font-family:var(--font-display),sans-serif] text-xl uppercase leading-snug tracking-wider text-[var(--ui-brand-ink)] sm:text-2xl xl:text-4xl">{name}</span>
        </span>
      </span>
      <span aria-hidden="true" className="relative block py-4 pl-5 pr-11 pt-8 sm:pl-7 sm:pr-14 sm:pt-9 xl:pl-10 xl:pr-20 xl:pt-14">{text.slice(0, shown)}</span>
      {done && lines.length > 1 ? <span aria-hidden="true" className="absolute inset-y-0 right-5 flex items-center pt-5 xl:right-8 xl:pt-8"><span className={`text-sm text-[var(--ui-brand-strong)] xl:text-2xl ${paused ? '' : 'motion-safe:animate-bounce'}`}>▼</span></span> : null}
    </button>
  );
}
