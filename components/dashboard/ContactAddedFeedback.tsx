'use client';
import { Check, X } from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { ViewportDock } from './MobileDashboardNav';
import type { QardData } from '@/types/database';
/** Persistent, dismissible confirmation above the dock, without interrupting editing. */
export function ContactAddedFeedback({
  data,
  linkId,
  message,
  onDismiss,
}: {
  data: QardData;
  linkId: string;
  message: string;
  onDismiss: () => void;
}) {
  return (
    <ViewportDock>
      <aside className="links-success-receipt" aria-label="Lien enregistré">
        <span className="links-success-check" aria-hidden="true">
          <Check size={23} />
        </span>
        <output aria-live="polite">
          <strong>
            {message.includes('modifié') ? 'Lien modifié' : 'Lien ajouté'}
          </strong>
          <span>Votre Qard est à jour</span>
        </output>
        <QardPreviewDialog
          data={data}
          label="Aperçu"
          triggerClassName="links-success-preview"
          initialSide="back"
          focusLinkId={linkId}
        />
        <button
          type="button"
          className="links-success-close"
          aria-label="Fermer la confirmation"
          onClick={onDismiss}
        >
          <X size={22} />
        </button>
      </aside>
    </ViewportDock>
  );
}
