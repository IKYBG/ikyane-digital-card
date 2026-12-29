import styles from './ConfirmationMark.module.css';

/** Draw once when a confirmed action replaces its pending state. */
export function ConfirmationMark({ size = 19 }: { size?: number }) {
  return (
    <svg
      className={styles.mark}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path pathLength="1" d="M4.5 12.5 9.5 17.5 20 6.5" />
    </svg>
  );
}
