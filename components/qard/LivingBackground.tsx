import styles from './LivingBackground.module.css';

/** Shared across dashboard routes; colours come from BannerPalette's image sample. */
export function LivingBackground({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`${styles.background}${compact ? ` ${styles.dock}` : ''}`}
      aria-hidden="true"
    >
      <span className={styles.light} />
      <span className={styles.glow} />
      <span className={styles.drift} />
    </div>
  );
}
