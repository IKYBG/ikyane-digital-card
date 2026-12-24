'use client';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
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
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    // Keep the bottom edge anchored while the catalogue becomes a shorter form.
    // Animating height preserves text size and avoids scaling the whole sheet.
    const measure = () =>
      setContentHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const measure = () => {
      const view = window.visualViewport;
      if (!view) return;
      const bottom = Math.max(
        0,
        window.innerHeight - view.height - view.offsetTop,
      );
      setViewport({
        bottom,
        height: view.height,
        keyboard: window.innerHeight - view.height > 140,
      });
    };
    measure();
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    return () => {
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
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
        <span className="link-sheet-grip" aria-hidden="true" />
        {children}
      </div>
    </QardDialog>
  );
}
