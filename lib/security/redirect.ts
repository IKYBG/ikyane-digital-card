/** Accept only local paths; browsers normalize backslashes and control bytes. */
export function safeRedirectPath(
  value: string | null,
  fallback = '/dashboard',
) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value
      .split('')
      .some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)
  )
    return fallback;
  try {
    const base = 'https://qard.invalid';
    const target = new URL(value, base);
    return target.origin === base && !target.pathname.startsWith('//')
      ? target.pathname + target.search + target.hash
      : fallback;
  } catch {
    return fallback;
  }
}
