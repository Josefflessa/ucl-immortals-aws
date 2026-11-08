// CAMPEÃO — the biggest moment: light rays, the trophy rising, the crest, the word CAMPEÃO and a shower of gold.
// When it would play: when the final is decided. Full version when it is your team, a quieter one when it is not.
import { Trophy } from 'lucide-react';
import Crest from '../game/Crest';
import { Burst, DISPLAY, Flash, GAME, Ring } from './MotionParts';
import { easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';

export type ChampionVariant = 'meu' | 'outro';
export const championDuration = (v: ChampionVariant) => (v === 'meu' ? 4800 : 3000);

const GOLD = '#E8C84A';
const IMPACT = 1300;
const WORD = 'CAMPEÃO';

export default function ChampionMoment({ t, variant }: { t: number; variant: ChampionVariant }) {
  const mine = variant === 'meu';
  const strength = mine ? 1 : 0.55;
  const light = easeOut(seg(t, 0, 1000)) * strength;
  const rise = easeOutBack(seg(t, 450, 1300));
  const crest = easeOut(seg(t, IMPACT + 150, IMPACT + 650));
  const name = easeOut(seg(t, IMPACT + 1200, IMPACT + 1700));
  const glow = pulse(t, IMPACT - 100, IMPACT + 900);
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 60% at 50% 40%, rgba(60,40,10,.55), transparent 70%)' }}>
      <div
        aria-hidden="true"
        style={{ position: 'absolute', inset: '-20%', opacity: light * 0.9, background: `repeating-conic-gradient(from ${t * 0.012}deg at 50% 42%, rgba(232,200,74,.26) 0deg 7deg, transparent 7deg 22deg)`, WebkitMaskImage: 'radial-gradient(circle at 50% 42%, #000 0%, transparent 64%)', maskImage: 'radial-gradient(circle at 50% 42%, #000 0%, transparent 64%)' }}
      />
      <Flash p={pulse(t, IMPACT, IMPACT + 600) * (mine ? 0.5 : 0.22)} color="rgba(255,236,170,.95)" y="42%" />
      <Ring p={seg(t, IMPACT, IMPACT + 1100)} color={GOLD} size={150} y="42%" width={3} />
      {mine && <Ring p={seg(t, IMPACT + 180, IMPACT + 1300)} color="rgba(255,236,170,.8)" size={110} y="42%" width={2} />}
      <div style={{ position: 'absolute', left: '50%', top: '42%', transform: `translate(-50%, -50%) translateY(${lerp(80, 0, rise)}px) scale(${lerp(0.7, 1, rise)})`, opacity: seg(t, 450, 800), filter: `drop-shadow(0 8px 18px rgba(0,0,0,.6)) drop-shadow(0 0 ${30 * glow + 8}px rgba(232,200,74,.8))` }}>
        <Trophy size={146} strokeWidth={1.4} color="#F6DD8A" fill="rgba(232,200,74,.32)" aria-hidden="true" />
      </div>
      <div style={{ position: 'absolute', left: '50%', top: '62%', marginLeft: -32, width: 64, height: 64, opacity: crest, transform: `translateY(${(1 - crest) * 14}px) scale(${lerp(0.85, 1, crest)})` }}>
        <Crest crestId={mine ? 'real-madrid' : 'bayern-munich'} name={mine ? 'Você FC' : 'Bayern'} size={64} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '80%', display: 'flex', justifyContent: 'center', gap: 2 }} aria-label="Campeão">
        {WORD.split('').map((letter, i) => {
          const k = easeOut(seg(t, IMPACT + 400 + i * 70, IMPACT + 700 + i * 70));
          return (
            <span key={i} aria-hidden="true" style={{ ...DISPLAY, fontSize: 44, lineHeight: 1, letterSpacing: '.06em', background: 'linear-gradient(180deg, #FFF3C4, #E8C84A 55%, #A9822B)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', opacity: k, transform: `translateY(${(1 - k) * 16}px)` }}>{letter}</span>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '92%', textAlign: 'center', opacity: name, ...GAME, fontSize: 15, fontWeight: 800, color: mine ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)' }}>
        {mine ? 'Você FC' : 'Bayern Munich'}
      </div>
      {mine && <Burst p={seg(t, IMPACT, IMPACT + 2600)} count={44} color={[GOLD, '#FFF3C4', '#C9A84C', '#60A5FA', '#fff']} distance={190} y="42%" size={8} gravity={170} />}
    </div>
  );
}
