import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

import { safeRedirectPath } from '@/lib/security/redirect';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const requested = url.searchParams.get('next');
  const next = safeRedirectPath(requested);
  const recovery = next === '/reset-password';
  if (code) {
    const { data, error } = await (
      await createClient()
    ).auth
      .exchangeCodeForSession(code)
      .catch(() => ({ data: null, error: true }));
    if (
      !error &&
      data &&
      (!recovery ||
        (data.user &&
          'redirectType' in data &&
          data.redirectType === 'PASSWORD_RECOVERY'))
    ) {
      const response = NextResponse.redirect(new URL(next, url.origin));
      response.headers.set('Cache-Control', 'private, no-store');
      if (recovery && data.user)
        response.cookies.set('qard-recovery', data.user.id, {
          httpOnly: true,
          secure: url.protocol === 'https:',
          sameSite: 'lax',
          path: '/reset-password',
          maxAge: 600,
        });
      return response;
    }
  }
  const response = NextResponse.redirect(
    new URL(
      recovery
        ? '/reset-password?error=expired'
        : url.searchParams.get('error') === 'access_denied'
          ? '/login'
          : '/login?error=callback',
      url.origin,
    ),
  );
  response.headers.set('Cache-Control', 'private, no-store');
  if (recovery)
    response.cookies.set('qard-recovery', '', {
      path: '/reset-password',
      maxAge: 0,
    });
  return response;
}
