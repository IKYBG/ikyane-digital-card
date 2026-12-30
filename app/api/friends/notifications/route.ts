import { z } from 'zod';
import { hasValidOrigin } from '@/lib/security/origin';
import { pushConfigured } from '@/lib/server/friend-push';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { allowRequest } from '@/lib/security/rate-limit';

const registration = z.union([
  z.strictObject({ action: z.enum(['disable', 'status']) }),
  z.strictObject({
    action: z.literal('enable'),
    token: z.string().regex(/^(?:[0-9a-f]{2}){16,200}$/),
  }),
]);
export async function POST(request: Request) {
  const reply = (status: number, enabled?: boolean) =>
    Response.json(
      { enabled },
      { status, headers: { 'Cache-Control': 'private, no-store' } },
    );
  if (!hasValidOrigin(request)) return reply(403);
  const parsed = registration.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const command = parsed.data;
  if (command.action !== 'disable' && !pushConfigured()) return reply(503);
  try {
    const { data } = await (await createClient()).auth.getClaims();
    const user = data?.claims.sub;
    const session = data?.claims.session_id;
    if (!user || typeof session !== 'string') return reply(401);
    if (
      command.action === 'enable' &&
      !(await allowRequest('friend-push:' + user, 30, 600))
    )
      return reply(429);
    const { data: enabled, error } = await createAdminClient().rpc(
      'qard_push_device',
      {
        p_user: user,
        p_session: session,
        p_action: command.action,
        ...('token' in command ? { p_token: command.token } : {}),
      },
    );
    if (error || typeof enabled !== 'boolean') return reply(503);
    return reply(200, enabled);
  } catch {
    return reply(503);
  }
}
