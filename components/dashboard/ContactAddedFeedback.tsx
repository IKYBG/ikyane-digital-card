'use client';
import { useEffect, useRef } from 'react';
import { Check, Plus } from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { SocialIcon } from '@/components/qard/SocialIcon';
import type { QardData } from '@/types/database';

/** Confirm a saved contact where it was entered, without covering the editor. */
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
  const confirmation = useRef<HTMLElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const node = confirmation.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.top < 16 || rect.bottom > window.innerHeight - 100)
        node.scrollIntoView({
          block: 'center',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const contact = data.links.find((link) => link.id === linkId);
  return (
    <section
      ref={confirmation}
      className="contact-added-feedback"
      aria-label="Contact enregistré"
    >
      <div aria-live="polite" className="contact-added-summary">
        <span className="contact-added-icon" aria-hidden="true">
          <SocialIcon platform={contact?.platform ?? 'custom'} size={28} />
          <span>
            <Check size={11} />
          </span>
        </span>
        <h2>{message}</h2>
        <p className="contact-added-handle">
          {contact?.username || contact?.url}
        </p>
        <p>
          {contact?.enabled === false
            ? 'Vos changements sont enregistrés. Ce contact reste masqué sur votre carte.'
            : 'C’est enregistré. Ce contact apparaît sur votre carte.'}
        </p>
      </div>
      <QardPreviewDialog
        data={data}
        label="Voir ma carte"
        triggerClassName="button contact-added-preview"
        initialSide="back"
        focusLinkId={linkId}
      />
      <button
        type="button"
        className="contact-added-continue"
        onClick={onContinue}
      >
        <Plus size={17} /> Ajouter un autre contact
      </button>
    </section>
  );
}
