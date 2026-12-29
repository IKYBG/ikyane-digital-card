'use client';

import { ConfirmationMark } from '@/components/qard/ConfirmationMark';
import { ArrowRight, Loader2 } from 'lucide-react';
import styles from './auth-interactions.module.css';

/** Both labels occupy one grid cell: the button never resizes while waiting. */
export function AuthButtonContent({
  label,
  busyLabel = 'Un instant…',
  pending = false,
  confirmed = false,
}: {
  label: string;
  busyLabel?: string;
  pending?: boolean;
  confirmed?: boolean;
}) {
  return (
    <span className={styles.buttonContent} data-pending={pending}>
      <span className={styles.buttonLabels}>
        <span aria-hidden={pending} className={styles.restLabel}>
          {label}
        </span>
        <span aria-hidden={!pending} className={styles.busyLabel}>
          {busyLabel}
        </span>
      </span>
      <span className={styles.buttonIcon} aria-hidden="true">
        <ArrowRight className={styles.restIcon} size={19} />
        {confirmed ? (
          <ConfirmationMark />
        ) : (
          <Loader2 className={styles.busyIcon} size={19} />
        )}
      </span>
    </span>
  );
}
