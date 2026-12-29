import { playAfterLayout } from './paint-motion';

// A push and a pop share one coordinate system. The child covers the
// viewport while its parent travels only part of the screen width.
export function sectionPose(x: number, width: number) {
  return {
    front: `translate3d(${x}px,0,0)`,
    back: `translate3d(${(x - width) * 0.28}px,0,0)`,
  };
}

export function sectionTravel(width: number, opening: boolean, progress = 1) {
  const exposed = width * (1 - progress);
  const from = sectionPose(opening ? width : exposed, width);
  const to = sectionPose(opening ? 0 : width, width);
  return { from, to, duration: opening ? 340 : 300 * Math.sqrt(progress) };
}

export function slideSection(
  front: HTMLElement,
  back: HTMLElement,
  opening: boolean,
  progress: number,
) {
  const { from, to, duration } = sectionTravel(
    window.innerWidth,
    opening,
    progress,
  );
  const timing = {
    duration,
    easing: 'cubic-bezier(.22,.65,.25,1)',
    fill: 'both' as const,
  };
  const travel = (node: HTMLElement, start: string, end: string) =>
    playAfterLayout(
      node.animate([{ transform: start }, { transform: end }], timing),
    );
  return {
    motion: travel(front, from.front, to.front),
    under: travel(back, from.back, to.back),
  };
}

export type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
function bounds(node: HTMLElement): Box | null {
  const { left, top, width, height } = node.getBoundingClientRect();
  if (!width || !height || top + height <= 0 || top >= innerHeight) return null;
  // Strip the press feedback's centre scale. The return target is at rest.
  const scale = parseFloat(getComputedStyle(node).scale) || 1;
  return {
    left: left + (width - width / scale) / 2,
    top: top + (height - height / scale) / 2,
    width: width / scale,
    height: height / scale,
  };
}

// Only the two round home shortcuts expand from their original bounds.
// The same URL reached through a list or sheet keeps its horizontal slide.
export function homeShortcut(root: Element, path: string) {
  if (path !== '/dashboard/menu' && path !== '/dashboard/analytics')
    return null;
  const link = root.querySelector<HTMLElement>(
    '.card-home header .card-round[href="' + path + '"]',
  );
  return link && bounds(link);
}

// A circle expands by scaling the entire screen, with a square crop only
// at the very beginning. A row is already nearly full-width, so its sides
// move less than its rounded top and bottom. Never stretch the typography.
// Both directions use the same path. Progress is also used to retarget an
// interrupted opening without jumping to a full-screen frame first.
export function sectionFrames(
  box: Box,
  view: Box,
  closing: boolean,
  progress = 1,
): Keyframe[] {
  const cx = box.left + box.width / 2,
    cy = box.top + box.height / 2;
  const scale = Math.max(box.width / view.width, box.height / view.height);
  const xStart = Math.min(
    Math.max(cx - box.width / (2 * scale), 0),
    view.width - box.width / scale,
  );
  // Keep the heading inside the mask as a list row unfolds. For a small
  // round button, take the centre of the surface as the starting crop.
  const yStart =
    box.width <= box.height * 1.35 ? (view.height - box.height / scale) / 2 : 0;
  const radius = Math.min(
    box.width / 2,
    box.height / 2,
    box.width <= box.height * 1.35 ? box.height / 2 : 20,
  );
  const frame = (p: number) => {
    const remaining = 1 - p;
    const zoom = scale + (1 - scale) * p;
    const dx = (cx - (xStart + box.width / (2 * scale))) * scale * remaining;
    const dy = (cy - (yStart + box.height / (2 * scale))) * scale * remaining;
    const left = xStart * remaining - view.left;
    const top = yStart * remaining - view.top;
    const right = left + (box.width / scale) * remaining + view.width * p;
    const bottom = top + (box.height / scale) * remaining + view.height * p;
    const curve = radius * remaining + Math.sin(Math.PI * p) * 17;
    return {
      clipPath: `inset(${top}px calc(100% - ${right}px) calc(100% - ${bottom}px) ${left}px round ${curve / zoom}px)`,
      transformOrigin: `${cx - view.left}px ${cy - view.top}px`,
      transform: `translate3d(${dx}px,${dy}px,0) scale(${zoom})`,
      // Hide the last sliver of cropped text as the real control takes over.
      opacity: Math.min(1, p / 0.085),
    };
  };
  const path = [0, 0.085, 0.23, 0.5, 0.75, 1].filter((p) => p < progress);
  path.push(progress);
  return (closing ? path.reverse() : path).map((p) => ({
    ...frame(p),
    offset: closing ? 1 - p / progress : p,
  }));
}
export function animateSection(
  node: HTMLElement,
  box: Box,
  closing: boolean,
  progress = 1,
) {
  const { top, left } = node.getBoundingClientRect();
  const frames = sectionFrames(
    box,
    { left, top, width: innerWidth, height: innerHeight },
    closing,
    Math.max(0.001, progress),
  );
  return playAfterLayout(
    node.animate(frames, {
      duration: closing ? 310 * Math.sqrt(progress) : 365,
      easing: closing
        ? 'cubic-bezier(.3,.06,.24,1)'
        : 'cubic-bezier(.2,.72,.2,1)',
      fill: 'both',
    }),
  );
}
