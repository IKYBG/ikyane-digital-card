export const PULL_THRESHOLD = 56;
export const pullDistance = (distance: number) =>
  Math.min(96, Math.max(0, distance) * 0.48);

/** Own only a deliberate downward touch at the page top, never an inner scroll,
 * input, dialog, horizontal swipe, pinch or a gesture already in progress. */
export function bindPullRefresh({
  canStart,
  move,
  release,
}: {
  canStart: () => boolean;
  move: (distance: number) => void;
  release: (armed: boolean) => void;
}) {
  let start: { x: number; y: number; target: Element } | null = null;
  let distance = 0;
  let captured = false;
  const reset = (complete: boolean) => {
    const hadGesture = captured;
    start = null;
    captured = false;
    const armed = complete && distance >= PULL_THRESHOLD;
    distance = 0;
    if (hadGesture) {
      syncListener();
      release(armed);
    }
  };
  const begin = (event: TouchEvent) => {
    reset(false);
    if (event.touches.length !== 1 || window.scrollY > 1 || !canStart()) return;
    const target = event.target;
    if (
      !(target instanceof Element) ||
      document.querySelector('dialog[open]') ||
      target.closest(
        'input,textarea,select,[role="slider"],[data-card-control],[contenteditable="true"],[data-no-pull-refresh],[data-turning="true"]',
      )
    )
      return;
    syncListener();
    start = {
      target,
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };
  };
  const update = (event: TouchEvent) => {
    if (!start) return;
    if (event.touches.length !== 1) {
      reset(false);
      return;
    }
    const dx = event.touches[0].clientX - start.x;
    const dy = event.touches[0].clientY - start.y;
    if (!captured && Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
    if (
      !captured &&
      (dy <= 0 || Math.abs(dx) > dy * 0.7 || window.scrollY > 1)
    ) {
      start = null;
      return;
    }
    if (!event.cancelable) {
      reset(false);
      return;
    }
    // Avoid synchronous layout reads on taps, swipes and ordinary scrolls.
    if (!captured) {
      for (
        let node: Element | null = start.target;
        node && node !== document.body;
        node = node.parentElement
      ) {
        if (
          node.scrollHeight > node.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(node).overflowY)
        ) {
          reset(false);
          return;
        }
      }
    }
    event.preventDefault();
    captured = true;
    distance = pullDistance(dy);
    move(distance);
  };
  const end = () => reset(true);
  const cancel = () => reset(false);
  document.addEventListener('touchstart', begin, { passive: true });
  // Keep the blocking listener ready *before* a pull starts on WebKit,
  // but leave the rest of the page on the browser's async scroll path.
  let listening = false;
  function syncListener() {
    const needed = window.scrollY <= 1 || captured;
    if (listening === needed) return;
    listening = needed;
    if (needed)
      document.addEventListener('touchmove', update, { passive: false });
    else document.removeEventListener('touchmove', update);
  }
  syncListener();
  document.addEventListener('scroll', syncListener, { passive: true });
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', cancel, { passive: true });
  return () => {
    document.removeEventListener('scroll', syncListener);
    document.removeEventListener('touchstart', begin);
    document.removeEventListener('touchmove', update);
    document.removeEventListener('touchend', end);
    document.removeEventListener('touchcancel', cancel);
  };
}
