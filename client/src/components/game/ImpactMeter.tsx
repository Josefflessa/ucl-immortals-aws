// UCL Immortals — leitura visual do impacto tático (formação/tática).
// Converte o perfil numérico do motor em três sinais fáceis de ler. Os números internos continuam
// ocultos: a interface explica a direção do efeito sem transformar o balanceamento em uma planilha.

interface Axes { attack: number; defense: number; control: number; }

// value → nível qualitativo -3..+3. A escala mantém uma categoria intermediária para
// que impactos médios não sejam apresentados como "muito".
function level(v: number): number {
  const m = Math.abs(v);
  const mag = m >= 3 ? 3 : m >= 2 ? 2 : m > 0 ? 1 : 0;
  return Math.sign(v) * mag;
}

const ARROWS: Record<number, { txt: string; color: string }> = {
  1:  { txt: '▲',  color: '#7FCF6A' },
  2:  { txt: '▲▲', color: '#4ADE80' },
  3:  { txt: '▲▲▲', color: '#22C55E' },
  0:  { txt: '—',  color: '#4A4A5A' },
  [-1]: { txt: '▼',  color: '#F08A5D' },
  [-2]: { txt: '▼▼', color: '#FB923C' },
  [-3]: { txt: '▼▼▼', color: '#EF4444' },
};

const STATUS: Record<number, string> = {
  1: 'Um pouco mais',
  2: 'Mais',
  3: 'Muito mais',
  0: 'Estável',
  [-1]: 'Um pouco menos',
  [-2]: 'Menos',
  [-3]: 'Muito menos',
};

const AXES: { key: keyof Axes; label: string; explanation: string }[] = [
  { key: 'control', label: 'CONTROLE', explanation: 'Gera mais iniciativa, volume de jogadas e posse' },
  { key: 'attack',  label: 'ATAQUE',  explanation: 'Torna suas chances mais perigosas' },
  { key: 'defense', label: 'DEFESA',  explanation: 'Reduz o perigo das chances adversárias' },
];

/** The same three signals as rows (label, wording, arrows), for a narrow column next to a pitch. */
export function ImpactRows({ profile }: { profile: Axes }) {
  return (
    <div className="flex flex-col gap-1.5">
      {AXES.map(({ key, label, explanation }) => {
        const lvl = level(profile[key]);
        const a = ARROWS[lvl];
        return (
          <div key={key} role="img" title={`${label}: ${explanation}`} aria-label={`${label}: ${STATUS[lvl]}. ${explanation}`} className="rounded-lg px-2.5 py-1.5" style={{ background: '#0A0A14', border: '1px solid #1C1C30' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-label font-black tracking-[0.08em]" style={{ color: '#9A9AAF', fontFamily: 'var(--font-game), sans-serif' }}>{label}</span>
              <span className="shrink-0 text-sm font-black leading-none" style={{ color: a.color }}>{a.txt}</span>
            </div>
            <div className="text-label font-bold leading-tight" style={{ color: a.color, fontFamily: 'var(--font-game), sans-serif' }}>{STATUS[lvl]}</div>
          </div>
        );
      })}
    </div>
  );
}

/** `minHeight` fixes the height of the three boxes: a text that changes from one line to two would otherwise move whatever sits below. */
export default function ImpactMeter({ profile, minHeight = 76 }: { profile: Axes; minHeight?: number }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {AXES.map(({ key, label, explanation }) => {
        const lvl = level(profile[key]);
        const a = ARROWS[lvl];
        return (
          <div key={key} role="img" title={`${label}: ${explanation}`} aria-label={`${label}: ${STATUS[lvl]}. ${explanation}`} className="flex min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1.5 text-center"
            style={{ background: '#0A0A14', border: '1px solid #1C1C30', minHeight }}>
            <span className="text-label font-black tracking-[0.08em]" style={{ color: '#9A9AAF', fontFamily: 'var(--font-game), sans-serif' }}>
              {label}
            </span>
            <div className="mt-1 flex w-full min-w-0 flex-col items-center justify-center gap-0.5 leading-tight">
              <span className="text-sm font-black" style={{ color: a.color }}>{a.txt}</span>
              <span className="w-full min-w-0 break-words text-label font-bold leading-[1.05]" style={{ color: a.color }}>{STATUS[lvl]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
