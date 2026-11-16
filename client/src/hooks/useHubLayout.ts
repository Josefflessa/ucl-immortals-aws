import { useEffect, useState } from 'react';

const QUERY = '(max-width: 767px), (min-width: 1280px)';

/** True where the competition hub uses the phone screens' organization: on a phone, and again on a desktop (1280px and up). The tablet range keeps its own layout. */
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
