/** One continuous transform timeline. Face opacity changes on that same clock,
 * without cancelling/replacing the transform or repainting React at the edge.
 */
export async function turnCard(
  element: HTMLElement,
  {
    swap,
    finish,
    signal,
    reducedMotion = false,
  }: {
    swap: () => void;
    finish: () => void;
    signal: AbortSignal;
    reducedMotion?: boolean;
  },
) {
  const animations: Animation[] = [];
  let committed = false;
  const commit = () => {
    if (!committed && !signal.aborted) {
      committed = true;
      swap();
    }
  };
  const cancel = () => animations.forEach((animation) => animation.cancel());
  signal.addEventListener('abort', cancel, { once: true });
  const onVisibility = () => {
    if (document.hidden) cancel();
  };
  document.addEventListener('visibilitychange', onVisibility);
  element.dataset.turning = 'true';
  const started = performance.now();
  const diagnostic = new URLSearchParams(location.search).has('motionDebug');
  const samples: { t: number; animationMs: number | null; state: string }[] =
    [];
  let frame = 0;
  const sample = () => {
    const animation = animations[0];
    samples.push({
      t: Math.round(performance.now() - started),
      animationMs:
        typeof animation?.currentTime === 'number'
          ? Math.round(animation.currentTime)
          : null,
      state: animation?.playState ?? 'pending',
    });
    frame = requestAnimationFrame(sample);
  };
  if (diagnostic) frame = requestAnimationFrame(sample);
  // Recovery only: the normal sequence has no phase timers or JS midpoint.
  const recovery = setTimeout(cancel, 1200);
  let fallback = false;
  try {
    if (signal.aborted) return;
    const outgoing = element.querySelector<HTMLElement>(
      '[data-card-face]:not([inert])',
    );
    const incoming = element.querySelector<HTMLElement>(
      '[data-card-face][inert]',
    );
    if (
      reducedMotion ||
      typeof element.animate !== 'function' ||
      !outgoing ||
      !incoming
    ) {
      commit();
      return;
    }
    const open = 'skewY(0deg) scaleX(1)';
    const edge = 'skewY(3deg) scaleX(0.035)';
    const timing: KeyframeAnimationOptions = { duration: 500, fill: 'both' };
    animations.push(
      element.animate(
        [
          { transform: open, offset: 0, easing: 'cubic-bezier(.45,0,.75,.55)' },
          { transform: edge, offset: 0.46 },
          {
            transform: edge,
            offset: 0.54,
            easing: 'cubic-bezier(.2,.45,.55,1)',
          },
          { transform: open, offset: 1 },
        ],
        timing,
      ),
    );
    // Discrete opacity changes within the 40ms edge interval. The faces stay
    // mounted and visible to the painter throughout; no visibility toggle,
    // inline edge transform, or React commit interrupts the compositor.
    animations.push(
      outgoing.animate(
        [
          { opacity: 1, offset: 0, easing: 'steps(1, end)' },
          { opacity: 0, offset: 0.5 },
          { opacity: 0, offset: 1 },
        ],
        timing,
      ),
    );
    animations.push(
      incoming.animate(
        [
          { opacity: 0, offset: 0, easing: 'steps(1, end)' },
          { opacity: 1, offset: 0.5 },
          { opacity: 1, offset: 1 },
        ],
        timing,
      ),
    );
    // All effects use an identical document-timeline origin, also on WebKit.
    const origin = document.timeline.currentTime;
    if (typeof origin === 'number') {
      animations.forEach((animation) => {
        animation.startTime = origin;
      });
    }
    await Promise.all(animations.map((animation) => animation.finished));
    // The completed effects hold their final paint until this synchronous
    // commit makes CSS/accessibility agree. Cancellation now changes no pixels.
    commit();
  } catch {
    fallback = true;
    commit();
  } finally {
    clearTimeout(recovery);
    cancelAnimationFrame(frame);
    signal.removeEventListener('abort', cancel);
    document.removeEventListener('visibilitychange', onVisibility);
    cancel();
    delete element.dataset.turning;
    if (!signal.aborted) finish();
    if (diagnostic && !signal.aborted) {
      element.dispatchEvent(
        new CustomEvent('qard-motion-report', {
          bubbles: true,
          detail: {
            version: 'continuous-compositor-v2',
            userAgent: navigator.userAgent,
            reducedMotion,
            slowUpdate: matchMedia('(update: slow)').matches,
            elapsedMs: Math.round(performance.now() - started),
            fallback,
            samples,
          },
        }),
      );
    }
  }
}
