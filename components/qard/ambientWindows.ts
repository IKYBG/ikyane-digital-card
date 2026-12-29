// All instances share the document clock, including surfaces restored
// from detached navigation layers. CSS owns the subsequent frames.
export function syncAmbient(root: ParentNode) {
  // Set a negative CSS delay on new surfaces before the first style pass.
  // Never query getAnimations() during a route commit (synchronous layout).
  if (document.hidden || root === document) return;
  const now = Number(document.timeline.currentTime ?? performance.now());
  const lights =
    root instanceof HTMLElement && root.hasAttribute('data-ambient-light')
      ? [root]
      : root.querySelectorAll<HTMLElement>('[data-ambient-light]');
  for (const light of lights) light.style.setProperty('--q-clock', -now + 'ms');
}

// A logo shows the portion of the dashboard light directly behind it.
// Share the actual painted gradient rectangles (including the current CSS
// transforms), rather than running a second slowed or scaled animation per logo.
const visible = new Set<HTMLElement>();
let mounted = 0;
let observer: IntersectionObserver | undefined;
let frame = 0;
let timer = 0;
let followUntil = 0;
const painted = new WeakMap<HTMLElement, { images: string; sizes: string }>();

function schedule() {
  if (!frame && visible.size && !document.hidden)
    frame = requestAnimationFrame(paint);
}

function paint(now: number) {
  frame = 0;
  clearTimeout(timer);
  if (!visible.size || document.hidden) return;
  if (document.querySelector('[data-edge-tracking]')) {
    timer = window.setTimeout(schedule, 120);
    return;
  }
  const modal = document.querySelector('dialog[open]');
  const targets = Array.from(visible).filter(
    (icon) => !modal || modal.contains(icon),
  );
  if (!targets.length) {
    timer = window.setTimeout(schedule, 160);
    return;
  }
  const scene = document.querySelector<HTMLElement>(
    '.qard-scene .dashboard-shell > [data-ambient-light]',
  );
  if (!scene) return;
  const lights = Array.from(scene.children)
    .reverse()
    .map((layer) => ({
      box: layer.getBoundingClientRect(),
      image: getComputedStyle(layer).backgroundImage,
    }))
    .filter(({ box }) => box.width && box.height);
  const images = lights.map(({ image }) => image).join(', ');
  const sizes = lights
    .map(({ box }) => `${box.width}px ${box.height}px`)
    .join(', ');
  const icons = targets.map((icon) => ({
    icon,
    rect: icon.getBoundingClientRect(),
  }));
  if (document.querySelector('.links-ledger [data-dragging]'))
    followUntil = now + 450;
  for (const { icon, rect } of icons) {
    // CSSOM may reserialize the same gradients differently on WebKit.
    const last = painted.get(icon);
    if (last?.images !== images || last.sizes !== sizes) {
      if (last?.images !== images) icon.style.backgroundImage = images;
      if (last?.sizes !== sizes) icon.style.backgroundSize = sizes;
      painted.set(icon, { images, sizes });
    }
    icon.style.backgroundPosition = lights
      .map(({ box }) => `${box.left - rect.left}px ${box.top - rect.top}px`)
      .join(', ');
  }
  // The lights drift over 12–23 s. Sample sparsely at rest, and follow
  // native scrolling and the held row at display refresh during the gesture.
  if (now < followUntil) schedule();
  else timer = window.setTimeout(schedule, 160);
}

export function observeAmbientWindow(node: HTMLElement | null) {
  if (!node || typeof IntersectionObserver === 'undefined') return;
  mounted += 1;
  if (mounted === 1) {
    observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target as HTMLElement);
        else visible.delete(target as HTMLElement);
      }
      schedule();
    });
    document.addEventListener('scroll', schedule, {
      capture: true,
      passive: true,
    });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('resize', schedule);
  }
  observer?.observe(node);
  return () => {
    observer?.unobserve(node);
    visible.delete(node);
    mounted -= 1;
    if (mounted) return;
    observer?.disconnect();
    document.removeEventListener('scroll', schedule, true);
    document.removeEventListener('visibilitychange', schedule);
    window.removeEventListener('resize', schedule);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
  };
}
