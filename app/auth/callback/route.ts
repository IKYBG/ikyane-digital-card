import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

import { safeRedirectPath } from '@/lib/security/redirect';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const requested = url.searchParams.get('next');
  const next = safeRedirectPath(requested);
  if (code) {
    const { data, error } = await (
      await createClient()
    ).auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(new URL(next, url.origin));
      if (next === '/reset-password' && data.user)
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
  return NextResponse.redirect(new URL('/login?error=callback', url.origin));
}
