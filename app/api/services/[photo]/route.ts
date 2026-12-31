import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/server/observability';
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ photo: string }> },
) {
  const { photo } = await params;
  if (!z.uuid().safeParse(photo).success)
    return new Response(null, { status: 404, headers });
  try {
    const { data } = await (await createClient()).auth.getClaims();
    const { data: encoded, error } = await createAdminClient().rpc(
      'qard_service_photo',
      {
        p_photo: photo,
        p_full: new URL(request.url).searchParams.get('full') === '1',
        p_viewer: data?.claims?.sub ?? null,
      },
    );
    if (error) throw error;
    if (!encoded) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(Buffer.from(encoded, 'base64')), {
      headers: { ...headers, 'Content-Type': 'image/webp' },
    });
  } catch (error) {
    reportServerError('services.photo', error);
    return new Response(null, { status: 503, headers });
  }
}
