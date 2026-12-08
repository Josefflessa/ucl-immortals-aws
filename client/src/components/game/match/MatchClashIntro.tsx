// A abertura da partida: o Confronto sobre o jogo, em tela cheia, antes do minuto 1. É a MESMA tela da partida: no fim o fundo se desfaz,
// os escudos sobem e pousam exatamente nos escudos do placar real, e a partida começa nesse momento (`onStart`), sem corte.
// Um toque (ou Enter, Espaço e Esc) vai direto ao fim. Com "reduzir movimento" a abertura nem aparece (a linha do tempo já nasce no fim).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import MatchClash, { CLASH_CUES, CLASH_DURATION, CLASH_EXIT_AT, type ClashData, type ClashTarget } from '../../motion/MatchClash';
import type { ClashSkin } from '../../motion/clashSkins';
import { useTimeline } from '../../motion/useTimeline';

/** O centro e a largura de um escudo do placar real, marcado com `data-clash-crest="<id do time>"`. */
function measureCrest(teamId: string): ClashTarget | null {
  const el = document.querySelector(`[data-clash-crest="${CSS.escape(teamId)}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, size: rect.width } : null;
}

export default function MatchClashIntro({ data, skin, opponentSkin, mineTeamId, theirsTeamId, onStart, onDone }: {
  data: ClashData;
  skin: ClashSkin;
  opponentSkin: ClashSkin;
  /** Os times dos dois lados da abertura, para achar os escudos deles no placar real. */
  mineTeamId: string;
  theirsTeamId: string;
  /** A partida pode começar: os escudos acabaram de subir. */
  onStart: () => void;
  /** A abertura acabou e sai da tela. */
  onDone: () => void;
}) {
  const { t, skip } = useTimeline({ duration: CLASH_DURATION, cues: CLASH_CUES, frozen: null, runKey: 0 });
  const [targets, setTargets] = useState<{ mine: ClashTarget; theirs: ClashTarget } | null>(null);
  // O placar real já está desenhado por baixo: mede onde os escudos dele estão logo antes de os escudos da abertura subirem.
  const measureNow = t >= CLASH_EXIT_AT - 300 && targets === null;
  useEffect(() => {
    if (!measureNow) return;
    const mine = measureCrest(mineTeamId);
    const theirs = measureCrest(theirsTeamId);
    if (mine && theirs) setTargets({ mine, theirs });
  }, [measureNow, mineTeamId, theirsTeamId]);
  useEffect(() => { if (t >= CLASH_EXIT_AT + 250) onStart(); }, [t, onStart]);
  const finished = t >= CLASH_DURATION;
  useEffect(() => { if (finished) onDone(); }, [finished, onDone]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') { event.preventDefault(); skip(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);
  // No body, fora de qualquer janela: dentro do X1 (janela de tela cheia com overflow oculto, trava de foco e de rolagem) o celular recompunha a cena e piscava.
  // O Radix desliga os toques fora da janela aberta, então a abertura os religa para o toque que pula.
  return createPortal(
    <div
      role="presentation"
      onClick={skip}
      className="fixed inset-0 cursor-pointer select-none overflow-hidden [-webkit-tap-highlight-color:transparent]"
      style={{ zIndex: 'var(--ui-z-takeover)', pointerEvents: 'auto' }}
    >
      <p className="sr-only">{`${data.home.name} contra ${data.away.name}. ${data.stage}. Toque para pular.`}</p>
      <MatchClash t={t} data={data} skin={skin} opponentSkin={opponentSkin} reveal targets={targets} />
    </div>,
    document.body,
  );
}
