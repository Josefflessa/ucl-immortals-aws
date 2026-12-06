import { useEffect, useState } from 'react';

const QUERY = 'all';

/** True where the competition hub uses the phone screens' organization. Now everywhere: there is no tablet layout (2026-11-29), so the old tablet branches are dead code. */
export function useHubLayout(): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setMatch(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return match;
}
