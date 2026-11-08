// The league list of the crest picker: each league as its country's flag, its name and how many crests it has.
import { Globe } from 'lucide-react';
import { flagUrl } from '../../../lib/flags';

export const NATIONAL_TEAMS_TAB = 'Seleções';

// Built at runtime: the regex literal's u flag needs a newer compile target.
const FLAG_EMOJI = new RegExp('[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}[\u{E0060}-\u{E007F}]+|\\p{Extended_Pictographic}', 'gu');

/** A league's name without the flag emoji (Windows draws those as two letters). */
export function leagueName(league: string): string {
  return league.replace(FLAG_EMOJI, '').trim();
}

/**
 * The country of a league, as our own flag file: from its flag emoji (🇪🇸 → "es"). England and
 * Scotland have their own files; "Seleções" and "Outros" have none (they get a globe).
 */
export function leagueFlagCode(league: string): string | null {
  if (league.startsWith('Escócia')) return 'gb-sct';
  const letters = Array.from(league).filter(char => { const code = char.codePointAt(0) ?? 0; return code >= 0x1F1E6 && code <= 0x1F1FF; });
  if (letters.length !== 2) return null;
  const code = letters.map(char => String.fromCharCode((char.codePointAt(0) ?? 0) - 0x1F1E6 + 97)).join('');
  return code === 'gb' ? 'gb-eng' : code;
}

/** A league in the picker: its country's flag, its name, and how many crests it has. */
export function leagueOption(league: string, crests: readonly { id: string; name: string; url: string }[]) {
  const name = leagueName(league);
  const flag = leagueFlagCode(league);
  return {
    value: league,
    text: `${name}, ${crests.length}`,
    label: (
      <span className="flex min-w-0 flex-1 items-center gap-2.5 pl-1">
        {flag
          ? <img src={flagUrl(flag)} alt="" loading="lazy" className="h-[14px] w-[21px] shrink-0 rounded-[2px] object-cover shadow-[0_1px_2px_rgba(0,0,0,.6)]" />
          : <Globe size={18} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />}
        <span className="truncate">{name}</span>
        <span className="ml-auto pl-3 text-xs tabular-nums text-[var(--ui-text-muted)]">{crests.length}</span>
      </span>
    ),
  };
}
