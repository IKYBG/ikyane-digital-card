type Drag = {
  move: (distance: number) => void;
  end: (distance: number, speed: number, cancelled: boolean) => void;
};

export function completesSwipe(
  distance: number,
  length: number,
  speed: number,
) {
  // A deliberate reversal close to release is a request to stay here.
  return (
    speed > -0.35 &&
    (distance >= Math.min(140, length * 0.32) ||
      (distance >= 46 && speed > 0.72))
  );
}

// Match release velocity to the initial slope of the timing curve. Both
// surfaces use the same clock, including when a reversal cancels the gesture.
export function edgeTiming(remaining: number, velocity: number) {
  const speed = Math.max(0, velocity);
  const duration = Math.round(
    Math.min(295, Math.max(126, (125 + remaining * 0.62) / (1 + speed * 0.32))),
  );
  const slope = Math.min(3.2, (speed * duration) / Math.max(1, remaining));
  return {
    duration,
    easing: `cubic-bezier(.25,${slope * 0.25},.32,1)`,
    fill: 'both' as const,
  };
}

export function atScrollStart(target: Element, panel: HTMLElement) {
  for (
    let node: Element | null = target;
    node && node !== panel.parentElement;
    node = node.parentElement
  ) {
    if (node.scrollTop > 1) return false;
  }
  return (
    target.closest('dialog') === panel.closest('dialog') &&
    !panel.closest('[data-closing]')
  );
}

/** Claim one axis only after direction is clear. A scroll that started in a
 * list never becomes a dismissal halfway through the same gesture. */
export function bindSwipe(
  host: HTMLElement,
  axis: 'right' | 'down',
  prepare: (target: Element) => (() => Drag | null) | null,
) {
  let origin: Touch | undefined;
  let begin: (() => Drag | null) | null = null;
  let drag: Drag | null = null;
  let distance = 0;
  let samples: [number, number][] = [];
  function finish(event?: TouchEvent) {
    const current = drag;
    origin = undefined;
    drag = begin = null;
    host.removeEventListener('touchmove', move);
    if (!current) return;
    if (event?.cancelable) event.preventDefault();
    const [time, offset] = samples[0];
    const elapsed = event ? event.timeStamp - time : 0;
    current.end(
      distance,
      elapsed > 0 && elapsed < 160 ? (distance - offset) / elapsed : 0,
      !event,
    );
  }
  const cancel = () => finish();
  function start(event: TouchEvent) {
    cancel();
    const touch = event.touches[0];
    if (!touch) return;
    // Let the thumb land inside the first quarter on phones. Only the
    // starting area changes, not direction locking or release thresholds.
    if (
      axis === 'right' &&
      touch.clientX > Math.min(104, Math.round(window.innerWidth / 4))
    )
      return;
    const target = event.target;
    if (
      event.touches.length !== 1 ||
      !(target instanceof Element) ||
      target.closest(
        'input, textarea, select, [contenteditable=true], [role=slider], [data-turning=true], .drag-handle, [data-no-swipe]',
      )
    )
      return;

    begin = prepare(target);
    if (!begin) return;
    origin = touch;
    distance = 0;
    samples = [[event.timeStamp, 0]];
    host.addEventListener('touchmove', move, { passive: false });
  }
  function move(event: TouchEvent) {
    if (!origin || !begin) return;
    const touch = event.touches[0];
    if (
      !event.cancelable ||
      event.touches.length !== 1 ||
      touch.identifier !== origin.identifier
    )
      return cancel();
    const dx = touch.clientX - origin.clientX,
      dy = touch.clientY - origin.clientY;
    const [along, across] = axis === 'right' ? [dx, dy] : [dy, dx];
    if (!drag) {
      if (Math.max(Math.abs(along), Math.abs(across)) < 6) return;
      if (
        axis === 'right' &&
        along > 0 &&
        Math.abs(across) < 12 &&
        along <= Math.abs(across) * 1.15
      )
        return;
      if (along <= Math.abs(across) * (axis === 'right' ? 1.15 : 1.25))
        return cancel();
      drag = begin();
      if (!drag) return cancel();
    }
    event.preventDefault();
    distance = Math.max(0, along);
    samples.push([event.timeStamp, distance]);
    while (samples.length > 2 && samples[1][0] < event.timeStamp - 75)
      samples.shift();
    drag.move(distance);
  }
  // Allow WebKit to deliver cancellable moves inside a sheet, but keep
  // page-wide touchstart passive so normal scrolling stays asynchronous.
  host.addEventListener('touchstart', start, { passive: axis === 'right' });
  host.addEventListener('touchend', finish, { passive: false });
  host.addEventListener('touchcancel', cancel);
  window.addEventListener('blur', cancel);
  return () => {
    cancel();
    host.removeEventListener('touchstart', start);
    host.removeEventListener('touchend', finish);
    host.removeEventListener('touchcancel', cancel);
    window.removeEventListener('blur', cancel);
  };
}
