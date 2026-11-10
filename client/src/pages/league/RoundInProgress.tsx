import { StatusBanner } from '../../design-system';

/** "Bruno", "Bruno e Ana", "Bruno, Ana e Caio": who the room is still waiting for. */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/**
 * Online, while some players are still watching their match: the screens show what is already open
 * (bot matches, finished matches) and this note says who the rest depends on.
 */
export default function RoundInProgress({ names, className }: { names: string[]; className?: string }) {
  if (names.length === 0) return null;
  return (
    <StatusBanner tone="live" title="Rodada em andamento" className={className}>
      Faltam {namesList(names)}
    </StatusBanner>
  );
}

/** The mark of a team whose match is still being watched: its numbers do not include that match yet. */
export function LiveDot({ label = 'Em jogo' }: { label?: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
      <span className="h-2 w-2 rounded-full bg-(--ui-danger) motion-safe:animate-pulse" />
    </span>
  );
}
