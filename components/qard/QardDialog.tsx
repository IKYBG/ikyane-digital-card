'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as motion from 'motion/react-m';
import { useReducedMotion, usePresence } from 'motion/react';
import { preparePreviewSurface } from '@/lib/qard/preview-surface';
import { qardMotion } from '@/lib/qard/motion';
import { Loader2, X } from 'lucide-react';
import { PreviewTransition } from './PreviewTransition';

/** A native modal retains focus, Escape and background inertness. */
export function QardDialog({
  children,
  id,
  label,
  className,
  onClose,
  modal = true,
  surfaceMotion = false,
  compositorMotion = false,
  surfaceReady = true,
  prepareBeforeReveal = false,
  sheetMotion = false,
  footer,
  style,
  dismissOnBackdrop = false,
}: {
  children: React.ReactNode;
  id?: string;
  label: string;
  className?: string;
  onClose: () => void;
  modal?: boolean;
  // Plain panels share the veil and motion, without card rasterization.
  surfaceMotion?: boolean | 'panel';
  compositorMotion?: boolean;
  surfaceReady?: boolean;
  prepareBeforeReveal?: boolean;
  sheetMotion?: boolean | 'full';
  footer?: React.ReactNode;
  style?: React.CSSProperties;
  dismissOnBackdrop?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [present, safeToRemove] = usePresence(sheetMotion === true);
  const [shown, setShown] = useState(surfaceMotion === 'panel');
  const [settled, setSettled] = useState(false);
  const waitingForSurface = surfaceMotion && prepareBeforeReveal && !shown;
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
    // showModal has already put the card in the top layer. Measuring the
    // SVG on the next frame resolves its layout. Avoid two more frame queues.
    let frame = 0;
    const preparation = new AbortController();
    if (surfaceMotion === true || sheetMotion === true)
      frame = requestAnimationFrame(() => {
        if (!dialog || dialog.dataset.closing) return;
        if (compositorMotion || sheetMotion === true) {
          // Commit the initial top-layer style before starting its transition.
          // showModal and the first frame can otherwise be coalesced by WebKit.
          void dialog.offsetWidth;
          dialog.dataset.entered = 'true';
        }
        if (surfaceMotion !== true) return;
        void preparePreviewSurface(dialog, preparation.signal, {
          cacheOnly: !prepareBeforeReveal,
        })
          .catch(() => {})
          .then(() => {
            if (!preparation.signal.aborted && !dialog.dataset?.closing)
              setShown(true);
          });
      });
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
      cancelAnimationFrame(frame);
      preparation.abort();
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
      const restoreFocus =
        modal ||
        dialog?.contains(document.activeElement) ||
        document.activeElement === document.body;
      if (dialog?.open) dialog.close();
      if (dialog) delete dialog.dataset.entered;
      if (trigger?.isConnected && restoreFocus)
        trigger.focus({ preventScroll: true });
    };
  }, [
    modal,
    id,
    surfaceMotion,
    prepareBeforeReveal,
    compositorMotion,
    sheetMotion,
  ]);
  useEffect(() => {
    if (
      prepareBeforeReveal ||
      surfaceMotion !== true ||
      !surfaceReady ||
      (!settled && !reduced) ||
      !ref.current
    )
      return;
    const preparation = new AbortController();
    const dialog = ref.current;
    // The entrance is complete. Expensive lighting cannot delay its first frame.
    const prepare = () => {
      void preparePreviewSurface(dialog, preparation.signal).catch(() => {});
    };
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(prepare, { timeout: 1000 })
        : window.setTimeout(prepare, 0);
    return () => {
      if (typeof window.cancelIdleCallback === 'function')
        window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      preparation.abort();
    };
  }, [surfaceMotion, surfaceReady, settled, reduced, prepareBeforeReveal]);
  useEffect(() => {
    if (sheetMotion !== true || present) return;
    // Keep focus trapped until the panel and veil have both left. A
    // backgrounded tab or an interrupted transition may skip transitionend.
    const timer = setTimeout(() => safeToRemove?.(), reduced ? 0 : 320);
    return () => clearTimeout(timer);
  }, [sheetMotion, present, reduced, safeToRemove]);
  return createPortal(
    <>
      {!modal && (
        <motion.div
          className="q-dialog-backdrop"
          aria-hidden="true"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.14 }}
        />
      )}
      <motion.dialog
        ref={ref}
        data-closing={!present || undefined}
        data-surface-motion={surfaceMotion || undefined}
        data-preparing={waitingForSurface || undefined}
        aria-busy={waitingForSurface || undefined}
        data-transitioning={
          (surfaceMotion && !reduced && (!settled || !present)) || undefined
        }
        // The sheet's footer is a stationary navigation surface. Fading the
        // native host would fade it too, leaving a gap before the page dock returns.
        initial={
          surfaceMotion || sheetMotion ? false : { opacity: reduced ? 1 : 0 }
        }
        animate={{ opacity: 1 }}
        exit={surfaceMotion || sheetMotion ? undefined : { opacity: 0 }}
        transition={{ duration: reduced ? 0 : sheetMotion ? 0.24 : 0.14 }}
        id={id}
        className={className}
        style={style}
        onClick={(event) => {
          if (
            dismissOnBackdrop &&
            (event.target === event.currentTarget ||
              (event.target as HTMLElement).hasAttribute('data-dialog-veil'))
          )
            onClose();
        }}
        aria-label={label}
        tabIndex={-1}
        inert={!present}
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
      >
        {surfaceMotion ? (
          <>
            {compositorMotion ? (
              <PreviewTransition
                revealed={shown && surfaceReady}
                onSettled={() => setSettled(true)}
              >
                {children}
              </PreviewTransition>
            ) : (
              <>
                <motion.div
                  className="q-preview-veil"
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                />
                <motion.div
                  className="q-dialog-content"
                  inert={waitingForSurface}
                  initial={
                    waitingForSurface
                      ? {
                          opacity: 0,
                          transform: reduced
                            ? 'none'
                            : 'translate3d(0, 12px, 0)',
                        }
                      : surfaceMotion && !reduced
                        ? {
                            opacity: 0.01,
                            transform: 'translate3d(0, 12px, 0)',
                          }
                        : { opacity: reduced ? 1 : 0 }
                  }
                  animate={
                    waitingForSurface
                      ? {
                          opacity: 0,
                          transform: reduced
                            ? 'none'
                            : 'translate3d(0, 12px, 0)',
                        }
                      : surfaceMotion && !reduced && !shown
                        ? {
                            opacity: 0.01,
                            transform: 'translate3d(0, 12px, 0)',
                          }
                        : surfaceMotion && !reduced
                          ? {
                              opacity: 1,
                              transform: 'translate3d(0, 0, 0)',
                            }
                          : { opacity: 1 }
                  }
                  exit={
                    surfaceMotion && !reduced
                      ? {
                          opacity: 0,
                          transform: 'translate3d(0, 8px, 0)',
                          transition: { duration: 0.2, ease: qardMotion.ease },
                        }
                      : { opacity: 0 }
                  }
                  transition={{
                    duration: reduced ? 0 : surfaceMotion ? 0.28 : 0.14,
                    ease: qardMotion.ease,
                  }}
                  onAnimationComplete={(definition) => {
                    if (
                      shown &&
                      present &&
                      typeof definition === 'object' &&
                      'opacity' in definition &&
                      definition.opacity === 1
                    )
                      setSettled(true);
                  }}
                >
                  {children}
                </motion.div>
              </>
            )}
            {waitingForSurface && (
              <div className="q-preview-preparing">
                <output>
                  <Loader2 className="spin" size={18} />
                  Préparation de votre carte…
                </output>
                <button
                  type="button"
                  aria-label="Fermer la préparation de l’aperçu"
                  onClick={onClose}
                >
                  <X size={20} />
                </button>
              </div>
            )}
          </>
        ) : sheetMotion === 'full' ? (
          <>
            <motion.div
              className="q-sheet-veil"
              data-dialog-veil
              aria-hidden="true"
              initial={{ opacity: reduced ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : present ? 0.46 : 0.34 }}
            />
            {/* Native [open] starts the slide after showModal has laid out
                the panel. This avoids measuring a percentage on a hidden dialog. */}
            <div className="q-dialog-content">{children}</div>
          </>
        ) : sheetMotion ? (
          <>
            <div
              className="link-sheet-veil"
              data-dialog-veil
              aria-hidden="true"
            />
            <div
              className="q-dialog-content"
              onTransitionEnd={(event) => {
                if (
                  !present &&
                  event.target === event.currentTarget &&
                  event.propertyName === 'transform'
                )
                  safeToRemove?.();
              }}
            >
              {children}
            </div>
            {footer}
          </>
        ) : (
          <div className="q-dialog-content">{children}</div>
        )}
      </motion.dialog>
    </>,
    document.body,
  );
}
