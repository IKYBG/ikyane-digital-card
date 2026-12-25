import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { hasValidOrigin } from '@/lib/security/origin';

/** End this browser session even if its refresh token no longer exists. */
export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request))
    return NextResponse.json({ error: 'Origine invalide.' }, { status: 403 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key)
    return NextResponse.json(
      { error: 'Service indisponible.' },
      { status: 503 },
    );

  const response = new NextResponse(null, {
    status: 204,
    headers: { 'Cache-Control': 'private, no-store' },
  });
  const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
  const client = createServerClient(url, key, {
    global: {
      // Bound the remote revocation; clearing this device must remain possible
      // during an Auth outage. Access checks on protected routes stay unchanged.
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) =>
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        ),
    },
  });
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error)
      console.warn(
        'auth.signout: remote session unavailable',
        error.code ?? 'unknown',
      );
  } catch {
    console.warn('auth.signout: remote revocation unavailable');
  }
  // The SDK can return early on a failed refresh, before deleting its cookies.
  // Remove only this project's session, chunks, user cookie and PKCE verifier.
  const names = new Set([
    storageKey,
    ...request.cookies.getAll().map(({ name }) => name),
    ...response.cookies.getAll().map(({ name }) => name),
  ]);
  for (const name of names) {
    if (
      name === storageKey ||
      name.startsWith(`${storageKey}.`) ||
      name === `${storageKey}-code-verifier` ||
      name.startsWith(`${storageKey}-code-verifier.`) ||
      name === `${storageKey}-user` ||
      name.startsWith(`${storageKey}-user.`)
    )
      response.cookies.set(name, '', {
        path: '/',
        maxAge: 0,
        sameSite: 'lax',
        secure: request.nextUrl.protocol === 'https:',
      });
  }
  return response;
}
