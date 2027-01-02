export type SocialProvider = 'apple' | 'google';

// Keep the email form available even when Auth settings can't be reached.
export async function getProviders(signup = false): Promise<SocialProvider[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const res = await fetch(new URL('/auth/v1/settings', url), {
      headers: { apikey: key },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return [];
    const settings = await res.json();
    if (signup && settings.disable_signup) return [];
    return (['apple', 'google'] as const).filter(
      (provider) => settings.external?.[provider] === true,
    );
  } catch {
    return [];
  }
}
