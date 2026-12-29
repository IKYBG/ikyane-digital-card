import styles from './LivingBackground.module.css';

// Only the icon variant has many simultaneous instances in scrollable lists.
let iconObserver: IntersectionObserver | undefined;
function observeIcon(node: HTMLElement | null) {
  if (!node || typeof IntersectionObserver === 'undefined') return;
  const observer = (iconObserver ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries)
      target.toggleAttribute('data-offscreen', !isIntersecting);
  }));
  observer.observe(node);
  return () => observer.unobserve(node);
}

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
      ref={icon ? observeIcon : undefined}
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
