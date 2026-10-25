// Técnico Prime — the competition's coach evolution. Reads as a short before → after list: the
// base bonus and the special ability get bigger numbers, and the coach's Assinatura switches on.
import type { Coach, CoachAttribute, CoachEffectRule } from '@shared/game/gameData';
import { stadiumFor } from '@shared/game/stadium';
import { PRIME_COST, PRIME_WINS_REQUIRED } from '@shared/game/shop';
import { COACH_SIGNATURE_BY_ID } from '@shared/game/coachMastery';
import { Button, GameModal } from '../../design-system';
import TraitIcon from './TraitIcon';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' };

const ATTR_PT: Record<Exclude<CoachAttribute, 'all'>, string> = {
  pace: 'Ritmo', shooting: 'Finalização', passing: 'Passe', dribbling: 'Drible',
  defending: 'Defesa', physical: 'Físico', vision: 'Visão', composure: 'Compostura',
};

/** The single number a rule gives and the attributes it covers ("+7" and "Passe e Visão"). */
function ruleValue(bonuses: CoachEffectRule['bonuses']): { value: number; attrs: string } {
  if (bonuses.all) return { value: bonuses.all, attrs: 'todos os atributos' };
  const entries = Object.entries(bonuses).filter(([key]) => key !== 'all') as Array<[Exclude<CoachAttribute, 'all'>, number]>;
  const names = entries.map(([key]) => ATTR_PT[key]);
  return { value: entries[0]?.[1] ?? 0, attrs: names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0] ?? '' };
}

/** One row per distinct upgrade (Luis Enrique repeats the same value for two groups). */
function upgrades(rules: CoachEffectRule[]) {
  const seen = new Set<string>();
  return rules.flatMap(rule => {
    if (!rule.primeBonuses) return [];
    const now = ruleValue(rule.bonuses);
    const prime = ruleValue(rule.primeBonuses);
    const key = `${now.value}:${prime.value}:${now.attrs}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ now: now.value, prime: prime.value, attrs: now.attrs, text: rule.primeDescription || rule.description }];
  });
}

function Jump({ from, to }: { from: number; to: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-[var(--ui-surface-1)] px-2 py-1 text-lead leading-ui-none" style={DISPLAY}>
      <span className="text-[var(--ui-text-muted)]">+{from}</span>
      <span className="text-[var(--ui-text-faint)]" aria-hidden="true">→</span>
      <span className="text-brand-strong">+{to}</span>
    </span>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <div className="text-lead font-bold text-[var(--ui-text)]">{title}</div>
        <div className="mt-1.5 space-y-2">{children}</div>
      </div>
    </li>
  );
}

function Requirement({ label, current, target }: { label: string; current: number; target: number }) {
  const done = current >= target;
  return (
    <div className="flex-1 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3 py-2.5" style={GAME}>
      <div className="flex items-center justify-between gap-2 text-body-sm">
        <span className="font-bold text-[var(--ui-text-soft)]">{label}</span>
        <span className={`font-black ${done ? 'text-[var(--ui-success)]' : 'text-[var(--ui-text)]'}`}>{Math.min(current, target)}/{target}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--ui-surface-3)]">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.round((current / target) * 100))}%`, background: done ? 'var(--ui-success)' : 'var(--ui-brand)' }} />
      </div>
    </div>
  );
}

interface Props {
  coach: Coach;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wins: number;
  points: number;
  onEvolve: () => void;
}

export default function CoachPrimeModal({ coach, open, onOpenChange, wins, points, onEvolve }: Props) {
  const primePhoto = stadiumFor(coach.id, true).coachPhotoUrl;
  const signature = COACH_SIGNATURE_BY_ID.get(coach.id);
  const base = upgrades(coach.baseEffects);
  const ability = upgrades(coach.specialEffects);
  const canEvolve = wins >= PRIME_WINS_REQUIRED && points >= PRIME_COST;
  const surname = coach.name.split(' ').slice(-1)[0];

  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      size="default"
      closeLabel="Fechar evolução Prime"
      bodyClassName="ui-stack [&>*]:shrink-0"
      title={(
        <div className="min-w-0">
          <div className="text-title-lg leading-none text-[var(--ui-text)]" style={DISPLAY}>{surname} Prime</div>
          <div className="mt-1 text-body-sm text-[var(--ui-text-muted)]" style={GAME}>Evolução do treinador até o fim da competição</div>
        </div>
      )}
      footer={(
        <>
          <Button type="button" intent="ghost" className="flex-1" onClick={() => onOpenChange(false)}>Agora não</Button>
          <Button type="button" intent="primary" className="flex-[1.4]" disabled={!canEvolve} onClick={() => { onEvolve(); onOpenChange(false); }}>
            Evoluir por {PRIME_COST} créditos
          </Button>
        </>
      )}
    >
      {/* Portrait: the Prime look the coach takes */}
      <div className="flex items-center justify-center gap-4 py-1">
        <img src={coach.photoUrl} alt={coach.name} referrerPolicy="no-referrer" className="size-20 rounded-lg object-cover sm:size-24"
          style={{ objectPosition: 'center top', filter: 'grayscale(0.5) brightness(0.75)', border: '1px solid var(--ui-line)' }} />
        <span className="text-title-lg text-brand-strong" style={DISPLAY} aria-hidden="true">→</span>
        <span className="relative size-24 sm:size-28">
          <img src={primePhoto ?? coach.photoUrl} alt={`${coach.name} Prime`} className="h-full w-full rounded-lg object-cover" style={{ objectPosition: 'center top' }} />
          <img src="/coaches/prime/moldura.webp" alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
        </span>
      </div>

      {/* What improves */}
      <ul className="divide-y divide-[var(--ui-line-subtle)] rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-4 py-4" style={GAME}>
        {base.length > 0 && (
          <Row title="Bônus base">
            {base.map(item => (
              <div key={item.text} className="flex flex-wrap items-center gap-2">
                <Jump from={item.now} to={item.prime} />
                <span className="text-body text-[var(--ui-text-soft)]">em {item.attrs}, para todo o elenco</span>
              </div>
            ))}
          </Row>
        )}
        {ability.length > 0 && (
          <Row title={`Habilidade: ${coach.specialAbilityName}`}>
            {ability.map(item => (
              <div key={item.text} className="flex items-start gap-2">
                <Jump from={item.now} to={item.prime} />
                <span className="text-body leading-snug text-[var(--ui-text-soft)]">{item.text}</span>
              </div>
            ))}
          </Row>
        )}
        {signature && (
          <Row title={`Assinatura nova: ${signature.name}`}>
            <p className="text-body leading-snug text-[var(--ui-text-soft)]">{signature.effect}</p>
            <span className="flex gap-1" aria-hidden="true">
              {signature.tags.map(key => <TraitIcon key={key} trait={key} size={24} />)}
            </span>
          </Row>
        )}
      </ul>

      {/* Requirements */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Requirement label="Vitórias na campanha" current={wins} target={PRIME_WINS_REQUIRED} />
        <Requirement label="Créditos" current={points} target={PRIME_COST} />
      </div>
    </GameModal>
  );
}
