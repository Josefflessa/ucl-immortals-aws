import type { Coach } from '@shared/game/gameData';
import { COACH_SIGNATURE_BY_ID } from '@shared/game/coachMastery';

export interface CoachPrimeDefinition {
  name: string;
  baseNormal: string;
  basePrime: string;
  normal: string;
  prime: string;
  /** Assinatura própria do técnico, ligada pelo Técnico Prime junto com os valores maiores. */
  signatureName?: string;
  signature?: string;
}

/** Presentation is derived from the same rules the match engine applies. */
export function coachPrimeDefinition(coach: Coach): CoachPrimeDefinition {
  const signature = COACH_SIGNATURE_BY_ID.get(coach.id);
  return {
    name: coach.specialAbilityName,
    baseNormal: coach.baseEffects.map(effect => effect.description).join(' '),
    basePrime: coach.baseEffects.map(effect => effect.primeDescription ?? effect.description).join(' '),
    normal: coach.specialEffects.map(effect => effect.description).filter(Boolean).join(' '),
    prime: coach.specialEffects.map(effect => effect.primeDescription ?? effect.description).filter(Boolean).join(' '),
    signatureName: signature?.name,
    signature: signature?.effect,
  };
}

export function coachBaseDescription(coach: Coach, isPrime = false): string[] {
  return coach.baseEffects.map(effect => isPrime ? effect.primeDescription ?? effect.description : effect.description);
}
