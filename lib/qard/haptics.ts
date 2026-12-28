/** Optional native capability: older iOS builds and browsers remain silent. */
export type HapticKind = 'selection' | 'soft' | 'light' | 'success' | 'warning' | 'error';
export function haptic(kind: HapticKind): void {
  if (typeof window === 'undefined') return;
  try {
    const bridge = (window as Window & { qardHaptics?: (kind: HapticKind) => void }).qardHaptics;
    bridge?.(kind);
  } catch { /* Feedback must never interrupt the action. */ }
}
