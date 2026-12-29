'use client';
import { haptic } from '@/lib/qard/haptics';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { QardDialog } from '@/components/qard/QardDialog';
import { SheetGrip } from '@/components/qard/SheetGrip';

export function ActionSheet({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <QardDialog
      className="card-actions-sheet"
      label={title}
      sheetMotion="full"
      onClose={close}
      dismissOnBackdrop
    >
      <SheetGrip
        className="card-actions-grip"
        onClose={close}
        disabled={busy}
      />
      <header>
        <h2>{title}</h2>
        <button
          aria-label="Fermer"
          onClick={() => {
            haptic('soft');
            close();
          }}
          disabled={busy}
        >
          <X size={18} />
        </button>
      </header>
      <div className="card-actions-body">{children}</div>
    </QardDialog>
  );
}
