import 'server-only';
import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export async function allowRequest(key: string, limit: number, windowSeconds = 60) {
  const { data, error } = await createAdminClient().rpc('qard_allow_request', {
    p_key: key, p_limit: limit, p_window: windowSeconds,
  });
  if (error) throw error;
  return data === true;
}

export function analyticsKey(request: Request) {
  // Vercel overwrites this header. Never trust a client-supplied X-Forwarded-For.
  // Other hosts share a conservative bucket until their trusted proxy is configured.
  const ip = process.env.VERCEL === '1'
    ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
    : 'unknown';
  const salt = process.env.ANALYTICS_RATE_LIMIT_SALT;
  if (!salt) throw new Error('Analytics rate-limit salt is required');
  return createHash('sha256').update(`${ip}:${salt}`).digest('hex');
}
