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
