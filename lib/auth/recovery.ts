import { createClient } from '@supabase/supabase-js';

/** Accept a recovery secret only from our mail template or our own Auth server.
 * Never navigate to a pasted URL or trust its redirect_to parameter. */
export function recoveryToken(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.username || url.password) return null;
    const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const fromAuth =
      project &&
      url.origin === new URL(project).origin &&
      url.pathname === '/auth/v1/verify';
    const fromQard =
      (url.origin === 'https://myqard.vercel.app' ||
        (typeof window !== 'undefined' &&
          url.origin === window.location.origin)) &&
      url.pathname === '/reset-password';
    if (!fromAuth && !fromQard) return null;
    const params = fromAuth
      ? url.searchParams
      : new URLSearchParams(url.hash.slice(1));
    if (params.get('type') !== 'recovery') return null;
    const token = params.get(fromAuth ? 'token' : 'token_hash');
    return token && /^[a-zA-Z0-9_-]{32,256}$/.test(token) ? token : null;
  } catch {
    return null;
  }
}

export function recoveryError(error: { code?: string; status?: number }) {
  if (error.code === 'same_password')
    return 'Choisissez un mot de passe différent de l’ancien.';
  if (error.code === 'weak_password')
    return 'Ce mot de passe est trop facile à deviner. Essayez une phrase plus longue et unique.';
  if (error.status === 429)
    return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  return 'La modification n’a pas pu être confirmée. Vérifiez votre connexion et réessayez.';
}

// Keep recovery isolated from any other Qard account open on this device.
// The session exists only for this form and can retry a rejected password.
export function beginRecovery(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Service indisponible.');
  const { auth } = createClient(url, key, {
    auth: {
      storageKey: 'qard-password-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  // With auto-refresh disabled we also don't need the SDK's window listener.
  void auth.initialize().then(() => auth.stopAutoRefresh());
  let verified = false;
  let finished = false;
  return async (password: string) => {
    if (finished) return 'expired';
    if (!verified) {
      const { data, error } = await auth.verifyOtp({
        type: 'recovery',
        token_hash: token,
      });
      if (
        error &&
        (error.status === 429 || !error.status || error.status >= 500)
      )
        return recoveryError(error);
      if (error || !data.session) return 'expired';
      verified = true;
    }
    const { error } = await auth.updateUser({ password });
    if (error) {
      if (
        error.status === 401 ||
        error.code === 'session_not_found' ||
        error.name === 'AuthSessionMissingError'
      )
        return 'expired';
      return recoveryError(error);
    }
    finished = true;
    // The password has been saved already. A failed logout must not report a failed reset.
    void auth.signOut({ scope: 'local' }).catch(() => undefined);
    return 'saved';
  };
}
