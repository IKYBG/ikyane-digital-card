'use client';
import {
  useLayoutEffect,
  useRef,
  type ReactNode,
  type CSSProperties,
} from 'react';
import { SheetGrip } from './SheetGrip';
import { QardDialog } from './QardDialog';
import s from './CardSheet.module.css';
export function sheetTint(node: Element) {
  return getComputedStyle(node).getPropertyValue('--paper').trim() || '#252e3d';
}
export function CardSheet({
  title,
  children,
  onClose,
  tint,
  back,
  busy = false,
  preview = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  tint?: string;
  back?: () => void;
  busy?: boolean;
  preview?: boolean;
}) {
  const body = useRef<HTMLDivElement>(null);
  const scroll = useRef(new Map<string, number>());
  const lastHeight = useRef(0);

  // The dialog already owns its opening and dismissal. Only interpolate
  // content changes inside this same sheet, including a quick reversal.
  useLayoutEffect(() => {
    const content = body.current;
    const panel = content?.parentElement;
    if (!content || !panel) return;
    const start = lastHeight.current;
    const end = panel.offsetHeight;
    content.scrollTop = scroll.current.get(title) ?? 0;
    const observer = new ResizeObserver(() => {
      lastHeight.current = panel.offsetHeight;
    });
    observer.observe(panel);
    const motion =
      start &&
      end &&
      Math.abs(start - end) > 2 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? panel.animate([{ height: start + 'px' }, { height: end + 'px' }], {
            duration: 285,
            easing: 'cubic-bezier(.22,.75,.22,1)',
          })
        : undefined;
    return () => {
      observer.disconnect();
      if (motion?.playState === 'running')
        lastHeight.current = panel.offsetHeight;
      motion?.cancel();
    };
  }, [title]);
  return (
    <QardDialog
      label={title}
      className={preview ? s.sheet + ' ' + s.preview : s.sheet}
      onClose={onClose}
      style={tint ? ({ '--tint': tint } as CSSProperties) : undefined}
      sheetMotion="full"
      dismissOnBackdrop
    >
      <SheetGrip className={s.handle} onClose={onClose} disabled={busy} />
      <header className={s.header}>
        {back && (
          <button type="button" onClick={back}>
            Retour
          </button>
        )}
        <h2>{title}</h2>
        <button type="button" disabled={busy} onClick={onClose}>
          {busy ? '…' : 'Fermer'}
        </button>
      </header>
      <div
        ref={body}
        className={s.body}
        key={title}
        onScroll={(e) => scroll.current.set(title, e.currentTarget.scrollTop)}
      >
        {children}
      </div>
    </QardDialog>
  );
}
