// UCL Immortals — <Crest> : small, memoized, lazy-loaded club badge.
// Renders the Wikimedia crest for a given crestId; if the id is unknown OR the image fails
// to load, it falls back to a flat shield with the team's initials so nothing ever shows a broken image.
import { memo, useId, useState, type ReactElement } from 'react';
import { getCrest } from '@shared/game/crests';

interface CrestProps {
  crestId?: string | null;
  /** Fallback label when there is no crest (e.g. the team name) — first letters are shown. */
  name?: string;
  size?: number;
  className?: string;
}

// Stable hash of the label: picks the hue and the pattern, so a team always gets the same shield.
function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function initialsOf(s: string): string {
  const words = s.replace(/[^\wÀ-ÿ ]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '⚽';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

const SHIELD = 'M10 9 Q50 3 90 9 V52 C90 78 71 93 50 102 C29 93 10 78 10 52 Z';
const CREAM = '#f4efe2';
// Patterns drawn over the base color and clipped to the shield (flat colors, no gradient: identity rule 2.7).
const PATTERNS: Array<(c: string) => ReactElement> = [
  c => <rect x="0" y="48" width="100" height="24" fill={c} />, // band
  c => <rect x="50" y="0" width="50" height="110" fill={c} />, // split
  c => <path d="M0 22 L50 58 L100 22 V42 L50 78 L0 42 Z" fill={c} />, // chevron
  c => <path d="M0 108 L108 0 V28 L28 108 Z" fill={c} />, // diagonal sash
  c => <g fill={c}><rect x="0" y="24" width="100" height="12" /><rect x="0" y="50" width="100" height="12" /><rect x="0" y="76" width="100" height="12" /></g>, // hoops
  c => <rect x="38" y="0" width="24" height="110" fill={c} />, // pale
  c => <g fill={c}><rect x="0" y="0" width="50" height="54" /><rect x="50" y="54" width="50" height="60" /></g>, // quarters
];

function FallbackShield({ label, size, className }: { label: string; size: number; className?: string }) {
  const clipId = useId();
  const h = hashOf(label || 'x');
  const hue = h % 360;
  const base = `hsl(${hue}, 55%, 30%)`;
  const dark = `hsl(${hue}, 55%, 12%)`;
  // One club in three gets a cream pattern, the others a lighter tone of a neighbouring hue.
  const accent = (h >>> 12) % 3 === 0 ? CREAM : `hsl(${(hue + 32) % 360}, 58%, 52%)`;
  const pattern = PATTERNS[(h >>> 3) % PATTERNS.length];
  const text = label ? initialsOf(label) : '';
  return (
    <svg viewBox="-4 -2 108 112" width={size} height={size} role="img" aria-label={label || 'Escudo'} className={className} style={{ flexShrink: 0 }}>
      <title>{label}</title>
      <clipPath id={clipId}><path d={SHIELD} /></clipPath>
      <path d={SHIELD} fill={base} stroke={dark} strokeWidth="9" strokeLinejoin="round" />
      <g clipPath={`url(#${clipId})`}>{pattern(accent)}</g>
      <path d={SHIELD} fill="none" stroke={CREAM} strokeWidth="4.5" strokeLinejoin="round" />
      {size >= 40 ? <path d={SHIELD} fill="none" stroke={CREAM} strokeOpacity="0.35" strokeWidth="1.2" transform="translate(50 56) scale(0.84) translate(-50 -56)" /> : null}
      {size >= 18 && text ? (
        <text
          x="50" y="58" textAnchor="middle" dominantBaseline="middle"
          fill="#fff" stroke={dark} strokeWidth="7" paintOrder="stroke" strokeLinejoin="round"
          style={{ fontFamily: 'var(--font-display), sans-serif', fontSize: text.length > 1 ? 40 : 48, letterSpacing: 1 }}
        >{text}</text>
      ) : null}
    </svg>
  );
}

function CrestImpl({ crestId, name, size = 24, className }: CrestProps) {
  const [failed, setFailed] = useState(false);
  const crest = getCrest(crestId);

  if (crest && !failed) {
    return (
      <img
        src={crest.url}
        alt={crest.name}
        width={size}
        height={size}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className={className}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          flexShrink: 0,
          // The Celtic SVG has an opaque white square outside its circular badge.
          // Clip only that legacy asset so the white canvas cannot leak into the UI.
          borderRadius: crest.clipToCircle ? '50%' : undefined,
        }}
      />
    );
  }

  return <FallbackShield label={crest?.name ?? name ?? ''} size={size} className={className} />;
}

const Crest = memo(CrestImpl);
export default Crest;
