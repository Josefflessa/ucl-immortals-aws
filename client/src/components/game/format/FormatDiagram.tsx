// A small drawing of how each competition format plays out: a league table, a table feeding a bracket, groups
// feeding a bracket, or a straight bracket. It tells the shape of the tournament at a glance, so the choice
// does not depend on reading four paragraphs. Drawn in the current colour (gold when chosen, grey otherwise).
import type { CompetitionFormatId } from '@shared/game/competition';

const W = 120;
const H = 64;

/** A league table: rows of different widths, the leader's row stronger. */
function Table({ x, y, rows, width }: { x: number; y: number; rows: number; width: number }) {
  return (
    <g>
      {Array.from({ length: rows }, (_, index) => (
        <rect key={index} x={x} y={y + index * 8} width={width - index * 3} height={5} rx={2.5} fill="currentColor" opacity={index === 0 ? 1 : 0.42} />
      ))}
    </g>
  );
}

/** A bracket of `size` slots on the left converging to a final on the right. */
function Bracket({ x, y, width, height, size }: { x: number; y: number; width: number; height: number; size: 4 | 8 }) {
  const rounds = size === 8 ? 3 : 2;
  const colWidth = width / (rounds + 1);
  const lines: string[] = [];
  let slots = size;
  let ys = Array.from({ length: slots }, (_, index) => y + (height / slots) * (index + 0.5));
  for (let round = 0; round < rounds; round += 1) {
    const x1 = x + colWidth * round;
    const x2 = x + colWidth * (round + 1);
    const next: number[] = [];
    for (let index = 0; index < ys.length; index += 2) {
      const mid = (ys[index] + ys[index + 1]) / 2;
      lines.push(`M${x1} ${ys[index]}H${x1 + colWidth / 2}V${mid}M${x1} ${ys[index + 1]}H${x1 + colWidth / 2}V${mid}M${x1 + colWidth / 2} ${mid}H${x2}`);
      next.push(mid);
    }
    ys = next;
    slots /= 2;
  }
  return (
    <g>
      <path d={lines.join('')} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
      <circle cx={x + width + 3} cy={ys[0]} r={4.5} fill="currentColor" />
    </g>
  );
}

/** Four small group boxes. */
function Groups({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[0, 1].flatMap(col => [0, 1].map(row => (
        <g key={`${col}${row}`}>
          <rect x={x + col * 22} y={y + row * 28} width={19} height={24} rx={4} fill="none" stroke="currentColor" strokeWidth={1.4} opacity={0.7} />
          {[0, 1, 2].map(line => <rect key={line} x={x + col * 22 + 3.5} y={y + row * 28 + 4 + line * 6.5} width={line === 0 ? 12 : 8} height={3} rx={1.5} fill="currentColor" opacity={line === 0 ? 1 : 0.42} />)}
        </g>
      )))}
    </g>
  );
}

export default function FormatDiagram({ id, className }: { id: CompetitionFormatId; className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={{ league: 'Tabela de pontos corridos', league_knockout: 'Tabela seguida de mata-mata', groups_knockout: 'Grupos seguidos de mata-mata', knockout: 'Chaves de mata-mata' }[id]} className={className}>
      {id === 'league' ? <Table x={22} y={8} rows={7} width={76} /> : null}
      {id === 'league_knockout' ? (
        <>
          <Table x={4} y={14} rows={5} width={36} />
          <path d="M46 32H58M54 28l4 4-4 4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
          <Bracket x={64} y={6} width={46} height={52} size={4} />
        </>
      ) : null}
      {id === 'groups_knockout' ? (
        <>
          <Groups x={4} y={4} />
          <path d="M52 32H62M58 28l4 4-4 4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
          <Bracket x={68} y={6} width={42} height={52} size={4} />
        </>
      ) : null}
      {id === 'knockout' ? <Bracket x={8} y={4} width={96} height={56} size={8} /> : null}
    </svg>
  );
}
