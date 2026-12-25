import { hasValidOrigin } from '@/lib/security/origin';
import { allowRequest, analyticsKey } from '@/lib/security/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { signupError } from '@/lib/auth/signup';

function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return reply({ error: 'Origine invalide.' }, 403);
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return reply({ error: 'Format invalide.' }, 415);
  const body = await request.text();
  if (body.length > 1024) return reply({ error: 'Requête trop longue.' }, 413);
  let email: unknown;
  try {
    email = JSON.parse(body)?.email;
  } catch {
    /* Invalid JSON. */
  }
  if (
    typeof email !== 'string' ||
    email.length > 254 ||
    signupError(0, { email, password: '', confirmation: '' })
  )
    return reply({ error: 'Adresse invalide.' }, 400);
  try {
    // Shared database buckets across server instances. Never log the email.
    const key = analyticsKey(request);
    if (!(await allowRequest(`signup-email:${key}`, 8, 900)))
      return reply({ error: 'Trop de vérifications.' }, 429);
    const { data, error } = await createAdminClient()
      .rpc('qard_email_exists', { p_email: email.trim().toLowerCase() })
      .abortSignal(AbortSignal.timeout(5000));
    if (error || typeof data !== 'boolean')
      throw new Error('Email lookup unavailable');
    return reply({ exists: data });
  } catch {
    return reply({ error: 'Vérification indisponible.' }, 503);
  }
}
