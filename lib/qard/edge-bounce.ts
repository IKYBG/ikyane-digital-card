// The root scroll view stays pinned. Only the foreground follows the finger.
const limit = 114;
const resistance = 178;
export function edgeOffset(distance: number) {
  const pull = Math.max(0, distance);
  return (limit * pull) / (resistance + pull);
}

// Damped spring in milliseconds, sampled once at release for the compositor.
// At rest its first return crosses neutral at ~380 ms with a 1.5% rebound.
// Match the finger velocity, limiting a fling near the end of the travel.
const duration = 850;
const decay = 0.0088;
const frequency = 0.0066;
export function releaseFrames(position: number, speed: number) {
  const velocity = Math.max(
    -position * decay,
    Math.min(0.82, speed, (limit - position) * 0.018),
  );
  const sine = (velocity + position * decay) / frequency;
  const count = 51;
  return Array.from({ length: count + 1 }, (_, i) => {
    if (i === count) return 0;
    const t = (duration * i) / count;
    return (
      Math.exp(-decay * t) *
      (position * Math.cos(frequency * t) + sine * Math.sin(frequency * t))
    );
  });
}

function foreground(scene: Element, direction: number) {
  // A dashboard can also contain a public card preview. Never translate both.
  const workspace = scene.querySelector<HTMLElement>('.workspace-content');
  if (workspace) {
    return [workspace];
  }
  const selection = scene.querySelector('.qard-landing')
    ? direction > 0
      ? '.welcome-card > :not(.qard-logo), .landing-story'
      : '.landing-how > *, .qard-landing > footer > *'
    : '.legal-copy, [data-edge-content], .public-qard-shell [data-public-card], .global-error > *';
  return Array.from(scene.querySelectorAll<HTMLElement>(selection));
}

type Contact = {
  target: Element;
  finger: number;
  x: number;
  y: number;
  lastY: number;
  lastTime: number;
  speed: number;
  bottom: number;
  direction: number;
  travel: number;
  remaining: number;
};

