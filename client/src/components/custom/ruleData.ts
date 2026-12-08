import { NUMERIC_RULES } from '@shared/game/ruleset';

export const bounds = (key: keyof typeof NUMERIC_RULES) => ({ min: NUMERIC_RULES[key].min, max: NUMERIC_RULES[key].max, step: NUMERIC_RULES[key].step });
