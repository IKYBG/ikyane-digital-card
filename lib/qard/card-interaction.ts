export function slideProgress(distance: number, travel: number) {
  return Math.max(0, Math.min(1, distance / Math.max(1, travel)));
}

export function blocksCardGesture(target: Element, container: Element) {
  const dialog = target.closest('dialog');
  return Boolean(
    (dialog && !dialog.contains(container)) ||
    target.closest('[data-card-control], a, button, input, select, textarea'),
  );
}

// peak is the greatest displacement on either axis since pointerdown.
// A drag back to the starting point is a cancellation, never a tap.
export function cardTurnGesture(
  dx: number,
  dy: number,
  elapsed: number,
  peak: number,
) {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (Math.max(peak, x, y) < 8) return 'tap';
  if (peak - x >= 24 || x <= y * 1.4) return null;
  const flick = x > 22 && x / Math.max(1, elapsed) > 0.42;
  if (x < 38 && !flick) return null;
  return dx > 0 ? 'right' : 'left';
}

export function cardTilt(
  x: number,
  y: number,
  width: number,
  height: number,
  touch = false,
) {
  const clamp = (value: number) => Math.max(-1, Math.min(1, value));
  return {
    rotateX: -clamp((y / Math.max(1, height) - 0.5) * 2) * (touch ? 3 : 7),
    rotateY: clamp((x / Math.max(1, width) - 0.5) * 2) * (touch ? 3 : 9),
  };
}
