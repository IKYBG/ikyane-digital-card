// Only move foreground content. The WKWebView and its painted backdrop stay put.
export const edgeOffset = (travel: number) =>
  28 * (1 - Math.exp(-Math.max(0, travel) / 95));

export function bindBottomBounce() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let drag:
    | {
        x: number;
        y: number;
        last: number;
        travel: number;
        finger: number;
        target: Element;
      }
    | undefined;
  let layer: HTMLElement | null = null;
  let settling: Animation | undefined;
  let bottom = 0,
    lastScroll = 0,
    lastTime = 0,
    released = 0;
  let offset = 0,
    frame = 0;
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    settling?.cancel();
    settling = undefined;
    layer?.style.removeProperty('translate');
    layer = null;
    drag = undefined;
    offset = released = 0;
  }
  function settle(momentum = 0) {
    const node = layer;
    if (!node || (!offset && !momentum)) return reset();
    cancelAnimationFrame(frame);
    frame = 0;
    const start = offset;
    node.style.removeProperty('translate');
    offset = released = 0;
    const frames = momentum
      ? [
          { translate: '0 0', easing: 'cubic-bezier(.15,.55,.44,1)' },
          {
            translate: `0 -${momentum}px`,
            offset: 0.26,
            easing: 'cubic-bezier(.28,0,.24,1)',
          },
          { translate: '0 0' },
        ]
      : [
          { translate: `0 -${start}px`, easing: 'cubic-bezier(.18,.65,.25,1)' },
          { translate: '0 0' },
        ];
    settling = node.animate(frames, { duration: momentum ? 355 : 310 });
    settling.onfinish = reset;
  }
  function begin(e: TouchEvent) {
    reset();
    if (
      e.touches.length !== 1 ||
      reduce.matches ||
      innerWidth > 1000 ||
      !(e.target instanceof Element) ||
      e.target.closest(
        'input,textarea,select,dialog,[contenteditable=true],[role=slider],[data-no-swipe],[data-card-control],.drag-handle',
      ) ||
      document.documentElement.dataset.nativeKeyboard === 'true'
    )
      return;
    const t = e.touches[0];
    drag = {
      x: t.clientX,
      y: t.clientY,
      last: t.clientY,
      travel: 0,
      finger: t.identifier,
      target: e.target,
    };
  }
  function move(e: TouchEvent) {
    if (!drag) return;
    const t = e.touches[0];
    if (
      e.defaultPrevented ||
      e.touches.length !== 1 ||
      t.identifier !== drag.finger
    )
      return reset();
    if (!layer) {
      const dy = drag.y - t.clientY,
        dx = Math.abs(drag.x - t.clientX);
      if (Math.max(Math.abs(dy), dx) < 6) return;
      if (dy <= dx * 1.25 || document.querySelector('dialog[open]'))
        return reset();
      layer = drag.target.closest(
        '.workspace-content, .legal-copy, .auth-form',
      );
      if (
        !layer ||
        layer.closest('[data-edge-tracking],[data-section-sliding]')
      )
        return reset();
      for (
        let n: Element | null = drag.target;
        n && n !== document.body;
        n = n.parentElement
      ) {
        if (
          n.scrollHeight > n.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(n).overflowY)
        )
          return reset();
      }
      bottom =
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight;
      if (bottom < 2) return reset();
      lastScroll = scrollY;
      lastTime = performance.now();
    }
    const delta = drag.last - t.clientY;
    drag.last = t.clientY;
    if (scrollY < bottom - 1 && !offset) return;
    drag.travel = Math.max(0, drag.travel + delta);
    offset = edgeOffset(drag.travel);
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (layer) layer.style.translate = `0 -${offset}px`;
      });
  }
  // With momentum the finger may already be up when scrolling hits the edge.
  function scroll() {
    if (!layer || settling) return;
    const now = performance.now();
    const speed = (scrollY - lastScroll) / Math.max(8, now - lastTime);
    lastScroll = scrollY;
    lastTime = now;
    if (!released) return;
    if (now - released > 720 || document.querySelector('dialog[open]'))
      return reset();
    if (scrollY >= bottom - 1) settle(Math.min(14, Math.max(0, speed) * 13));
  }
  function end() {
    drag = undefined;
    if (!layer) return;
    if (offset) settle();
    else if (scrollY < bottom - 1) released = performance.now();
    else reset();
  }
  document.addEventListener('touchstart', begin, { passive: true });
  document.addEventListener('touchmove', move, { passive: true });
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', reset);
  document.addEventListener('scroll', scroll, { passive: true });
  window.addEventListener('blur', reset);
  return () => {
    reset();
    document.removeEventListener('touchstart', begin);
    document.removeEventListener('touchmove', move);
    document.removeEventListener('touchend', end);
    document.removeEventListener('touchcancel', reset);
    document.removeEventListener('scroll', scroll);
    window.removeEventListener('blur', reset);
  };
}
