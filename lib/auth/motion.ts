/** Only the public entrance changes. Card and workspace motion stay independent. */
export function publicAuthArrival(from: string | null, to: string) {
  const entry = to === '/login' || to === '/signup';
  const returning = from === '/login' || from === '/signup';
  if (from === '/' && entry) return 'open';
  if (returning && to === '/') return 'return';
  return null;
}