export function bindEdgeBounce() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let drag: Contact | undefined;
  let layers: HTMLElement[] = [];
  let animations: Animation[] = [];
  let distance = 0;
  let coast:
    | {
        until: number;
        last: number;
        y: number;
        speed: number;
        bottom: number;
        scene: Element;
      }
    | undefined;

  function clearMotion() {
    for (const animation of animations) {
      animation.onfinish = null;
      animation.cancel();
    }
    for (const node of layers) node.style.removeProperty('translate');
    layers = [];
    animations = [];
    distance = 0;
  }
  function reset() {
    drag = coast = undefined;
    clearMotion();
  }
  function release(direction: number, speed: number) {
    if (!layers.length || (!distance && speed <= 0)) return clearMotion();
    const frames = releaseFrames(distance, speed).map((value) => ({
      translate: `0 ${direction * value}px`,
    }));
    animations = layers.map((node) => {
      const animation = node.animate(frames, { duration, easing: 'linear' });
      node.style.removeProperty('translate');
      return animation;
    });
    const first = animations[0];
    first.onfinish = () => {
      if (first === animations[0]) clearMotion();
    };
  }
  function start(e: TouchEvent) {
    // A second finger can arrive without a touchcancel for the first one.
    cancel();
    if (
      e.touches.length !== 1 ||
      reduce.matches ||
      innerWidth > 1000 ||
      !(e.target instanceof Element) ||
      document.documentElement.dataset.nativeKeyboard === 'true' ||
      e.target.closest(
        'input,textarea,select,dialog,[contenteditable=true],[role=slider],[data-no-swipe],[data-card-control],.drag-handle,[data-dragging=true]',
      )
    )
      return;
    const touch = e.touches[0];
    drag = {
      target: e.target,
      finger: touch.identifier,
      x: touch.clientX,
      y: touch.clientY,
      lastY: touch.clientY,
      lastTime: e.timeStamp,
      speed: 0,
      direction: 0,
      travel: 0,
      bottom: 0,
      remaining: 0,
    };
  }

  function move(e: TouchEvent) {
    const d = drag;
    if (!d) return;
    const t = e.touches[0];
    if (
      e.touches.length !== 1 ||
      t.identifier !== d.finger ||
      e.defaultPrevented
    )
      return cancel();
    if (!d.direction) {
      const dy = t.clientY - d.y,
        dx = Math.abs(t.clientX - d.x);
      if (Math.max(Math.abs(dy), dx) < 6) return;
      if (Math.abs(dy) < dx * 1.15 || document.querySelector('dialog[open]'))
        return cancel();
      const scene =
        d.target.closest('.qard-scene') ??
        document.querySelector('.q-route-root > .qard-scene');
      if (
        !scene ||
        scene.matches('[data-edge-tracking],[data-section-sliding]')
      )
        return cancel();
      // Inner scroll views, including sheets, own their own overscroll.
      for (
        let n: Element | null = d.target;
        n && n !== scene && n !== document.body;
        n = n.parentElement
      ) {
        if (
          n.scrollHeight > n.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(n).overflowY)
        )
          return cancel();
      }
      const root = document.documentElement;
      const bottom = Math.max(0, root.scrollHeight - root.clientHeight);
      let direction = Math.sign(dy);
      const nodes = foreground(scene, direction);
      if (!nodes.length) return cancel();
      // Re-grab the current rendered position instead of jumping to rest.
      let held = 0;
      if (animations.length && layers[0] === nodes[0]) {
        const y = parseFloat(
          getComputedStyle(nodes[0]).translate.split(' ')[1],
        );
        if (Number.isFinite(y) && Math.abs(y) > 0.5) {
          direction = Math.sign(y);
          held = Math.abs(y);
        }
      }
      clearMotion();
      layers = nodes;
      d.direction = direction;
      d.bottom = bottom;
      d.remaining = Math.max(0, direction > 0 ? scrollY : bottom - scrollY);
      d.travel = (resistance * held) / Math.max(1, limit - held);
    }
    const step = (t.clientY - d.lastY) * d.direction;
    const dt = Math.max(8, e.timeStamp - d.lastTime);
    d.lastTime = e.timeStamp;
    d.lastY = t.clientY;
    d.speed = (0.6 * step) / dt + 0.4 * d.speed;
    const remaining = Math.max(
      0,
      d.direction > 0 ? scrollY : d.bottom - scrollY,
    );
    // Only the part of the last movement beyond the page edge is elastic.
    const extra = remaining <= 1 ? step - d.remaining : -d.travel;
    d.remaining = remaining <= 1 ? 0 : remaining;
    if (remaining > 1 && !distance) return;
    d.travel += extra;
    // Short pages can follow the same finger through neutral in either direction.
    if (d.travel < 0 && d.bottom <= 1) {
      d.direction *= -1;
      d.speed *= -1;
      d.travel *= -1;
    }
    d.travel = Math.max(0, d.travel);
    distance = edgeOffset(d.travel);
    for (const node of layers)
      node.style.translate = `0 ${d.direction * distance}px`;
  }

  function finish(e: TouchEvent) {
    const d = drag;
    drag = undefined;
    if (!d?.direction) return;
    const speed = e.timeStamp - d.lastTime > 70 ? 0 : d.speed;
    if (distance || d.remaining <= 1) {
      const slope = (limit * resistance) / (resistance + d.travel) ** 2;
      release(d.direction, speed * slope);
    } else {
      const scene = d.target.closest('.qard-scene');
      clearMotion();
      if (scene && speed > 0) {
        const now = performance.now();
        coast = {
          scene,
          until: now + 850,
          last: now,
          y: scrollY,
          speed,
          bottom: d.bottom,
        };
      }
    }
  }
  function scroll() {
    if (!coast) return;
    const c = coast;
    const now = performance.now();
    if (now > c.until || !c.scene.isConnected || reduce.matches) {
      coast = undefined;
      return;
    }
    const dy = scrollY - c.y;
    if (!dy) return;
    const speed = Math.abs(dy) / Math.max(8, now - c.last);
    c.speed = 0.55 * speed + 0.45 * c.speed;
    c.last = now;
    c.y = scrollY;
    if (dy > 0 ? scrollY < c.bottom - 1 : scrollY > 1) return;
    coast = undefined;
    if (document.querySelector('dialog[open]') || c.speed < 0.08) return;
    const direction = dy > 0 ? -1 : 1;
    layers = foreground(c.scene, direction);
    release(direction, c.speed * 0.5);
  }
  function cancel() {
    const d = drag;
    drag = coast = undefined;
    if (d?.direction) release(d.direction, 0);
  }
  document.addEventListener('touchstart', start, { passive: true });
  document.addEventListener('touchmove', move, { passive: true });
  document.addEventListener('touchend', finish, { passive: true });
  document.addEventListener('touchcancel', cancel);
  document.addEventListener('scroll', scroll, { passive: true });
  window.addEventListener('blur', reset);
  return () => {
    reset();
    document.removeEventListener('touchstart', start);
    document.removeEventListener('touchmove', move);
    document.removeEventListener('touchend', finish);
    document.removeEventListener('touchcancel', cancel);
    document.removeEventListener('scroll', scroll);
    window.removeEventListener('blur', reset);
  };
}
