'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
/** A new confirmation replaces the previous timer; leaving a screen cancels it. */
export function useFeedback<T = string>(duration = 2200) {
  const [message, setMessage] = useState<T | ''>('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const flash = useCallback(
    (next: T | '', hold = duration) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      timer.current = next ? setTimeout(() => setMessage(''), hold) : null;
    },
    [duration],
  );
  return [message, flash] as const;
}
