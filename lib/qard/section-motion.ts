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

// Reveal the actual page at its final type size. A separate portrait flies
// between measured endpoints, so the final frame and the live image coincide.
export function shortcutFrames(
  box: Box,
  view: Box,
  closing: boolean,
  progress = 1,
  drag = 0,
) {
  const x = box.left - view.left,
    y = box.top - view.top;
  const origin = x + box.width / 2 + 'px ' + (y + box.height / 2) + 'px';
  const pose = (p: number) => {
    const q = 1 - p;
    return {
      transformOrigin: origin,
      transform: 'translate3d(' + drag * p + 'px,0,0)',
      clipPath:
        'inset(' +
        y * q +
        'px calc(' +
        q * 100 +
        '% - ' +
        (x + box.width) * q +
        'px) calc(' +
        q * 100 +
        '% - ' +
        (y + box.height) * q +
        'px) ' +
        x * q +
        'px round ' +
        (q * box.height) / 2 +
        'px)',
      opacity: Math.min(1, p * 9),
    };
  };
  const path = [0, 0.11, progress].filter((v, i) => i !== 1 || progress > 0.11);
  return (closing ? path.reverse() : path).map((p) => ({
    ...pose(p),
    offset: closing ? 1 - p / progress : p / progress,
  }));
}

const avatarSelector = 'a.account-profile > :is(img,.q-menu-avatar-fallback)';
export function portraitGeometry(root: Element) {
  const avatar = root.querySelector<HTMLElement>(avatarSelector);
  const rect = avatar && bounds(avatar);
  if (!rect || !avatar) return null;
  const { objectPosition, backgroundColor, color, font, border } =
    getComputedStyle(avatar);
  return {
    rect,
    style: { objectPosition, backgroundColor, color, font, border },
  };
}

export function animateSection(
  node: HTMLElement,
  box: Box,
  closing: boolean,
  progress = 1,
  drag = 0,
  settle?: KeyframeAnimationOptions,
  frozen?: ReturnType<typeof portraitGeometry>,
) {
  // An outgoing snapshot already covers the viewport. Measuring it again
  // after insertion would make WebKit lay out two entire screens at once.
  const rect =
    frozen !== undefined
      ? { left: 0, top: 0, width: innerWidth, height: innerHeight }
      : node.getBoundingClientRect();
  const view = {
    left: rect.left - drag,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
  const p = Math.max(0.001, progress);
  const portrait = node.querySelector<HTMLElement>(avatarSelector);
  const geometry = frozen === undefined ? portraitGeometry(node) : frozen;
  const dest = geometry?.rect;
  const timing: KeyframeAnimationOptions = settle ?? {
    duration: closing ? 310 * Math.sqrt(p) : 365,
    easing: closing
      ? 'cubic-bezier(.3,.06,.24,1)'
      : 'cubic-bezier(.2,.72,.2,1)',
    fill: 'both',
  };
  const motion = playAfterLayout(
    node.animate(shortcutFrames(box, view, closing, p, drag), timing),
  );
  if (portrait && geometry && dest && dest.width > 0) {
    const ghost = portrait.cloneNode(true) as HTMLElement;
    const style = geometry.style;
    ghost.removeAttribute('id');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.dataset.qPortrait = '';
    Object.assign(ghost.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '190',
      visibility: 'visible',
      margin: '0',
      left: dest.left + 'px',
      top: dest.top + 'px',
      width: dest.width + 'px',
      height: dest.height + 'px',
      borderRadius: '50%',
      objectFit: 'cover',
      objectPosition: style.objectPosition,
      background: style.backgroundColor,
      color: style.color,
      font: style.font,
      border: style.border,
      boxSizing: 'border-box',
      display: 'grid',
      placeItems: 'center',
      transformOrigin: 'center',
    });
    if (
      ghost instanceof HTMLImageElement &&
      portrait instanceof HTMLImageElement &&
      portrait.currentSrc
    ) {
      ghost.removeAttribute('srcset');
      ghost.src = portrait.currentSrc;
    }
    const dx = box.left + box.width / 2 - dest.left - dest.width / 2;
    const dy = box.top + box.height / 2 - dest.top - dest.height / 2;
    const point = (v: number) => ({
      transform:
        'translate3d(' +
        dx * (1 - v) +
        'px,' +
        dy * (1 - v) +
        'px,0) scale(' +
        (v + ((1 - v) * box.width) / dest.width) +
        ')',
    });
    const track = [point(0), point(p)];
    document.body.append(ghost);
    const flight = playAfterLayout(
      ghost.animate(closing ? track.reverse() : track, timing),
    );
    const prior = portrait.style.visibility;
    portrait.style.visibility = 'hidden';
    const clean = () => {
      portrait.style.visibility = prior;
      flight.cancel();
      ghost.remove();
    };
    void motion.finished.then(clean, clean);
  }
  return motion;
}
