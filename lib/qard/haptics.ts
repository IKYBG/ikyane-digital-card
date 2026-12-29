/** Optional native capability: older iOS builds and browsers remain silent. */
export type HapticKind =
  | 'selection'
  | 'soft'
  | 'light'
  | 'success'
  | 'warning'
  | 'error';
export function haptic(kind: HapticKind, context?: 'card'): void {
  if (typeof window === 'undefined') return;
  try {
    const bridge = (
      window as Window & {
        qardHaptics?: (kind: HapticKind, context?: 'card') => void;
      }
    ).qardHaptics;
    // Older builds ignore the second argument and still play the base impact.
    if (context) bridge?.(kind, context);
    else bridge?.(kind);
  } catch {
    /* Feedback must never interrupt the action. */
  }
}
