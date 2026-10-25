import { useState } from 'react';
import { Coach, Formation } from '@shared/game/gameData';
import { stadiumDisplayFor, stadiumFor } from '@shared/game/stadium';
import { coachPrimeDefinition } from '../../lib/coachPrime';
import CoachCard from './CoachCard';
import { Button } from '../../design-system';
import CoachPrimeModal from './CoachPrimeModal';
import { CoachPhilosophyReview } from './CoachMasteryButton';
import type { CoachMasteryBook } from '@shared/game/coachMastery';


interface Props {
  coach: Coach;
  formation?: Formation;
  coachPrime: boolean;
  stadiumProjectLevel?: number;
  wins?: number;
  points?: number;
  onEvolve?: () => void; // presente só no MEU TIME (editável); ausente = só exibição
  reportSummary?: boolean; // resumo enxuto usado exclusivamente no resultado final
  showStadium?: boolean; // permite ocultar o estádio em resumos específicos
  /** 🎓 Resumo final: a Filosofia de Jogo como terminou a competição (só leitura). */
  philosophy?: { coachId: string; coachPrime?: boolean; coachMastery?: CoachMasteryBook; philosophyRaw?: number; philosophyScale?: number };
}

// Exibição do técnico. O estádio é uma seção independente em "Meu Clube".
export default function CoachStadiumPanel({ coach, formation, coachPrime, stadiumProjectLevel = 1, wins = 0, points = 0, onEvolve, reportSummary = false, showStadium = true, philosophy }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [reportStadiumImgOk, setReportStadiumImgOk] = useState(true);
  const primeDefinition = coachPrimeDefinition(coach);
  const primeCoachPhotoUrl = stadiumFor(coach.id, true).coachPhotoUrl;
  // Nível 5 unlocks the Prime stadium image as the club's visual stadium;
  // it does not evolve the coach or grant the Prime thematic coach effects.
  const displayedStadium = stadiumDisplayFor(coach.id, stadiumProjectLevel);
  const hasPrime = !!primeDefinition;
  const showButton = !!onEvolve && !coachPrime && hasPrime;
  const reportCoachPhoto = coachPrime && primeCoachPhotoUrl ? primeCoachPhotoUrl : coach.photoUrl;

  if (reportSummary) {
    return (
      <div className="ui-panel overflow-hidden">
        <div className="ui-panel__header justify-center text-center">
          <span className="ui-panel__title">{showStadium ? 'Treinador e estádio' : 'Treinador'}</span>
        </div>
        <div className={showStadium ? 'grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0' : ''} style={{ borderColor: 'var(--ui-surface-3)' }}>
          <div className="flex min-h-[164px] flex-col items-center justify-center px-5 py-6 text-center">
            {showStadium && (
              <div className="text-[12px] font-black tracking-[0.18em]" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                TREINADOR
              </div>
            )}
            {reportCoachPhoto && (
              <div className="relative mt-3 h-[100px] w-[100px] flex-shrink-0">
                <img
                  src={reportCoachPhoto}
                  alt={coach.name}
                  referrerPolicy="no-referrer"
                  className="h-[100px] w-[100px] rounded-xl object-cover"
                  style={{ border: `2px solid ${coachPrime ? '#E8C84A' : '#C9A84C55'}`, objectPosition: 'center top' }}
                />
                {coachPrime && <img src="/coaches/prime/moldura.webp" alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />}
              </div>
            )}
            <div className="mt-2 text-2xl font-black leading-none" style={{ color: '#FFF', fontFamily: 'var(--font-display), sans-serif' }}>
              {coach.name}
            </div>
            <div className="mt-2 text-sm font-black" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>
              {coach.philosophy}
            </div>
            <p className="mt-2 max-w-md text-xs leading-relaxed" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
              {coach.description}
            </p>
          </div>
          {showStadium && (
            <div className="flex min-h-[164px] flex-col items-center justify-center px-5 py-6 text-center">
              <div className="text-[12px] font-black tracking-[0.18em]" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                ESTÁDIO
              </div>
              {reportStadiumImgOk && (
                <img
                  src={displayedStadium.photoUrl}
                  alt={displayedStadium.name}
                  onError={() => setReportStadiumImgOk(false)}
                  className="mt-3 h-[120px] w-[120px] rounded-xl object-cover"
                  style={{ border: `2px solid ${displayedStadium.prime ? '#E8C84A88' : '#16A34A55'}` }}
                />
              )}
              <div className="mt-3 text-2xl font-black leading-none" style={{ color: '#FFF', fontFamily: 'var(--font-display), sans-serif' }}>
                {displayedStadium.name}
              </div>
            </div>
          )}
        </div>
        {philosophy && <CoachPhilosophyReview coach={coach} team={philosophy} />}
      </div>
    );
  }

  return (
    <div className="ui-panel overflow-hidden">
      <CoachCard coach={coach} formation={formation} isPrime={coachPrime} primePhotoUrl={primeCoachPhotoUrl} bare showHeader={false} />

      {/* Botão de evoluir — exclusivo da seção do técnico */}
      {showButton && (
        <div className="px-4 pb-4">
          <Button intent="primary" className="w-full" onClick={() => setShowModal(true)}>
            Evoluir treinador
          </Button>
        </div>
      )}

      {onEvolve && (
        <CoachPrimeModal coach={coach} open={showModal} onOpenChange={setShowModal} wins={wins} points={points} onEvolve={onEvolve} />
      )}
    </div>
  );
}
