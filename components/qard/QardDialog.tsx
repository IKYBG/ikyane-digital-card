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
  modal = true,
}: {
  children: React.ReactNode;
  id?: string;
  label: string;
  className?: string;
  onClose: () => void;
  modal?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const present = useIsPresent();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = ref.current;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (modal) {
      dialog?.showModal();
      dialog?.focus({ preventScroll: true });
    } else dialog?.show();
    const dismiss = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || dialog?.contains(target)) return;
      if (
        target.closest('[aria-controls]')?.getAttribute('aria-controls') === id
      )
        return;
      close.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    if (!modal) {
      document.addEventListener('pointerdown', dismiss);
      document.addEventListener('keydown', escape);
    }
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
      const restoreFocus =
        modal ||
        dialog?.contains(document.activeElement) ||
        document.activeElement === document.body;
      if (dialog?.open) dialog.close();
      if (trigger?.isConnected && restoreFocus)
        trigger.focus({ preventScroll: true });
    };
  }, [modal, id]);
  return createPortal(
    <>
      {!modal && (
        <motion.div
          className="q-dialog-backdrop"
          aria-hidden="true"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.3 }}
        />
      )}
      <motion.dialog
        ref={ref}
        data-closing={!present || undefined}
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0 : 0.3, ease: qardMotion.ease }}
        id={id}
        className={className}
        aria-label={label}
        tabIndex={-1}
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
            transition: { duration: reduced ? 0 : 0.3, ease: qardMotion.ease },
          }}
          transition={qardMotion.spring}
        >
          {children}
        </motion.div>
      </motion.dialog>
    </>,
    document.body,
  );
}
