'use client';
import { useState, useSyncExternalStore, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Eye } from 'lucide-react';
import { useCompactViewport } from '@/components/qard/useCompactViewport';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { LiveCardMiniature } from './LiveCardMiniature';
import type { QardData } from '@/types/database';
const subscribe = () => () => {};
export function ContactPreviewSheet({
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
  const contact = data.links.find((link) => link.id === linkId);
  const mobile = useCompactViewport();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(true);
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = sheet.current?.animate(
      [
        { opacity: 0.7, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    return () => animation?.cancel();
  }, [open]);
  useEffect(() => {
    const resumeEditing = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.matches('input,textarea,select') &&
        !sheet.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener('focusin', resumeEditing);
    return () => document.removeEventListener('focusin', resumeEditing);
  }, []);
  if (!ready || !mobile) return null;
  return createPortal(
    <aside
      ref={sheet}
      className={`contact-preview-sheet ${open ? 'is-open' : 'is-folded'}`}
      aria-label="Votre carte mise à jour"
    >
      {open ? (
        <>
          <header>
            <div>
              <strong>
                <Check size={17} /> {message}
              </strong>
              <p>
                {contact?.enabled === false
                  ? 'Contact enregistré, actuellement masqué.'
                  : 'Le contact est enregistré sur votre carte.'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Réduire l’aperçu"
              onClick={() => setOpen(false)}
            >
              <ChevronDown size={20} />
            </button>
          </header>
          <LiveCardMiniature data={data} side="back" focusLinkId={linkId} />
          <p className="contact-preview-handle">
            {contact?.username || contact?.url}
          </p>
          <footer>
            <button
              type="button"
              className="button"
              onClick={() => {
                setOpen(false);
                onContinue();
              }}
            >
              Continuer mes ajouts
            </button>
            <QardPreviewDialog
              data={data}
              label="Agrandir"
              initialSide="back"
              focusLinkId={linkId}
            />
          </footer>
        </>
      ) : (
        <button
          type="button"
          className="contact-preview-dock"
          onClick={() => setOpen(true)}
        >
          <Eye size={18} />
          <span>Carte à jour · Voir le résultat</span>
          <Check size={16} />
        </button>
      )}
    </aside>,
    document.body,
  );
}
