'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
/** A new confirmation replaces the previous timer; leaving a screen cancels it. */
export function useFeedback(duration = 2200) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const flash = useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      timer.current = setTimeout(() => setMessage(''), duration);
    },
    [duration],
  );
  return [message, flash] as const;
}
