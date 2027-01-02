'use client';
import type { ReactNode } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { haptic } from '@/lib/qard/haptics';
import s from './RemovalPanel.module.css';

export function RemovalPanel({
  identity,
  icon,
  children,
  action = 'Supprimer',
  busy,
  disabled,
  error,
  cancel,
  confirm,
}: {
  identity: string;
  icon?: ReactNode;
  children: ReactNode;
  action?: string;
  busy: boolean;
  disabled?: boolean;
  error?: string;
  cancel: () => void;
  confirm: () => void;
}) {
  return (
    <div className={s.panel} aria-busy={busy}>
      <div className={s.item}>
        <span aria-hidden>{icon ?? <Trash2 size={22} />}</span>
        <div>
          <strong>{identity}</strong>
          <p>{children}</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          haptic('soft');
          cancel();
        }}
      >
        Annuler
      </button>
      <button type="button" disabled={busy || disabled} onClick={confirm}>
        {busy ? (
          <Loader2 size={18} className="spin" aria-label="En cours" />
        ) : (
          action
        )}
      </button>
    </div>
  );
}
