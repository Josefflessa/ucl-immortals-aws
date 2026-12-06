// Atalho da tela "Nome e escudo": uma faixa compacta com o time da última competição (escudo, nome, técnico e formação).
// Jogar leva direto ao draft e o lápis só preenche nome e escudo para ajustar. Quando o técnico ou a formação não valem
// mais, a faixa nem aparece. Regras em shared/game/lastTeam.ts.
import { Pencil } from 'lucide-react';
import { COACHES, FORMATIONS } from '@shared/game/gameData';
import type { LastTeam } from '@shared/game/lastTeam';
import Crest from '../Crest';
import { Button, IconButton, Panel } from '../../../design-system';
import { getFormation } from '@shared/game/formationVariants';

interface LastTeamCardProps {
  team: LastTeam;
  /** O time salvo veio de uma competição personalizada. */
  custom?: boolean;
  /** Já foi para o draft: segura um segundo toque enquanto a sala ou o Álbum respondem. */
  busy?: boolean;
  onPlay: () => void;
  onEdit: () => void;
}

export default function LastTeamCard({ team, custom = false, busy = false, onPlay, onEdit }: LastTeamCardProps) {
  const coach = COACHES.find(item => item.id === team.coachId);
  const formation = getFormation(team.formationId);
  return (
    <Panel tone="accent" density="compact" role="region" aria-label="Último time" className="px-3 py-2.5">
      <div className="ui-kicker mb-1.5">{custom ? 'Seu último time no modo personalizado' : 'Seu último time'}</div>
      <div className="flex items-center gap-2.5">
        <Crest crestId={team.crestId} name={team.teamName} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-title uppercase leading-none tracking-caps text-[var(--ui-text)]">{team.teamName}</div>
          <div className="mt-1 truncate text-label text-[var(--ui-text-muted)]">{coach?.name ?? 'Técnico'} · {formation?.name ?? team.formationId}</div>
        </div>
        <IconButton label="Mudar algo neste time" onClick={onEdit} disabled={busy}><Pencil size={18} aria-hidden="true" /></IconButton>
        <Button intent="secondary" onClick={onPlay} disabled={busy}>{busy ? 'INICIANDO…' : 'JOGAR'}</Button>
      </div>
    </Panel>
  );
}
