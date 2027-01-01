// The three positions of the Cascade prototype. Distances are relative to
// the unscaled card, so neither dragging nor settling needs a layout read.
const slots = [
  { top: 7.3, scale: 0.913, shade: 0, tilt: 0 },
  { top: -3, scale: 0.847, shade: 0.17, tilt: 1 },
  { top: -13.7, scale: 0.775, shade: 0.29, tilt: 2 },
];
const wrap = (value: number) => ((value % 3) + 3) % 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function cascadePose(index: number, position: number) {
  const depth = wrap(index - position);
  let x = 0,
    angle = 0,
    y,
    scale,
    tilt,
    opacity,
    zIndex;
  if (depth <= 2) {
    const start = depth <= 1 ? 0 : 1;
    const a = slots[start],
      b = slots[start + 1],
      t = depth - start;
    y = mix(a.top, b.top, t);
    scale = mix(a.scale, b.scale, t) + 0.014 * Math.sin(Math.PI * t);
    tilt = mix(a.tilt, b.tilt, t);
    opacity = mix(a.shade, b.shade, t);
    zIndex = depth === 0 ? 4 : depth <= 1 ? 3 : 2;
  } else {
    // Change layers only once the outgoing card is beyond the left edge.
    // Reversing the gesture follows exactly the same path.
    const progress = 3 - depth;
    const outgoing = progress <= 0.59;
    const t = outgoing ? progress / 0.59 : (1 - progress) / 0.41;
    const edge = slots[outgoing ? 0 : 2];
    const pull = outgoing ? t * (0.65 + 0.35 * t) : t * t;
    x = -139 * pull;
    y = edge.top + (outgoing ? 12 : -3.5) * t;
    scale = edge.scale + (outgoing ? 0.023 : -0.07) * t;
    angle = -8 * pull;
    tilt = mix(edge.tilt, -8, pull);
    opacity = edge.shade;
    zIndex = outgoing ? 4 : 1;
  }
  // Lay out the foreground at its final pixel size. WebKit can then
  // rasterise its text at native resolution. On short or wide screens
  // extend the exit just far enough for the layer swap to stay offscreen.
  const unit = slots[0].scale;
  const offset = x / unit;
  const shift =
    x === 0
      ? '0%'
      : `min(${offset}%, calc(${(x * 50) / 139}vw + ${(x * 61) / 139}%))`;
  const transform =
    depth === 0
      ? 'none'
      : `perspective(920px) translate3d(${shift},${(y - slots[0].top) / unit}%,0) rotateZ(${angle}deg) rotateY(${tilt}deg) scale(${scale / unit})`;
  return { transform, zIndex, opacity };
}

// Keep the fractional position between gestures, including a re-grab while
// coasting. React only needs the selected person, never animation frames.
export function createCascade(index: number) {
  let position = index,
    goal = index,
    frame = 0;
  function paint(stack: HTMLElement, value: number) {
    position = value;
    for (let i = 0; i < stack.children.length; i++) {
      const leaf = stack.children[i] as HTMLElement;
      const shade = leaf.lastElementChild as HTMLElement;
      const pose = cascadePose(i, position);
      leaf.style.transform = pose.transform;
      leaf.style.zIndex = String(pose.zIndex);
      shade.style.opacity = String(pose.opacity);
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    return position;
  }
  return {
    stop,
    moving: () => frame !== 0,
    drag(stack: HTMLElement, value: number) {
      stop();
      frame = requestAnimationFrame(() => {
        paint(stack, Math.max(goal - 0.985, Math.min(goal + 0.985, value)));
        frame = 0;
      });
    },
    settle(
      stack: HTMLElement,
      selected: number,
      speed: number,
      reduced: boolean,
    ) {
      const from = stop();
      const direction = wrap(selected - goal);
      goal += direction === 2 ? -1 : direction;
      const distance = goal - from;
      if (reduced || Math.abs(distance) < 0.001) {
        paint(stack, goal);
        return;
      }
      const duration = 494 * (0.67 + 0.33 * Math.min(1, Math.abs(distance)));
      const momentum = Math.min(
        2.9,
        Math.max(0, (speed * duration) / distance),
      );
      const start = performance.now();
      function tick(now: number) {
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        const progress = 1 - (1 - t) ** 3 * (1 + (3 - momentum) * t);
        paint(stack, t === 1 ? goal : from + distance * progress);
        frame = t < 1 ? requestAnimationFrame(tick) : 0;
      }
      frame = requestAnimationFrame(tick);
    },
  };
}
