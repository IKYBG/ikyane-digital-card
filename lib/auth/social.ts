import type { SocialProvider } from './providers';
import { createClient } from '@/lib/supabase/client';

type QardWindow = {
  location: { origin: string; assign: (url: string) => void };
  qardHaptics?: unknown;
  qardSignIn?: (url: string) => Promise<'cancelled' | 'opening'>;
};

export function supportsSocialAuth(host: QardWindow) {
  return (
    typeof host.qardHaptics !== 'function' ||
    typeof host.qardSignIn === 'function'
  );
}

export async function startSocialAuth(
  provider: SocialProvider,
  host: QardWindow,
) {
  if (!supportsSocialAuth(host)) throw Error('Unsupported app version');
  const redirectTo = host.qardSignIn
    ? 'app.myqard.ios://auth/callback'
    : host.location.origin + '/auth/callback?next=/onboarding';
  const { data, error } = await createClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) throw Error('Sign in unavailable');
  const url = new URL(data.url);
  if (
    url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin ||
    url.pathname !== '/auth/v1/authorize' ||
    url.searchParams.get('provider') !== provider ||
    url.searchParams.get('redirect_to') !== redirectTo ||
    !url.searchParams.get('code_challenge')
  )
    throw Error('Invalid sign in URL');
  if (host.qardSignIn) return host.qardSignIn(url.href);
  host.location.assign(url.href);
  return 'opening';
}
