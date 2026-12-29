'use client';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { AnimatePresence } from 'motion/react';
import { usePathname } from 'next/navigation';
import { SheetGrip } from '@/components/qard/SheetGrip';
import { QardDialog } from '@/components/qard/QardDialog';
import { MobileDashboardNav } from './MobileDashboardNav';
export function LinkEditorSheet({
  children,
  onClose,
  title,
  busy = false,
  catalog = false,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
  busy?: boolean;
  catalog?: boolean;
}) {
  const path = usePathname();
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [viewport, setViewport] = useState<{
    bottom: number;
    height: number;
    keyboard: boolean;
  } | null>(null);
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    // Keep the bottom edge anchored while the catalogue becomes a shorter form.
    // Animating height preserves text size and avoids scaling the whole sheet.
    setContentHeight(element.offsetHeight);
    const observer = new ResizeObserver(([entry]) =>
      setContentHeight(
        entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height,
      ),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const view = window.visualViewport;
      if (!view) return;
      const bottom = Math.max(
        0,
        window.innerHeight - view.height - view.offsetTop,
      );
      const height = view.height;
      const keyboard = window.innerHeight - height > 140;
      setViewport((previous) =>
        previous?.height === height &&
        previous.bottom === bottom &&
        previous.keyboard === keyboard
          ? previous
          : { bottom, height, keyboard },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
    };
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      host.current
        ?.querySelector<HTMLElement>('h2')
        ?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [title]);
  const style = {
    ...(viewport
      ? {
          '--editor-bottom': `${viewport.bottom}px`,
          '--editor-height': `${viewport.height}px`,
        }
      : {}),
    ...(contentHeight !== null
      ? { '--editor-content-height': `${contentHeight}px` }
      : {}),
  } as CSSProperties;
  return (
    <QardDialog
      label={title}
      className={`q-links-sheet ${catalog ? 'is-catalog' : ''} ${viewport?.keyboard ? 'has-keyboard' : ''}`}
      onClose={onClose}
      sheetMotion
      dismissOnBackdrop
      style={style}
      footer={
        <div className="link-sheet-dock">
          <MobileDashboardNav
            path={path}
            onNavigate={onClose}
            disabled={busy}
          />
        </div>
      }
    >
      <div ref={host} className="link-sheet-interior">
        <SheetGrip
          className="link-sheet-grip"
          onClose={onClose}
          disabled={busy}
        />
        <AnimatePresence initial={false} mode="popLayout">
          {children}
        </AnimatePresence>
      </div>
    </QardDialog>
  );
}
