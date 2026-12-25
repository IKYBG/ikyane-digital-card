import { createClient } from '@/lib/supabase/client';

export class ProfileUploadError extends Error {
  constructor(
    message: string,
    public readonly code: 'session' | 'upload' = 'upload',
  ) {
    super(message);
    this.name = 'ProfileUploadError';
  }
}
const expiredSession = () =>
  new ProfileUploadError(
    'Votre session a expiré. Reconnectez-vous, puis sélectionnez à nouveau votre image.',
    'session',
  );

export async function uploadProfileImage(
  bucket: 'avatars' | 'banners',
  image: Blob,
) {
  const supabase = createClient();
  // Refresh through the browser SDK's lock before sending bytes. A cached page
  // can remain visible after its cookie session has expired or been revoked.
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw expiredSession();
  const form = new FormData();
  form.set('bucket', bucket);
  form.set('file', image, 'image');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const send = () =>
      fetch('/api/media', {
        method: 'POST',
        body: form,
        credentials: 'same-origin',
        signal: controller.signal,
      });
    let response = await send();
    if (response.status === 401) {
      // Retry once only: revoked sessions require a real sign-in, never bypass it.
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error || !refreshed.data.session) throw expiredSession();
      response = await send();
      if (response.status === 401) throw expiredSession();
    }
    const result = await response.json().catch(() => null);
    if (!response.ok)
      throw new ProfileUploadError(
        result?.error ?? 'Envoi impossible. Réessayez.',
      );
    if (!result?.url || !result?.path)
      throw new ProfileUploadError('Réponse d’envoi invalide. Réessayez.');
    return result as { url: string; path: string };
  } catch (error) {
    if (controller.signal.aborted)
      throw new ProfileUploadError(
        'L’envoi a pris trop de temps. Réessayez avec une connexion stable.',
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
