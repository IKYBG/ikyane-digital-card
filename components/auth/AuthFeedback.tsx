import { CircleAlert, Check } from 'lucide-react';
import styles from './auth-interactions.module.css';

export function AuthFeedback({
  message,
  id,
  success = false,
}: {
  message?: string;
  id?: string;
  success?: boolean;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      className={styles.feedback}
      data-success={success || undefined}
      role={success ? 'status' : 'alert'}
    >
      {success ? (
        <Check size={15} aria-hidden="true" />
      ) : (
        <CircleAlert size={15} aria-hidden="true" />
      )}
      <span>{message}</span>
    </p>
  );
}
