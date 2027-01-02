export type FanInput = Pick<Touch, 'clientX' | 'clientY'> & {
  pointerId: number;
  timeStamp: number;
  type: string;
  target: EventTarget;
};

// WebKit can cancel the pointer stream as the thumb curves toward a scroll.
// Track the original touch instead, even outside the button where it began.
export function bindWelcomeTouch(
  host: HTMLElement,
  handle: (event: FanInput, multi: boolean) => boolean,
) {
  let finger: Touch | undefined;
  function send(event: TouchEvent, type: FanInput['type'], multi = false) {
    if (!finger) return;
    const claimed = handle(
      {
        type,
        pointerId: finger.identifier,
        target: finger.target,
        clientX: finger.clientX,
        clientY: finger.clientY,
        timeStamp: event.timeStamp,
      },
      multi,
    );
    if (claimed && event.cancelable && !multi) event.preventDefault();
  }
  function cancel(event: TouchEvent) {
    send(event, 'pointercancel', event.touches.length > 1);
    finger = undefined;
  }
  function start(event: TouchEvent) {
    if (event.touches.length !== 1) return cancel(event);
    finger = event.touches[0];
    send(event, 'pointerdown');
  }
  function move(event: TouchEvent) {
    if (!finger) return;
    if (event.touches.length !== 1) return cancel(event);
    if (event.touches[0].identifier !== finger.identifier) return;
    finger = event.touches[0];
    send(event, 'pointermove');
  }
  function end(event: TouchEvent) {
    if (!finger) return;
    const last = Array.from(event.changedTouches).find(
      (t) => t.identifier === finger?.identifier,
    );
    if (!last) return;
    finger = last;
    send(event, 'pointerup');
    finger = undefined;
  }
  host.addEventListener('touchstart', start, { passive: true });
  host.addEventListener('touchmove', move, { passive: false });
  host.addEventListener('touchend', end, { passive: false });
  host.addEventListener('touchcancel', cancel);
  return () => {
    host.removeEventListener('touchstart', start);
    host.removeEventListener('touchmove', move);
    host.removeEventListener('touchend', end);
    host.removeEventListener('touchcancel', cancel);
  };
}
