import { readSmallJson } from '@/lib/security/request';
import { hasValidOrigin, reportServerError } from '@/lib/server/observability';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

async function eraseMedia(
  admin: ReturnType<typeof createAdminClient>,
  bucket: 'avatars' | 'banners',
  userId: string,
) {
  const storage = admin.storage.from(bucket);
  const folders = [userId];
  const batchSize = 100;
  while (folders.length) {
    const folder = folders.pop()!;
    const paths: string[] = [];
    // Finish listing this folder before deleting anything. Otherwise pagination
    // can skip files when the remaining entries shift to an earlier page.
    for (let offset = 0; ; offset += batchSize) {
      const { data: entries, error } = await storage.list(folder, {
        offset,
        limit: batchSize,
        sortBy: { column: 'name', order: 'asc' },
      });
      if (error || !entries) throw error ?? new Error('Missing media listing');
      for (const { id, name } of entries) {
        if (!name || name === '.' || name === '..' || /[/\\]/.test(name))
          throw new Error('Unexpected media path');
        const path = `${folder}/${name}`;
        // Supabase returns a virtual folder as a row without an object ID.
        if (id) paths.push(path);
        else folders.push(path);
      }
      if (entries.length < batchSize) break;
    }
    for (let i = 0; i < paths.length; i += batchSize) {
      const { error } = await storage.remove(paths.slice(i, i + batchSize));
      if (error) throw error;
    }
  }
}

export async function DELETE(request: Request) {
  if (!hasValidOrigin(request))
    return Response.json({ error: 'Origine invalide' }, { status: 403 });
  const body = (await readSmallJson(request)) as {
    confirmation?: unknown;
  } | null;
  if (body?.confirmation !== 'SUPPRIMER')
    return Response.json({ error: 'Confirmation requise' }, { status: 400 });

  let queued = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user)
      return Response.json({ error: 'Non autorisé' }, { status: 401 });
    const { data: signed, error: claimsError } =
      await supabase.auth.getClaims();
    const sessionId = signed?.claims?.session_id;
    if (claimsError || !sessionId || signed?.claims?.sub !== data.user.id)
      return Response.json({ error: 'Reconnexion requise' }, { status: 403 });
    const dedicated = process.env.QARD_DEDICATED_AUTH === 'true';
    const blocked = () =>
      Response.json(
        { error: 'Suppression temporairement indisponible.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    if (!dedicated) return blocked();
    const admin = createAdminClient();
    const { data: state, error: guardError } = await admin.rpc(
      'qard_begin_erasure',
      { p_user: data.user.id, p_session: sessionId, p_dedicated: dedicated },
    );
    if (guardError) throw guardError;
    if (state === 'reauth')
      return Response.json({ error: 'Reconnexion requise' }, { status: 403 });
    if (state !== 'ready') return blocked();
    queued = true;
    const buckets = ['avatars', 'banners'] as const;
    for (const bucket of buckets) await eraseMedia(admin, bucket, data.user.id);
    // Keep the queued request and Auth identity if any file or folder remains.
    for (const bucket of buckets) {
      const { data: remaining, error } = await admin.storage
        .from(bucket)
        .list(data.user.id, { limit: 1 });
      if (error || remaining?.length !== 0)
        throw error ?? new Error('Media cleanup incomplete');
    }
    const { error: deleteError } = await admin.auth.admin.deleteUser(
      data.user.id,
    );
    if (deleteError) throw deleteError;
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return new Response(null, { status: 204 });
  } catch {
    // Storage errors may include a private object path. Log only the failure stage.
    const errorId = reportServerError(
      'account.delete',
      queued ? 'cleanup' : 'preflight',
    );
    if (queued)
      return Response.json({ pending: true, errorId }, { status: 202 });
    return Response.json(
      { error: 'Suppression impossible', errorId },
      { status: 500 },
    );
  }
}
