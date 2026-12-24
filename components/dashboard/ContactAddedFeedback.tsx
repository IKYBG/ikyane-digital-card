'use client';
import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import type { QardData } from '@/types/database';

/** A saved contact confirms itself in the list, instead of creating another screen. */
export function ContactAddedFeedback({
  data,
  linkId,
  message,
  onContinue,
}: {
  data: QardData;
  linkId: string;
  message: string;
  onContinue: () => void;
}) {
  const confirmation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = confirmation.current?.closest('article');
    const layout = node?.closest('.dashboard-main');
    if (!node) return;
    let frame = 0;
    let stopped = false;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (stopped) return;
        const rect = node.getBoundingClientRect();
        const viewport = window.visualViewport?.height ?? window.innerHeight;
        if (rect.top >= 24 && rect.bottom <= viewport - 100) return;
        window.scrollTo({
          top:
            window.scrollY +
            rect.top -
            Math.max(24, (viewport - 100 - rect.height) / 2),
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
      });
    };
    // The catalog replaces the entry form after saving. Follow its settled
    // height, but surrender scrolling as soon as the user interacts again.
    const observer = new ResizeObserver(reveal);
    if (layout) observer.observe(layout);
    const stop = () => {
      stopped = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
    events.forEach((event) =>
      window.addEventListener(event, stop, { passive: true }),
    );
    reveal();
    return () => {
      stop();
      events.forEach((event) => window.removeEventListener(event, stop));
    };
  }, []);
  const contact = data.links.find((link) => link.id === linkId);
  return (
    <div ref={confirmation} className="contact-save-receipt">
      <output aria-live="polite">
        <Check size={15} strokeWidth={1.8} aria-hidden="true" />
        {message} ·{' '}
        {contact?.enabled === false
          ? 'Masqué sur votre carte'
          : 'Sur votre carte'}
      </output>
      <div className="contact-save-next">
        <QardPreviewDialog
          data={data}
          label="Voir ma carte"
          triggerClassName="contact-save-preview"
          initialSide="back"
          focusLinkId={linkId}
        />
        <button type="button" onClick={onContinue}>
          Ajouter un autre lien
        </button>
      </div>
    </div>
  );
}
