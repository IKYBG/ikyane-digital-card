/** Match the browser's public Host, even when Next is bound to 0.0.0.0. */
export function hasValidOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return false;
  try {
    const source = new URL(origin);
    const destination = new URL(request.url);
    return (
      source.origin === origin &&
      source.protocol === destination.protocol &&
      (source.host === destination.host ||
        source.host === request.headers.get('host'))
    );
  } catch {
    return false;
  }
}
