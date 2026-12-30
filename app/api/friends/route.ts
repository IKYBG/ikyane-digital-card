import { after } from 'next/server';
import { pushConfigured, sendInvitation } from '@/lib/server/friend-push';
import { hasValidOrigin, reportServerError } from '@/lib/server/observability';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getPublicQard } from '@/lib/qard/data';
import { friendCommand, friendErrors } from '@/lib/qard/friends';
import { allowRequest } from '@/lib/security/rate-limit';

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET() {
  try {
    const client = await createClient();
    const { data } = await client.auth.getClaims();
    const user = data?.claims.sub;
    if (!user) return reply({ error: 'Session expirée.' }, 401);
    const { data: ids, error } = await createAdminClient().rpc(
      'qard_pending_invitations',
      { p_user: user },
    );
    if (error || !ids) throw new Error('Inbox unavailable');
    return reply({ ids });
  } catch {
    return reply({ error: 'Invitations indisponibles.' }, 503);
  }
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return reply({ error: 'Origine invalide.' }, 403);
  const input = friendCommand.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return reply(
      { error: 'Indiquez un @identifiant ou un lien Qard valide.' },
      400,
    );
  const command = input.data;
  try {
    const client = await createClient();
    const { data } = await client.auth.getClaims();
    const user = data?.claims.sub;
    if (!user)
      return reply({ error: 'Votre session a expiré. Reconnectez-vous.' }, 401);
    if (
      command.action === 'invite' &&
      !(await allowRequest('friends:' + user, 10, 600))
    )
      return reply(
        {
          error:
            'Limite de 10 tentatives en 10 minutes atteinte. Réessayez dans 10 minutes.',
        },
        429,
      );
    const { data: result, error } = await createAdminClient().rpc(
      'qard_friends',
      {
        p_user: user,
        p_action: command.action,
        ...('slug' in command ? { p_slug: command.slug } : {}),
        ...('id' in command ? { p_id: command.id } : {}),
      },
    );
    if (error || !result) throw error ?? new Error('Empty friends response');
    if ('error' in result)
      return reply(
        { error: friendErrors[result.error], code: result.error },
        409,
      );
    if ('profileId' in result) {
      // Use the ordinary public projection and RLS, even for an accepted friend.
      const card = await getPublicQard(result.slug);
      if (!card?.profile.published || card.profile.id !== result.profileId)
        return reply(
          { error: friendErrors.unavailable, code: 'unavailable' },
          409,
        );
      return reply({ card });
    }
    const { invitation, ...book } = result;
    if (command.action === 'invite' && invitation && pushConfigured()) {
      after(() => sendInvitation(user, invitation));
    }
    return reply(book);
  } catch (error) {
    reportServerError('friends.' + command.action, error);
    return reply(
      {
        error:
          'Amis est momentanément indisponible. Réessayez dans un instant.',
      },
      503,
    );
  }
}
