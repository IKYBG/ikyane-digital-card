import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasValidOrigin, reportServerError } from '@/lib/server/observability';
import { readLimitedBody } from '@/lib/security/request';
import { allowRequest } from '@/lib/security/rate-limit';
import { servicePhoto } from '@/lib/security/service-image';
import { saveInput } from '@/lib/qard/services';

const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return fail('Origine invalide.', 403);
  try {
    const auth = await createClient();
    const {
      data: { user },
      error,
    } = await auth.auth.getUser();
    if (error || !user)
      return fail('Reconnectez-vous pour enregistrer vos services.', 401);
    if (!(await allowRequest('services:' + user.id, 30)))
      return fail('Patientez quelques instants avant de réessayer.', 429);
    const bytes = await readLimitedBody(request, 3 * 1024 * 1024 + 32768);
    if (!bytes) return fail('Photo trop lourde.', 413);
    const body = await new Request(request.url, {
      method: 'POST',
      headers: { 'content-type': request.headers.get('content-type') ?? '' },
      body: bytes,
    })
      .formData()
      .catch(() => null);
    const raw = body?.get('catalog');
    if (!body || typeof raw !== 'string' || raw.length > 20000)
      return fail('Données manquantes.');
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return fail('Données incorrectes.');
    }
    const input = saveInput.safeParse(payload);
    if (!input.success)
      return fail('Vérifiez le titre et le tarif de chaque service.');
    const { visible, items, revision } = input.data;
    const file = body.get('file');
    const needsPhoto = items.some((s) => s.photo === null);
    if (needsPhoto !== !!file)
      return fail('Choisissez une photo pour ce service.');
    let upload: null | { thumb: string; image: string } = null;
    if (file) {
      if (!(file instanceof File) || file.size > 3 * 1024 * 1024)
        return fail('Choisissez une photo de moins de 3 Mo.');
      try {
        upload = await servicePhoto(new Uint8Array(await file.arrayBuffer()));
      } catch {
        return fail(
          'Impossible de lire cette photo. Essayez un JPEG, PNG ou WebP.',
        );
      }
    }
    const photo = crypto.randomUUID();
    const services = items.map((s) => ({ ...s, photo: s.photo ?? photo }));
    const { data: next, error: err } = await createAdminClient().rpc(
      'qard_save_services',
      {
        p_user: user.id,
        p_revision: revision,
        p_visible: visible,
        p_items: services,
        p_photo: upload ? photo : null,
        p_image: upload?.image ?? null,
        p_thumb: upload?.thumb ?? null,
      },
    );
    if (err) throw err;
    if (next === -1)
      return fail(
        'Les services ont changé sur un autre écran. Rechargez la liste avant de réessayer.',
        409,
      );
    return Response.json(
      { visible, items: services, revision: next },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    reportServerError('services.write', error);
    return fail('Enregistrement impossible. Réessayez.', 500);
  }
}
