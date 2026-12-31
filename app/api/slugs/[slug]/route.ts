import { createAdminClient } from '@/lib/supabase/admin';
import { slugSchema } from '@/lib/qard/validation';

export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const parsed = slugSchema.safeParse((await params).slug);
  if (!parsed.success)
    return Response.json(
      { available: false, error: parsed.error.issues[0].message },
      { status: 400 },
    );
  try {
    const admin = createAdminClient();
    const { data: available, error } = await admin.rpc('qard_address_free', {
      p_slug: parsed.data,
    });
    if (error || typeof available !== 'boolean')
      throw error ?? new Error('Missing slug result');
    return Response.json(
      { available },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json(
      { available: false, error: 'Vérification indisponible' },
      { status: 503 },
    );
  }
}
