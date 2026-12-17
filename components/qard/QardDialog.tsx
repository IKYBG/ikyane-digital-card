'use client';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion, useIsPresent } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';

/** A native modal retains focus, Escape and background inertness. */
export function QardDialog({
  children,
  id,
  label,
  className,
  onClose,
}: {
  children: React.ReactNode;
  id?: string;
  label: string;
  className?: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const present = useIsPresent();
  useEffect(() => {
    const dialog = ref.current;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog?.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      id={id}
      className={className}
      aria-label={label}
      inert={!present}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <motion.div
        className="q-dialog-content"
        initial={reduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{
          opacity: 0,
          scale: reduced ? 1 : 0.97,
          y: reduced ? 0 : 8,
          transition: { duration: qardMotion.fast },
        }}
        transition={qardMotion.spring}
      >
        {children}
      </motion.div>
    </dialog>,
    document.body,
  );
}
