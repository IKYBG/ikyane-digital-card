/** Drive geometry and the visible face from one painted-frame clock.
 * No independently composited effects or React updates run during the turn.
 */
export async function turnCard(
  element: HTMLElement,
  {
    swap,
    finish,
    signal,
    reducedMotion = false,
    direction: gestureDirection,
  }: {
    swap: () => void;
    finish: () => void;
    signal: AbortSignal;
    reducedMotion?: boolean;
    direction?: 'left' | 'right';
  },
) {
  if (signal.aborted) return;
  const outgoing = element.querySelector<HTMLElement>(
    '[data-card-face]:not([inert])',
  );
  const incoming = element.querySelector<HTMLElement>(
    '[data-card-face][inert]',
  );
  if (reducedMotion || !outgoing || !incoming) {
    swap();
    finish();
    return;
  }

  const previous = {
    transform: element.style.transform,
    outgoingOpacity: outgoing.style.opacity,
    incomingOpacity: incoming.style.opacity,
  };
  const diagnostic = new URLSearchParams(location.search).has('motionDebug');
  const started = performance.now();
  const samples: {
    t: number;
    progress: number;
    face: string;
    scale: number;
    gapMs: number;
  }[] = [];
  let frame = 0;
  let elapsed = 0;
  let previousFrame: number | null = null;
  let incomingShown = false;
  let maxFrameGapMs = 0;
  let settled = false;
  const duration = 500;
  // A positive CSS Y rotation carries the front toward the right: its right
  // edge recedes. Preserve the existing default for non-directional controls.
  const direction = gestureDirection
    ? gestureDirection === 'right'
      ? -1
      : 1
    : outgoing.dataset.cardFace === 'back'
      ? -1
      : 1;
  element.dataset.turning = 'true';
  outgoing.style.opacity = '1';
  incoming.style.opacity = '0';

  await new Promise<void>((resolve) => {
    const settle = (
      reason: 'complete' | 'background' | 'timeout' | 'abort',
    ) => {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(frame);
      clearTimeout(recovery);
      signal.removeEventListener('abort', abort);
      document.removeEventListener('visibilitychange', visibility);
      // Commit the destination before removing the temporary visual state.
      // React's caller commits synchronously; restoring CSS then changes no face.
      if (!signal.aborted) swap();
      element.style.transform = previous.transform;
      outgoing.style.opacity = previous.outgoingOpacity;
      incoming.style.opacity = previous.incomingOpacity;
      delete element.dataset.turning;
      if (!signal.aborted) finish();
      if (diagnostic && !signal.aborted) {
        element.dispatchEvent(
          new CustomEvent('qard-motion-report', {
            bubbles: true,
            detail: {
              version: 'projected-card-v6',
              userAgent: navigator.userAgent,
              reducedMotion,
              slowUpdate: matchMedia('(update: slow)').matches,
              elapsedMs: Math.round(performance.now() - started),
              maxFrameGapMs: Math.round(maxFrameGapMs),
              fallback: reason !== 'complete',
              reason,
              samples,
            },
          }),
        );
      }
      resolve();
    };
    const abort = () => settle('abort');
    const visibility = () => {
      if (document.hidden) settle('background');
    };
    const recovery = setTimeout(() => settle('timeout'), 1800);
    signal.addEventListener('abort', abort, { once: true });
    document.addEventListener('visibilitychange', visibility);

    const paint = (now: number) => {
      if (settled) return;
      // Start on the first frame actually supplied by the browser. A late first
      // callback must not consume the closing half before it can be displayed.
      const gap = previousFrame === null ? 0 : Math.max(0, now - previousFrame);
      previousFrame = now;
      maxFrameGapMs = Math.max(maxFrameGapMs, gap);
      // A busy device may miss frames. Bound progress so it cannot skip an
      // entire half-turn, and always paint the edge before opening the new face.
      const next = Math.min(duration, elapsed + Math.min(gap, 34));
      elapsed =
        elapsed < duration / 2 && next >= duration / 2 ? duration / 2 : next;
      const progress = elapsed / duration;
      if (progress >= 0.5 && !incomingShown) {
        outgoing.style.opacity = '0';
        incoming.style.opacity = '1';
        incomingShown = true;
      }
      // Project one rigid plane: the far vertical edge is smaller, unlike a
      // skewed squeeze. Keep z=0 and the shared ornament on this single surface;
      // there is no preserve-3d/backface stack to expose at the Safari midpoint.
      const angle = (Math.PI * (1 - Math.cos(Math.PI * progress))) / 2;
      const scale = Math.max(0.012, Math.abs(Math.cos(angle)));
      const perspective =
        (direction * (incomingShown ? 1 : -1) * Math.sin(angle)) / 1800;
      element.style.transform = `matrix3d(${scale.toFixed(5)},0,0,${perspective.toFixed(7)},0,1,0,0,0,0,1,0,0,0,0,1)`;
      if (diagnostic) {
        samples.push({
          t: Math.round(performance.now() - started),
          progress: Number(progress.toFixed(3)),
          face: incomingShown ? 'incoming' : 'outgoing',
          scale: Number(scale.toFixed(4)),
          gapMs: Math.round(gap),
        });
      }
      if (elapsed === duration) settle('complete');
      else frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
  });
}
