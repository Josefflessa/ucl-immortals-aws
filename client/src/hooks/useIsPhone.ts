import { useEffect, useState } from 'react';

const QUERY = '(max-width: 767px)';

/** True on a phone-sized screen, where the competition steps use the one-screen phone layouts instead of the desktop columns. */
export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return phone;
}
