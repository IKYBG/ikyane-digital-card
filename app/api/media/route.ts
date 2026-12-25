import { createClient } from '@/lib/supabase/server';
import { hasValidOrigin, reportServerError } from '@/lib/server/observability';
import { readLimitedBody } from '@/lib/security/request';
import { allowRequest } from '@/lib/security/rate-limit';
import { sanitizeImage } from '@/lib/security/image';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return Response.json({ error: 'Origine invalide' }, { status: 403 });
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user)
      return Response.json({ error: 'Connexion requise' }, { status: 401 });
    if (!(await allowRequest(`media:${user.id}`, 10)))
      return Response.json(
        { error: 'Patientez avant un nouvel envoi.' },
        { status: 429 },
      );
    const bytes = await readLimitedBody(request, 3 * 1024 * 1024 + 16384);
    if (!bytes)
      return Response.json(
        { error: 'Fichier trop volumineux (3 Mo maximum).' },
        { status: 413 },
      );
    const form = await new Request(request.url, {
      method: 'POST',
      headers: { 'content-type': request.headers.get('content-type') ?? '' },
      body: bytes,
    }).formData();
    const bucket = form.get('bucket');
    const file = form.get('file');
    if (
      (bucket !== 'avatars' && bucket !== 'banners') ||
      !(file instanceof File) ||
      file.size > 3 * 1024 * 1024
    )
      return Response.json({ error: 'Image invalide' }, { status: 400 });
    let prepared: Buffer;
    try {
      prepared = await sanitizeImage(
        new Uint8Array(await file.arrayBuffer()),
        bucket,
      );
    } catch {
      return Response.json(
        {
          error:
            'Image invalide ou animation trop longue. GIF : 120 images, 20 s maximum.',
        },
        { status: 400 },
      );
    }
    if (prepared.length > 5 * 1024 * 1024)
      return Response.json(
        { error: 'Animation trop lourde après optimisation.' },
        { status: 413 },
      );
    const path = `${user.id}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, prepared, {
        contentType: 'image/webp',
        cacheControl: '3600',
      });
    if (uploadError) throw uploadError;
    return Response.json({
      path,
      url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl,
    });
  } catch (error) {
    const errorId = reportServerError('media.upload', error);
    return Response.json(
      { error: 'Envoi impossible. Réessayez.', errorId },
      { status: 500 },
    );
  }
}
