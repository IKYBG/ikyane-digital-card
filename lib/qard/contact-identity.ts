/** Canonicalize only case-insensitive services; arbitrary web paths keep case. */
export function sameContact(
  aPlatform: string,
  aUrl: string,
  bPlatform: string,
  bUrl: string,
) {
  if (aPlatform !== bPlatform) return false;
  const canonical = (value: string) => {
    if (aPlatform === 'phone' || aPlatform === 'whatsapp')
      return value.replace(/\s/g, '').replace(/\/$/, '');
    if (aPlatform === 'email') return value.toLowerCase();
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./, '');
      const path = ['instagram', 'github', 'x', 'tiktok', 'snapchat'].includes(
        aPlatform,
      )
        ? url.pathname.toLowerCase()
        : url.pathname;
      return (
        host +
        path.replace(/\/$/, '') +
        (['website', 'custom'].includes(aPlatform) ? url.search + url.hash : '')
      );
    } catch {
      return value;
    }
  };
  return canonical(aUrl) === canonical(bUrl);
}
