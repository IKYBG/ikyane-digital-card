'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { ConfirmationMark } from '@/components/qard/ConfirmationMark';
import s from './RowFeedback.module.css';

export function RowIcon({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={s.icon}
      aria-hidden="true"
      data-confirmed={active || undefined}
    >
      {children}
      <b className={s.badge}>{active && <ConfirmationMark size={17} />}</b>
    </span>
  );
}

// Keep the original text in flow, even while the confirmation is visible.
export function RowText({
  message,
  children,
  mark = false,
  reveal = false,
  center = false,
}: {
  message?: string;
  children: ReactNode;
  mark?: boolean;
  reveal?: boolean;
  center?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!message || !reveal) return;
    const timer = setTimeout(() => {
      const row = ref.current?.closest('li,button,a') ?? ref.current;
      if (!row || row.closest('[data-moving]')) return;
      const rect = row.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
      row?.scrollIntoView?.({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [message, reveal]);
  return (
    <span
      className={s.text}
      ref={ref}
      data-confirmed={!!message || undefined}
      data-centered={center || undefined}
    >
      <span className={s.original} aria-hidden={message ? true : undefined}>
        {children}
      </span>
      <b className={s.result} aria-live="polite" aria-atomic="true">
        {message && mark && <ConfirmationMark size={15} />}
        {message}
      </b>
    </span>
  );
}
