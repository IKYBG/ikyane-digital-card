'use client';
import { useSyncExternalStore } from 'react';
const query = '(max-width: 1000px)';
const subscribe = (callback: () => void) => {
  const media = matchMedia(query);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
export const useCompactViewport = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => true,
  );
