import { useSyncExternalStore } from 'react';

// Match Tailwind's lg breakpoint, including when the device rotates.
const desktop = window.matchMedia('(min-width: 64rem)');

function subscribe(notify: () => void) {
  desktop.addEventListener('change', notify);
  return () => desktop.removeEventListener('change', notify);
}

export function useCompactLayout() {
  return useSyncExternalStore(subscribe, () => !desktop.matches);
}
