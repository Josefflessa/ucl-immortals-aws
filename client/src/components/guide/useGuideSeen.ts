// "Já viu" do guia: guarda a revisão de cada capítulo que a pessoa abriu. Só per-viewer (localStorage).
import { useCallback, useState } from 'react';
import { buildGuideChapters, updatedGuideChapterIds } from '@shared/game/howToPlay';

const KEY = 'ucl-immortals.guide-seen';

function read(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed as Record<string, number> : {};
  } catch { return {}; }
}

function write(seen: Record<string, number>) {
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* sem armazenamento, a etiqueta só volta */ }
}

/** Ids dos capítulos revisados desde a última visita. Fica fixo durante a visita, e `markAllSeen` grava a nova. */
export function useGuideSeen() {
  const [updated] = useState(() => updatedGuideChapterIds(read()));
  const markAllSeen = useCallback(() => {
    write(Object.fromEntries(buildGuideChapters().map(chapter => [chapter.id, chapter.revision])));
  }, []);
  return { updated, markAllSeen };
}

/** Para a entrada "Como jogar" mostrar um ponto quando algum capítulo mudou. */
export function hasGuideUpdates(): boolean {
  return updatedGuideChapterIds(read()).length > 0;
}
