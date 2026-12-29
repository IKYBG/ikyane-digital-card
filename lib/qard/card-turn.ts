import { qardMotion } from './motion';

// Keep the relief and both faces on one rigid plane. A pair of coincident
// edge keyframes reverses the perspective without ever mirroring the text.
// All effects use one document time, including the two discrete opacity cuts.
function projectTurn(
  plane: HTMLElement,
  outgoing: HTMLElement,
  incoming: HTMLElement,
  direction: number,
  duration: number,
  start: number,
) {
  const effects: Animation[] = [];
  const timing: KeyframeAnimationOptions = {
    duration,
    fill: 'both',
    easing: 'cubic-bezier(.33,.1,.67,.9)',
  };
  const poses = [
    { offset: 0, angle: 0, back: false },
    // Same offset: no interpolated face, even on an exact half-frame.
    { offset: 0.5, angle: 89.5, back: false },
    { offset: 0.5, angle: -89.5, back: true },
    { offset: 1, angle: 0, back: true },
  ];
  try {
    effects.push(
      plane.animate(
        poses.map(({ offset, angle }) => ({
          offset,
          transform: `perspective(1800px) rotateY(${direction * angle}deg)`,
        })),
        timing,
      ),
    );
    for (const face of [outgoing, incoming]) {
      effects.push(
        face.animate(
          poses.map(({ offset, back }) => ({
            offset,
            opacity: back === (face === incoming) ? 1 : 0,
          })),
          timing,
        ),
      );
    }
    for (const animation of effects) animation.startTime = start;
    return effects;
  } catch {
    // Older engines may support animate() but reject a timeline or keyframe.
    effects.forEach((animation) => animation.cancel());
    return [];
  }
}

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
    finish: (completed: boolean) => void;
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
    finish(true);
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
  let effects: Animation[] = [];
  let frame = 0;
  let elapsed = 0;
  let previousFrame: number | null = null;
  let incomingShown = false;
  let maxFrameGapMs = 0;
  let settled = false;
  const duration = qardMotion.flip * 1000;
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
      reason: 'complete' | 'background' | 'timeout' | 'abort' | 'cancelled',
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
      effects.forEach((animation) => animation.cancel());
      element.style.transform = previous.transform;
      outgoing.style.opacity = previous.outgoingOpacity;
      incoming.style.opacity = previous.incomingOpacity;
      delete element.dataset.turning;
      if (!signal.aborted) finish(reason === 'complete');
      if (diagnostic && !signal.aborted) {
        element.dispatchEvent(
          new CustomEvent('qard-motion-report', {
            bubbles: true,
            detail: {
              version: effects.length
                ? 'projected-card-v7'
                : 'projected-card-v6',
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
    frame = requestAnimationFrame((now) => {
      if (settled) return;
      if (typeof element.animate === 'function') {
        effects = projectTurn(
          element,
          outgoing,
          incoming,
          direction,
          duration,
          now,
        );
      }
      if (!effects.length) {
        paint(now);
        return;
      }
      // No DOM writes or per-frame React work during playback. A cancelled
      // effect must release the gesture lock too (unless the card unmounted).
      void Promise.all(effects.map((effect) => effect.finished)).then(
        () => settle('complete'),
        () => settle('cancelled'),
      );
      if (diagnostic) {
        const sample = (time: number) => {
          if (settled) return;
          const gap = time - (previousFrame ?? time);
          previousFrame = time;
          maxFrameGapMs = Math.max(gap, maxFrameGapMs);
          const progress = effects[0].effect?.getComputedTiming().progress ?? 0;
          samples.push({
            t: Math.round(time - started),
            progress,
            face: progress < 0.5 ? 'outgoing' : 'incoming',
            scale: Math.abs(Math.cos(Math.PI * progress)),
            gapMs: Math.round(gap),
          });
          frame = requestAnimationFrame(sample);
        };
        sample(now);
      }
    });
  });
}
