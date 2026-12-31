import type { Catalog, Service } from '@/lib/qard/services';
export type Profile = {
  id: string;
  user_id: string;
  slug: string;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  company: string | null;
  job_title: string | null;
  location: string | null;
  email_public: string | null;
  phone_public: string | null;
  website: string | null;
  published: boolean;
  show_branding: boolean;
  plan: 'free' | 'pro';
  onboarding_completed: boolean;
  qr_downloaded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SocialLink = {
  id: string;
  profile_id: string;
  platform: string;
  label: string | null;
  url: string;
  username: string | null;
  position: number;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};
export type Appearance = {
  ornament?: string;
  id: string;
  profile_id: string;
  theme: string;
  background_type: 'color' | 'gradient' | 'image';
  background_value: string;
  accent_color: string;
  text_color: string;
  card_opacity: number;
  card_blur: number;
  card_radius: number;
  button_style: string;
  avatar_shape: string;
  font_family: string;
  animation_style: string;
  animation_enabled: boolean;
  show_banner: boolean;
  created_at: string;
  updated_at: string;
};
export type SlugAlias = {
  slug: string;
  profile_id: string;
  created_at: string;
};
export type QardData = {
  services?: Catalog;
  profile: Profile;
  links: SocialLink[];
  appearance: Appearance;
};

export type Database = {
  public: {
    Tables: {
      qard_service_catalogs: {
        Row: Catalog & { profile_id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      qard_service_listings: {
        Row: { profile_id: string; items: Service[] };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      qard_profiles: {
        Row: Profile;
        Insert: Partial<Profile> &
          Pick<Profile, 'user_id' | 'slug' | 'display_name'>;
        Update: Partial<Profile>;
        Relationships: [];
      };
      qard_social_links: {
        Row: SocialLink;
        Insert: Pick<SocialLink, 'profile_id' | 'platform' | 'url'> &
          Partial<
            Pick<SocialLink, 'label' | 'username' | 'position' | 'enabled'>
          > & {
            id?: string;
          };
        Update: Partial<SocialLink>;
        Relationships: [];
      };
      qard_appearance: {
        Row: Appearance;
        Insert: Partial<Appearance> & Pick<Appearance, 'profile_id'>;
        Update: Partial<Appearance>;
        Relationships: [];
      };
      qard_slug_aliases: {
        Row: SlugAlias;
        Insert: Pick<SlugAlias, 'slug' | 'profile_id'> &
          Partial<Pick<SlugAlias, 'created_at'>>;
        Update: never;
        Relationships: [];
      };
      qard_analytics_events: {
        Row: {
          id: number;
          profile_id: string;
          social_link_id: string | null;
          event_type: string;
          referrer: string | null;
          device_type: string | null;
          browser: string | null;
          country: string | null;
          created_at: string;
        };
        Insert: {
          profile_id: string;
          social_link_id?: string | null;
          event_type: string;
          referrer?: string | null;
          device_type?: string | null;
          browser?: string | null;
          country?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      qard_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan: 'free' | 'pro';
          status: string;
          provider: string;
          provider_customer_id: string | null;
          provider_subscription_id: string | null;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      qard_service_photo: {
        Args: { p_photo: string; p_viewer: string | null; p_full: boolean };
        Returns: string | null;
      };
      qard_save_services: {
        Args: {
          p_user: string;
          p_revision: number;
          p_visible: boolean;
          p_items: Service[];
          p_photo: string | null;
          p_thumb: string | null;
          p_image: string | null;
        };
        Returns: number;
      };
      qard_address_free: { Args: { p_slug: string }; Returns: boolean };
      qard_begin_erasure: {
        Args: { p_user: string; p_session: string; p_dedicated: boolean };
        Returns: 'ready' | 'reauth' | 'blocked';
      };
      qard_pending_invitations: {
        Args: { p_user: string };
        Returns: string[];
      };
      qard_push_device: {
        Args: {
          p_user: string;
          p_session: string;
          p_action: string;
          p_token?: string;
        };
        Returns: boolean;
      };
      qard_invite_devices: {
        Args: { p_user: string; p_invite: string };
        Returns: { session_id: string; user_id: string; token: string }[];
      };
      qard_friends: {
        Args: {
          p_user: string;
          p_action: string;
          p_id?: string;
          p_slug?: string;
        };
        Returns: import('@/lib/qard/friends').FriendResult;
      };
      qard_email_exists: {
        Args: { p_email: string };
        Returns: boolean;
      };
      qard_allow_request: {
        Args: { p_key: string; p_limit: number; p_window: number };
        Returns: boolean;
      };
      qard_public_profile: {
        Args: { p_slug: string };
        Returns: Omit<
          Profile,
          'user_id' | 'plan' | 'onboarding_completed' | 'qr_downloaded_at'
        > | null;
      };
      qard_change_slug: {
        Args: { p_user_id: string; p_new_slug: string };
        Returns: string;
      };
      qard_record_analytics: {
        Args: {
          p_key_hash: string;
          p_slug: string;
          p_event_type:
            | 'profile_view'
            | 'link_click'
            | 'contact_download'
            | 'qr_download';
          p_social_link_id?: string | null;
          p_referrer?: string | null;
          p_device_type?: string | null;
          p_browser?: string | null;
          p_country?: string | null;
        };
        Returns: boolean | null;
      };
      qard_delete_expired_analytics: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      qard_analytics_rollup: {
        Args: { p_profile_id: string; p_since: string };
        Returns: Array<{
          event_day: string;
          event_type:
            | 'profile_view'
            | 'link_click'
            | 'contact_download'
            | 'qr_download';
          social_link_id: string | null;
          event_count: number;
        }>;
      };
    };
    Enums: {
      qard_plan: 'free' | 'pro';
      analytics_event_type:
        | 'profile_view'
        | 'link_click'
        | 'contact_download'
        | 'qr_download';
      subscription_status:
        | 'inactive'
        | 'trialing'
        | 'active'
        | 'past_due'
        | 'canceled';
    };
    CompositeTypes: Record<string, never>;
  };
};
