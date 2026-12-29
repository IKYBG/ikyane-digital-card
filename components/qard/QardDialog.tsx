'use client';
import { haptic } from '@/lib/qard/haptics';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as motion from 'motion/react-m';
import { useReducedMotion, usePresence } from 'motion/react';
import { preparePreviewSurface } from '@/lib/qard/preview-surface';
import { qardMotion } from '@/lib/qard/motion';
import { Loader2, X } from 'lucide-react';
import { atScrollStart, bindSwipe, completesSwipe } from '@/lib/qard/swipe';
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
  origin,
  prepareBeforeReveal = false,
  sheetMotion = false,
  pullToClose = false,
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
  origin?: DOMRect | null;
  prepareBeforeReveal?: boolean;
  pullToClose?: boolean;
  sheetMotion?: boolean | 'full';
  footer?: React.ReactNode;
  style?: React.CSSProperties;
  dismissOnBackdrop?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [present, safeToRemove] = usePresence(Boolean(sheetMotion));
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
    if (
      compositorMotion &&
      (origin || (trigger && trigger !== document.body))
    ) {
      const bounds = origin ?? trigger?.getBoundingClientRect?.();
      if (bounds?.width && bounds.height)
        dialog?.style?.setProperty(
          '--q-preview-origin',
          `${bounds.left + bounds.width / 2}px ${bounds.top + bounds.height / 2}px`,
        );
    }
    if (modal) {
      dialog?.showModal();
      dialog?.focus({ preventScroll: true });
    } else dialog?.show();
    // Both QR views use the same PNG and quiet zone. Only the image moves.
    const code =
      origin && surfaceMotion === 'panel' && !reduced
        ? dialog?.querySelector<HTMLImageElement>('.q-dialog-content img')
        : null;
    let zoom: Animation | undefined;
    if (origin && code && typeof code.animate === 'function') {
      const box = code.getBoundingClientRect();
      if (box.width && origin.width) {
        const x = origin.left + origin.width / 2 - box.left - box.width / 2;
        const y = origin.top + origin.height / 2 - box.top - box.height / 2;
        zoom = code.animate(
          [
            {
              transform:
                'translate3d(' +
                x +
                'px,' +
                y +
                'px,0) scale(' +
                origin.width / box.width +
                ')',
            },
            { transform: 'none' },
          ],
          { duration: 350, easing: 'cubic-bezier(.243,.584,.201,1)' },
        );
      }
    }
    // showModal puts the card in the top layer. Capture the starting
    // style once before revealing it, even when the texture is cached.
    let frame = 0;
    const preparation = new AbortController();
    const enter = () => {
      if (!dialog || dialog.dataset.closing) return;
      if (compositorMotion || sheetMotion) {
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
    };
    // showModal + the initial layout read above establish the starting style.
    // The preview can begin preparing in this same frame.
    if (compositorMotion && prepareBeforeReveal) enter();
    else if (surfaceMotion === true || sheetMotion)
      frame = requestAnimationFrame(enter);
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
      zoom?.cancel();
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
    origin,
    reduced,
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
    if (!sheetMotion || present) return;
    // Keep focus trapped until the panel and veil have both left. A
    // backgrounded tab or an interrupted transition may skip transitionend.
    const timer = setTimeout(() => safeToRemove?.(), reduced ? 0 : 290);
    return () => clearTimeout(timer);
  }, [sheetMotion, present, reduced, safeToRemove]);
  // Only passive previews opt in. Never take over cropping, confirmation
  // dialogs, the contact slider, horizontal card flips or a nested sheet.
  useEffect(() => {
    if (!pullToClose || waitingForSurface) return;
    const panel = ref.current?.querySelector<HTMLElement>(
      ':scope > .q-dialog-content',
    );
    if (!panel) return;
    let settling: Animation | undefined;
    const unbind = bindSwipe(panel, 'down', (target) => {
      if (
        !atScrollStart(target, panel) ||
        target.closest('a,button,[data-card-control],[data-card-contacts]')
      )
        return null;
      return () => {
        const height = panel.offsetHeight;
        const start =
          parseFloat(getComputedStyle(panel).translate.split(' ')[1]) || 0;
        settling?.cancel();
        return {
          move(distance) {
            if (!reduced)
              panel.style.translate = '0 ' + (distance + start) + 'px';
          },
          end(distance, speed, cancelled) {
            const dismiss =
              !cancelled && completesSwipe(distance, height, speed);
            if (!reduced && panel.isConnected) {
              settling = panel.animate(
                [
                  { translate: panel.style.translate },
                  { translate: dismiss ? '0 100dvh' : '0 0' },
                ],
                {
                  duration: dismiss ? 220 : 310,
                  easing: dismiss
                    ? 'cubic-bezier(.27,.04,.46,1)'
                    : 'cubic-bezier(.2,.82,.22,1)',
                  fill: 'forwards',
                },
              );
              panel.style.removeProperty('translate');
            }
            if (dismiss) {
              haptic('soft');
              close.current();
            }
          },
        };
      };
    });
    return () => {
      unbind();
      settling?.cancel();
    };
  }, [pullToClose, waitingForSurface, reduced]);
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
            event.currentTarget.contains(event.target as Node) &&
            (event.target === event.currentTarget ||
              (event.target as HTMLElement).hasAttribute('data-dialog-veil'))
          )
            onClose();
        }}
        aria-label={label}
        tabIndex={-1}
        inert={!present}
        onCancel={(event) => {
          // React propagates cancellation through portals, including nested previews.
          event.stopPropagation();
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
                  transition={{
                    duration: reduced ? 0 : present ? 0.24 : 0.18,
                    ease: qardMotion.ease,
                  }}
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
                            : 'translate3d(0, 15px, 0) scale(.91)',
                        }
                      : surfaceMotion && !reduced
                        ? {
                            opacity: 0.01,
                            transform: 'translate3d(0, 15px, 0) scale(.91)',
                          }
                        : { opacity: reduced ? 1 : 0 }
                  }
                  animate={
                    waitingForSurface
                      ? {
                          opacity: 0,
                          transform: reduced
                            ? 'none'
                            : 'translate3d(0, 15px, 0) scale(.91)',
                        }
                      : surfaceMotion && !reduced && !shown
                        ? {
                            opacity: 0.01,
                            transform: 'translate3d(0, 15px, 0) scale(.91)',
                          }
                        : surfaceMotion && !reduced
                          ? {
                              opacity: 1,
                              transform: 'translate3d(0, 0, 0) scale(1)',
                            }
                          : { opacity: 1 }
                  }
                  exit={
                    surfaceMotion && !reduced
                      ? {
                          opacity: 0,
                          transform: 'translate3d(0, 10px, 0) scale(.94)',
                          transition: {
                            duration: 0.18,
                            ease: qardMotion.leave,
                          },
                        }
                      : { opacity: 0 }
                  }
                  transition={{
                    duration: reduced ? 0 : qardMotion.page,
                    opacity: { duration: reduced ? 0 : 0.16 },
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
        ) : sheetMotion ? (
          <>
            {sheetMotion === 'full' ? (
              <motion.div
                className="q-sheet-veil"
                data-dialog-veil
                aria-hidden="true"
                initial={{ opacity: reduced ? 1 : 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: reduced ? 0 : present ? 0.48 : 0.23,
                  ease: present ? qardMotion.sheet : qardMotion.leave,
                }}
              />
            ) : (
              <div
                className="link-sheet-veil"
                data-dialog-veil
                aria-hidden="true"
              />
            )}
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
          <motion.div
            className="q-dialog-content"
            initial={reduced ? false : { scale: 0.93 }}
            animate={{ scale: 1 }}
            exit={reduced ? undefined : { scale: 0.96 }}
            transition={{
              duration: reduced ? 0 : qardMotion.surface,
              ease: qardMotion.ease,
            }}
          >
            {children}
          </motion.div>
        )}
      </motion.dialog>
    </>,
    document.body,
  );
}
