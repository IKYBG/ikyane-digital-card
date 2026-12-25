import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';

export async function updateSession(request: NextRequest) {
  // Logout must work even when refreshing the old session fails.
  if (request.nextUrl.pathname === '/auth/signout')
    return NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  let data;
  try {
    ({ data } = await supabase.auth.getClaims());
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        context: 'auth.proxy',
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    if (
      request.nextUrl.pathname.startsWith('/dashboard') ||
      request.nextUrl.pathname.startsWith('/onboarding')
    ) {
      const login = new URL('/login', request.url);
      login.searchParams.set('error', 'auth-service');
      return NextResponse.redirect(login);
    }
    return response;
  }
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  if (
    (path.startsWith('/dashboard') || path.startsWith('/onboarding')) &&
    !signedIn
  ) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', path);
    return NextResponse.redirect(login);
  }
  if (
    signedIn &&
    ['/', '/login', '/signup', '/forgot-password'].includes(path)
  ) {
    const redirect = NextResponse.redirect(new URL('/dashboard', request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set('Cache-Control', 'private, no-store');
    return redirect;
  }
  return response;
}
