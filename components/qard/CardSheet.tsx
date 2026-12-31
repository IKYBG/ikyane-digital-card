'use client';
import { type ReactNode, type CSSProperties } from 'react';
import { SheetGrip } from './SheetGrip';
import { QardDialog } from './QardDialog';
import s from './CardSheet.module.css';
export function sheetTint(node: Element) {
  return (
    getComputedStyle(node).getPropertyValue('--q-personal-card-ink').trim() ||
    '#252e3d'
  );
}
export function CardSheet({
  title,
  children,
  onClose,
  tint,
  back,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  tint?: string;
  back?: () => void;
  busy?: boolean;
}) {
  return (
    <QardDialog
      label={title}
      className={s.sheet}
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
      <div className={s.body} key={title}>
        {children}
      </div>
    </QardDialog>
  );
}
