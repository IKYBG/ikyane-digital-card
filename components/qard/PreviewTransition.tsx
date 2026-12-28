'use client';

import { useEffect } from 'react';
import { usePresence, useReducedMotion } from 'motion/react';

/** CSS owns the two composited layers; React only changes their lifecycle. */
export function PreviewTransition({
  children,
  revealed,
  onSettled,
}: {
  children: React.ReactNode;
  revealed: boolean;
  onSettled: () => void;
}) {
  const [present, safeToRemove] = usePresence();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (present) return;
    // Keep the native dialog (and focus lock) until both layers have faded.
    // Also cover interrupted animations / a backgrounded WebKit document.
    const timer = setTimeout(() => safeToRemove?.(), reduced ? 0 : 300);
    return () => clearTimeout(timer);
  }, [present, reduced, safeToRemove]);
  useEffect(() => {
    if (revealed && reduced && present) onSettled();
  }, [revealed, reduced, present, onSettled]);
  return (
    <>
      <div
        className="q-preview-veil q-preview-compositor-veil"
        data-revealed={revealed || undefined}
        aria-hidden="true"
      />
      <div
        className="q-dialog-content q-preview-compositor-content"
        data-revealed={revealed || undefined}
        inert={!revealed || !present}
        onTransitionEnd={(event) => {
          if (
            event.target !== event.currentTarget ||
            event.propertyName !== 'opacity'
          )
            return;
          if (present && revealed) onSettled();
        }}
      >
        {children}
      </div>
    </>
  );
}
