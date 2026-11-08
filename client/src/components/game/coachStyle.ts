// How each coach looks on the selection screens: a colour and, for a coach without a photo, a line icon.
import { Brain, Flame, Heart, Scale, Shield, Sparkles, Star, Zap, type LucideIcon } from 'lucide-react';

/** Shown when a coach has no photo: his style, as a line icon. */
const COACH_ICONS: Record<string, LucideIcon> = {
  guardiola: Brain,
  klopp: Flame,
  mourinho: Shield,
  ancelotti: Scale,
  zidane: Star,
  ferguson: Heart,
  luis_enrique: Zap,
  tele_santana: Sparkles,
  arsene_wenger: Brain,
  diego_simeone: Shield,
};

const COACH_COLORS: Record<string, string> = {
  guardiola: '#3B82F6',
  klopp: '#EF4444',
  mourinho: '#8B5CF6',
  ancelotti: '#10B981',
  zidane: '#C9A84C',
  ferguson: '#F97316',
  luis_enrique: '#38BDF8',
  tele_santana: '#F0C674',
  arsene_wenger: '#E879F9',
  diego_simeone: '#E45A61',
};

const FALLBACK_COLOR = '#C9A84C';

// The name under a portrait in a strip: the surname fits on one line, and the full name is on the card.
const SHORT_NAMES: Record<string, string> = { luis_enrique: 'Luis Enrique' };

export function coachShortName(coachId: string, name: string): string {
  return SHORT_NAMES[coachId] ?? name.trim().split(/\s+/).slice(-1)[0] ?? name;
}

export function coachColor(coachId: string): string {
  return COACH_COLORS[coachId] ?? FALLBACK_COLOR;
}

export function coachIcon(coachId: string): LucideIcon | undefined {
  return COACH_ICONS[coachId];
}
