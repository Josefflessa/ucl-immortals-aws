// The three position facts of a player, always in the same order and with the same names:
// where he plays now (the formation slot), his main position and his secondary positions.
import { POS_PT, effectiveSecondaries, type Player } from '@shared/game/gameData';

const FONT = { fontFamily: 'var(--font-game), sans-serif' } as const;
const LABEL = 'text-caption font-bold tracking-wide-caps text-[var(--ui-text-faint)]';

const FIT_STYLE = {
  native: { color: '#22C55E', background: '#22C55E1f', border: '#22C55E66', note: 'na posição' },
  secondary: { color: '#F59E0B', background: '#F59E0B1f', border: '#F59E0B66', note: 'posição secundária' },
  off: { color: '#EF4444', background: '#EF44441f', border: '#EF444466', note: 'fora de posição' },
} as const;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-2">
      <span className={LABEL} style={FONT}>{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

export default function PositionStrip({ player, isStarter, role, fit }: { player: Player; isStarter: boolean; role: string; fit: 'native' | 'secondary' | 'off' }) {
  const secondaries = effectiveSecondaries(player);
  const now = FIT_STYLE[fit];
  return (
    <div className="space-y-1.5 border-t px-4 py-3" style={{ borderColor: '#161626' }} aria-label="Posições do jogador">
      <Row label="JOGANDO DE">
        {isStarter ? (
          <>
            <span className="rounded px-2 py-0.5 text-[13px] font-black" style={{ color: now.color, background: now.background, border: `1px solid ${now.border}`, ...FONT }}>{POS_PT[role] ?? role}</span>
            <span className="text-[12px] font-bold" style={{ color: now.color, ...FONT }}>{now.note}</span>
          </>
        ) : <span className="text-[12px] font-bold text-[var(--ui-text-muted)]" style={FONT}>no banco</span>}
      </Row>
      <Row label="PRINCIPAL">
        <span className="rounded px-2 py-0.5 text-[13px] font-black" style={{ background: '#1c1c2e', color: 'var(--ui-brand)', border: '1px solid var(--ui-brand)', ...FONT }}>{POS_PT[player.position] ?? player.position}</span>
      </Row>
      <Row label="SECUNDÁRIAS">
        {secondaries.length === 0
          ? <span className="text-[12px] font-bold text-[var(--ui-text-faint)]" style={FONT}>nenhuma</span>
          : secondaries.map(pos => (
            <span key={pos} className="rounded px-2 py-0.5 text-[13px] font-bold" style={{ background: '#12121c', color: 'var(--ui-text-soft)', border: '1px solid var(--ui-line)', ...FONT }}>{POS_PT[pos] ?? pos}</span>
          ))}
      </Row>
    </div>
  );
}
