import styles from './LivingBackground.module.css';

/** Shared across dashboard routes; colours come from BannerPalette's image sample. */
export function LivingBackground({
  compact = false,
}: {
  compact?: boolean | 'icon';
}) {
  const icon = compact === 'icon';
  const Layer = icon ? 'span' : 'div';
  return (
    <Layer
      className={`${styles.background}${compact ? ` ${styles.dock}` : ''}${icon ? ` ${styles.icon}` : ''}`}
      data-ambient-light=""
      aria-hidden="true"
    >
      <span className={styles.light} />
      <span className={styles.glow} />
      {!compact && <span className={styles.drift} />}
    </Layer>
  );
}
