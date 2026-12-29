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
