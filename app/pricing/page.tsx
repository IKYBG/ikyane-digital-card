import { PricingView } from '@/components/qard/PricingView';
import { createClient } from '@/lib/supabase/server';
export const metadata = { title: 'Tarifs' };
export default async function PricingPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const profile = userId
    ? (
        await supabase
          .from('qard_profiles')
          .select('banner_url,avatar_url,display_name,headline,plan')
          .eq('user_id', userId)
          .maybeSingle()
      ).data
    : null;
  return (
    <PricingView
      signedIn={Boolean(userId)}
      banner={profile?.banner_url}
      plan={profile?.plan}
      name={profile?.display_name}
      headline={profile?.headline}
      avatar={profile?.avatar_url}
    />
  );
}
