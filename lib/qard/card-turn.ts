/** Animate one painted support; commit the destination only at the narrow edge.
 * No CSS delay, 3D backface culling, or simultaneous face transitions participate.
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
  let animation: Animation | undefined;
  let swapped = false;
  const commit = () => {
    if (!swapped && !signal.aborted) {
      swapped = true;
      swap();
    }
  };
  const cancel = () => animation?.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  // Backgrounded tabs may suspend the animation clock. Release the interaction
  // immediately instead of waiting for a transitionend that may never arrive.
  const onVisibility = () => {
    if (document.hidden) cancel();
  };
  document.addEventListener('visibilitychange', onVisibility);
  element.dataset.turning = 'true';
  const edge = 'skewY(3deg) scaleX(0.035)';
  const open = 'skewY(0deg) scaleX(1)';
  const started = performance.now();
  const diagnostic = new URLSearchParams(location.search).has('motionDebug');
  let phase: 'closing' | 'opening' = 'closing';
  const samples: {
    t: number;
    phase: string;
    animationMs: number | null;
    state: string;
  }[] = [];
  let frame = 0;
  const sample = () => {
    samples.push({
      t: Math.round(performance.now() - started),
      phase,
      animationMs:
        typeof animation?.currentTime === 'number'
          ? Math.round(animation.currentTime)
          : null,
      state: animation?.playState ?? 'pending',
    });
    frame = requestAnimationFrame(sample);
  };
  if (diagnostic) frame = requestAnimationFrame(sample);
  // This is a recovery bound, not a phase timer. Normal phases are sequenced by
  // the browser's animation completion promise, including on slow devices.
  const recovery = setTimeout(cancel, 1200);
  let fallback = false;
  let midpointMs: number | null = null;
  try {
    if (signal.aborted) return;
    if (reducedMotion || typeof element.animate !== 'function') {
      commit();
      return;
    }
    animation = element.animate([{ transform: open }, { transform: edge }], {
      duration: 230,
      easing: 'cubic-bezier(.45,0,.75,.55)',
      fill: 'forwards',
    });
    await animation.finished;
    if (signal.aborted) return;
    // Persist the edge before replacing the outgoing animation. The caller
    // synchronously commits both visibility and accessibility at this point.
    element.style.transform = edge;
    midpointMs = Math.round(performance.now() - started);
    commit();
    animation.cancel();
    phase = 'opening';
    animation = element.animate([{ transform: edge }, { transform: open }], {
      duration: 230,
      easing: 'cubic-bezier(.2,.45,.55,1)',
      fill: 'forwards',
    });
    await animation.finished;
  } catch {
    fallback = true;
    commit();
  } finally {
    clearTimeout(recovery);
    cancelAnimationFrame(frame);
    signal.removeEventListener('abort', cancel);
    document.removeEventListener('visibilitychange', onVisibility);
    animation?.cancel();
    element.style.removeProperty('transform');
    delete element.dataset.turning;
    if (!signal.aborted) finish();
    if (diagnostic && !signal.aborted) {
      element.dispatchEvent(
        new CustomEvent('qard-motion-report', {
          bubbles: true,
          detail: {
            version: 'single-support-v1',
            userAgent: navigator.userAgent,
            reducedMotion,
            slowUpdate: matchMedia('(update: slow)').matches,
            elapsedMs: Math.round(performance.now() - started),
            midpointMs,
            fallback,
            samples,
          },
        }),
      );
    }
  }
}
