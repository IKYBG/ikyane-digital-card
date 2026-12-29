const home = '/dashboard';
const account = '/dashboard/menu';
export type ReturnMotion = 'avatar' | 'section' | 'sheet' | 'recovery';

// A URL change alone says nothing about direction. The same account screen
// can be opened from the portrait or uncovered by closing a detail.
export function returnMotion(
  from: string | null,
  to: string,
): ReturnMotion | null {
  if (!from || from === to) return null;
  if (from === account && to === home) return 'avatar';
  if (
    (from.startsWith(home + '/') || from === '/pricing') &&
    (to === home || to === account)
  )
    return 'section';
  if (from === '/forgot-password' && to === '/login') return 'recovery';
  if (
    to === '/' &&
    (from === '/login' ||
      from === '/signup' ||
      from === '/forgot-password' ||
      from === '/reset-password')
  )
    return 'sheet';
  if (from === '/pricing' && to === '/') return 'section';
  return null;
}

export function sectionParent(from: string | null, to: string) {
  if (to === account || to === home) return home;
  if (
    from === account ||
    (!from && ['/dashboard/qr', '/dashboard/settings'].includes(to))
  )
    return account;
  return home;
}

// A582 06.12–06.33: it is the foreground that contracts. Keep the
// destination fixed. The reverse travel takes less time than the opening.
export function closeSection(
  node: HTMLElement,
  kind: ReturnMotion,
  anchor: string,
) {
  const timing = {
    duration: 245,
    easing: 'cubic-bezier(.27,.04,.46,1)',
    fill: 'both' as const,
  };
  if (kind === 'avatar')
    return node.animate(
      [
        {
          transform: 'scale(1)',
          clipPath: 'inset(0 round 0px)',
          transformOrigin: anchor,
        },
        {
          offset: 0.68,
          transform: 'scale(.42)',
          clipPath: 'inset(0 round 36px)',
          transformOrigin: anchor,
        },
        {
          transform: 'scale(.05)',
          clipPath: 'inset(0 round 50%)',
          transformOrigin: anchor,
        },
      ],
      { ...timing, duration: 280 },
    );
  if (kind === 'sheet')
    return node.animate(
      [
        { clipPath: 'inset(0 0 0 round 28px)' },
        { clipPath: 'inset(65% 0 0 round 28px)', offset: 0.8, opacity: 1 },
        { clipPath: 'inset(100% 0 0 round 28px)', opacity: 0 },
      ],
      timing,
    );
  if (kind === 'recovery')
    return node.animate(
      [
        { clipPath: 'inset(0% 0 0% round 0px)' },
        { clipPath: 'inset(48% 0 34% round 20px)', offset: 0.8, opacity: 1 },
        { clipPath: 'inset(57% 0 43% round 20px)', opacity: 0 },
      ],
      timing,
    );
  return node.animate(
    [
      { clipPath: 'inset(0% 0% round 0px)', transform: 'translate3d(0,0,0)' },
      {
        offset: 0.38,
        clipPath: 'inset(6% 1.5% round 28px)',
        transform: 'translate3d(0,6svh,0)',
      },
      {
        offset: 0.72,
        clipPath: 'inset(24% 4% round 36px)',
        transform: 'translate3d(0,12svh,0)',
      },
      {
        clipPath: 'inset(50% 12% round 40px)',
        transform: 'translate3d(0,14svh,0)',
      },
    ],
    { ...timing, duration: 220 },
  );
}

// A detail can open another detail (e.g. analytics → QR). Keep the
// existing default for direct URLs and remove descendants on the way back.
export function sectionTrail(previous: string[], to: string): string[] {
  if (to === home) return [home];
  if (to === account) return [home, account];
  if (!to.startsWith(home + '/') && to !== '/pricing') return [];
  const existing = previous.indexOf(to);
  if (existing !== -1) return previous.slice(0, existing + 1);
  if (previous.length) return [...previous, to];
  if (to === '/pricing') return [];
  return sectionParent(null, to) === account ? [home, account, to] : [home, to];
}
