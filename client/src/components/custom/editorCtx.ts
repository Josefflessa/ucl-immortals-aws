// O que o editor entrega a cada mesa: as regras, como mudá-las e o que não vale com as regras atuais.
import type { CompetitionFormat } from '@shared/game/competition';
import type { InactiveTopic, PoolViability, RegularRarity, RuleSet } from '@shared/game/ruleset';
import type { DrawItem } from '../motion/ListDraw';
import type { PanelIssue } from './RuleControls';
import type { SectionId } from './sectionMeta';

export interface EditorCtx {
  rules: RuleSet;
  set: (patch: Partial<RuleSet>) => void;
  /** Regras oficiais, para os atalhos de "padrão". */
  std: RuleSet;
  f: CompetitionFormat;
  setFormat: (next: CompetitionFormat) => void;
  setRewards: (patch: Partial<CompetitionFormat['rewards']>) => void;
  changed: Record<SectionId, boolean>;
  reset: Record<SectionId, () => void>;
  issuesBySection: Map<SectionId, PanelIssue[]>;
  /** O que não vale com as regras atuais, com o motivo (vazio na competição normal). */
  off: Partial<Record<InactiveTopic, string>>;
  /** Liga ou desliga um id de formação, tática ou técnico, respeitando o mínimo. */
  toggleId: (key: 'formations' | 'coaches' | 'tactics', id: string, min: number) => void;
  startDraw: (noun: string, items: DrawItem[], ids: string[], apply: (ids: string[]) => void) => void;
  drawFilter: (key: 'nations' | 'clubs', all: readonly string[], items: DrawItem[], count: number) => void;
  traitDrawItems: () => DrawItem[];
  nationDrawItems: () => DrawItem[];
  crestItems: () => DrawItem[];
  clubDrawItems: () => DrawItem[];
  toggleRarity: (rarity: RegularRarity) => void;
  squad: number;
  teamOptions: number[];
  hasKnockout: boolean;
  /** Recrutamento: modo atual, última rodada com oferta e como a janela é medida. */
  mode: CompetitionFormat['rewards']['reinforcement'];
  rewardWindow: number;
  showWindow: boolean;
  windowByStage: boolean;
  playoffTies: number;
  playoffMax: number;
  hasPlayoff: boolean;
  STAGE_NAMES: { value: number; label: string }[];
  viability: PoolViability;
}
