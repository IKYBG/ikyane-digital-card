import { emptyCatalog, type Service, type Catalog } from './services';
import { publicContacts } from './contacts';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type {
  Appearance,
  Profile,
  QardData,
  SocialLink,
} from '@/types/database';

async function requireUserUncached() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect('/login');
  return {
    supabase,
    userId: data.claims.sub as string,
    email: data.claims.email as string | undefined,
  };
}

export const requireUser = cache(requireUserUncached);

async function getCurrentQardUncached(): Promise<QardData> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from('qard_profiles')
    .select(
      '*, qard_social_links(*), qard_appearance(*), qard_service_catalogs(revision,visible,items)',
    )
    .eq('user_id', userId)
    .single<
      Profile & {
        qard_service_catalogs: Catalog | null;
        qard_social_links: SocialLink[];
        qard_appearance: Appearance | Appearance[] | null;
      }
    >();
  if (error || !data)
    throw new Error(
      'Impossible de charger votre Qard. Réessayez dans un instant.',
    );
  const {
    qard_social_links,
    qard_appearance,
    qard_service_catalogs,
    ...profile
  } = data;
  const appearance = Array.isArray(qard_appearance)
    ? qard_appearance[0]
    : qard_appearance;
  if (!appearance) throw new Error('Apparence Qard introuvable.');
  return {
    profile,
    services: qard_service_catalogs ?? emptyCatalog,
    links: [...(qard_social_links ?? [])].sort(
      (a, b) => a.position - b.position,
    ),
    appearance,
  };
}

export const getCurrentQard = cache(getCurrentQardUncached);

export async function getPublicQard(slug: string): Promise<QardData | null> {
  const supabase = await createClient();
  // RLS is the source of truth here: visitors can only read published cards,
  // while an authenticated owner can also preview their unpublished card.
  const profileFields =
    'id,slug,display_name,first_name,last_name,headline,bio,avatar_url,banner_url,company,job_title,location,email_public,phone_public,website,published,show_branding,created_at,updated_at';
  // One RLS-protected round trip for the profile and both relations. No shared
  // cache: an owner's unpublished preview must never leak to anonymous visitors.
  const selection = `${profileFields},qard_social_links(*),qard_appearance(*),qard_service_listings(items)`;
  type PublicRow = Omit<
    Profile,
    'user_id' | 'plan' | 'onboarding_completed' | 'qr_downloaded_at'
  > & {
    qard_social_links: SocialLink[];
    qard_service_listings?: { items: Service[] } | null;
    qard_appearance: Appearance | Appearance[] | null;
  };
  const initialProfile = await supabase
    .from('qard_profiles')
    .select(selection)
    .eq('slug', slug)
    .maybeSingle<PublicRow>();
  let row = initialProfile.data;
  if (initialProfile.error) throw initialProfile.error;
  if (!row) {
    const { data: alias, error: aliasError } = await supabase
      .from('qard_slug_aliases')
      .select('profile_id')
      .eq('slug', slug)
      .maybeSingle();
    if (aliasError) throw aliasError;
    if (alias) {
      const resolved = await supabase
        .from('qard_profiles')
        .select(selection)
        .eq('id', alias.profile_id)
        .maybeSingle<PublicRow>();
      if (resolved.error) throw resolved.error;
      row = resolved.data;
    }
  }
  if (!row) return null;
  const {
    qard_social_links,
    qard_appearance,
    qard_service_listings,
    ...profile
  } = row;
  const appearance = Array.isArray(qard_appearance)
    ? qard_appearance[0]
    : qard_appearance;
  if (!appearance) return null;
  const publicProfile = {
    ...profile,
    user_id: '',
    plan: 'free',
    onboarding_completed: true,
    qr_downloaded_at: null,
  } satisfies Profile;
  return {
    services: {
      ...emptyCatalog,
      items: qard_service_listings?.items.filter((item) => item.enabled) ?? [],
    },
    // Legacy values are projected into links before leaving the server. Hidden
    // coordinates never reach the public payload or revive through a fallback.
    profile: {
      ...publicProfile,
      email_public: null,
      phone_public: null,
      website: null,
    },
    links: publicContacts(publicProfile, qard_social_links ?? []).sort(
      (a, b) => a.position - b.position,
    ),
    appearance: appearance as Appearance,
  };
}

export const getPublicQardCached = cache(getPublicQard);
