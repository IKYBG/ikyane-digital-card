const authOrder = [
  '/signup',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/onboarding',
];

export function authDirection(from: string, to: string) {
  const a = authOrder.indexOf(from);
  const b = authOrder.indexOf(to);
  return a < 0 || b < 0 ? 0 : Math.sign(b - a);
}

/** Only the public entrance changes. Card and workspace motion stay independent. */
export function publicAuthArrival(from: string | null, to: string) {
  const entry = to === '/login' || to === '/signup';
  const returning = from === '/login' || from === '/signup';
  if (from === '/' && entry) return { opacity: 0.72, y: 10 };
  if (returning && to === '/') return { opacity: 0.72, y: -6 };
  return null;
}
