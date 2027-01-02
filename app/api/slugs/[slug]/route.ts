import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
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
    // The global check also reserves historical QR addresses. Only their
    // authenticated owner can switch back, just as in qard_change_slug.
    let canRestore = false;
    if (!available) {
      const session = await createClient();
      const {
        data: { user },
        error: authError,
      } = await session.auth.getUser();
      if (authError && authError.name !== 'AuthSessionMissingError')
        throw authError;
      if (user) {
        const { data: alias, error: lookupError } = await admin
          .from('qard_slug_aliases')
          .select('profile_id, qard_profiles!inner(id)')
          .eq('slug', parsed.data)
          .eq('qard_profiles.user_id', user.id)
          .maybeSingle();
        if (lookupError) throw lookupError;
        canRestore = Boolean(alias);
      }
    }
    return Response.json(
      { available: available || canRestore },
      { headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } },
    );
  } catch {
    return Response.json(
      { available: false, error: 'Vérification indisponible' },
      { status: 503 },
    );
  }
}
