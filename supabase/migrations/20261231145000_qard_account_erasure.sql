begin;

-- This patch does not change any existing account, archived row or publication.
-- An installation with additional Auth consumers must stop before touching media.
create function private.qard_auth_standalone() returns boolean
language sql stable security definer set search_path='' as $$
  select
    exists (select from pg_catalog.pg_trigger where tgrelid='auth.users'::regclass
      and tgname='on_auth_qard_user_created' and tgtype=5 and tgenabled='O'
      and tgfoid='private.handle_qard_new_user()'::regprocedure)
    and not exists (select from pg_catalog.pg_trigger where tgrelid='auth.users'::regclass
      and not tgisinternal and tgname <> 'on_auth_qard_user_created')
    and not exists (select from auth.oauth_clients)
    and not exists (select from auth.sso_providers)
    and not exists (
      select from pg_catalog.pg_constraint c
      join pg_catalog.pg_class t on t.oid=c.conrelid
      join pg_catalog.pg_namespace n on n.oid=t.relnamespace
      where c.contype='f' and c.confrelid in (
        'auth.users'::regclass,'auth.identities'::regclass,'auth.sessions'::regclass,
        'public.qard_profiles'::regclass,'public.qard_social_links'::regclass)
      and n.nspname not in ('auth','storage')
      and (n.nspname,t.relname) not in (
        ('public','qard_profiles'),('public','qard_subscriptions'),('private','qard_push_devices'),
        ('public','qard_friend_signals'),('public','qard_appearance'),('public','qard_social_links'),
        ('public','qard_analytics_events'),('public','qard_slug_aliases'),('private','qard_friendships'),
        ('private','qard_friend_sharing'),('private','qard_holds'),('private','qard_reports'))
    );
$$;
revoke all on function private.qard_auth_standalone() from public,anon,authenticated;

-- An old printed QR should never be reassigned to a different person.
-- Keep no owner or contact in this list. The lookup is server-only.
create table private.qard_retired_addresses (fingerprint bytea primary key);
alter table private.qard_retired_addresses enable row level security;
revoke all on private.qard_retired_addresses from public,anon,authenticated;
create function public.qard_address_free(p_slug text) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists(select from public.qard_profiles where slug=p_slug)
    and not exists(select from public.qard_slug_aliases where slug=p_slug)
    and not exists(select from private.qard_retired_addresses where fingerprint=sha256(convert_to(p_slug,'UTF8')));
$$;
revoke all on function public.qard_address_free(text) from public,anon,authenticated;
grant execute on function public.qard_address_free(text) to service_role;
create function private.qard_protect_address() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    insert into private.qard_retired_addresses(fingerprint)
      select sha256(convert_to(slug,'UTF8')) from public.qard_slug_aliases where profile_id=old.id
      union select sha256(convert_to(old.slug,'UTF8'))
      on conflict do nothing;
    return old;
  end if;
  if exists(select from private.qard_retired_addresses where fingerprint=sha256(convert_to(new.slug,'UTF8')))
     or exists(select from public.qard_slug_aliases where slug=new.slug and profile_id<>new.id)
  then raise exception 'slug_unavailable'; end if;
  return new;
end $$;
revoke all on function private.qard_protect_address() from public,anon,authenticated;
create trigger qard_protect_address before insert or update of slug or delete on public.qard_profiles
  for each row execute function private.qard_protect_address();

create table private.qard_holds (
  profile_id uuid primary key references public.qard_profiles(id) on delete cascade,
  suspended boolean not null default false,
  erase_requested_at timestamptz
);
alter table private.qard_holds enable row level security;
revoke all on private.qard_holds from public,anon,authenticated;
-- Stale Auth tokens cannot upload new files once their Qard is gone.
create function private.qard_upload_allowed() returns boolean language sql stable security definer
set search_path='' as $$
  select exists (select from public.qard_profiles p where p.user_id=auth.uid() and
    not exists(select from private.qard_holds h where h.profile_id=p.id and
      (h.suspended or h.erase_requested_at is not null)));
$$;
revoke all on function private.qard_upload_allowed() from public,anon;
grant execute on function private.qard_upload_allowed() to authenticated;
create policy qard_require_profile_for_upload on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('avatars','banners') or (select private.qard_upload_allowed()));
create policy qard_require_profile_for_replace on storage.objects as restrictive for update to authenticated
  using (bucket_id not in ('avatars','banners') or (select private.qard_upload_allowed()));

-- Do not allow direct removal of the profile in place of deletion of the account.
revoke delete on public.qard_profiles from anon,authenticated;
create function private.qard_protect_erasure() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists (select from private.qard_holds where profile_id=old.id and erase_requested_at is not null) then
    if tg_op='DELETE' then
      -- Recheck after file cleanup, inside the actual Auth deletion transaction.
      if not private.qard_auth_standalone() or exists (
        select from storage.objects where bucket_id in ('avatars','banners')
        and (owner_id=old.user_id::text or split_part(name,'/',1)=old.user_id::text)
      ) then raise exception 'QARD_ERASURE_INCOMPLETE'; end if;
    elsif new.published or new.slug is distinct from old.slug or new.user_id is distinct from old.user_id then
      raise exception 'QARD_ERASURE_PENDING';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.qard_protect_erasure() from public,anon,authenticated;
create trigger qard_protect_erasure before update or delete on public.qard_profiles
  for each row execute function private.qard_protect_erasure();

-- Only the server may pass the id and session from the verified sign-in.
create function public.qard_begin_erasure(p_user uuid, p_session uuid, p_dedicated boolean)
returns text language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  if p_dedicated is not true or not private.qard_auth_standalone() then return 'blocked'; end if;
  if not exists (
    select from auth.sessions s join auth.users u on u.id=s.user_id
    where s.id=p_session and s.user_id=p_user and s.created_at between now()-interval '30 minutes' and now()
      and (s.not_after is null or s.not_after>now()) and s.oauth_client_id is null
      and u.deleted_at is null and not coalesce(u.is_anonymous,false) and u.email_confirmed_at is not null
  ) then return 'reauth'; end if;
  select id into target from public.qard_profiles where user_id=p_user for update;
  if target is null or exists (
    select from storage.objects where
      (bucket_id in ('avatars','banners') and split_part(name,'/',1)=p_user::text and owner_id is distinct from p_user::text)
      or (owner_id=p_user::text and (bucket_id not in ('avatars','banners') or split_part(name,'/',1)<>p_user::text))
  ) then return 'blocked'; end if;
  insert into private.qard_holds(profile_id,erase_requested_at) values(target,now())
    on conflict(profile_id) do update set erase_requested_at=coalesce(private.qard_holds.erase_requested_at,now());
  update public.qard_profiles set published=false where id=target;
  delete from private.qard_friend_sharing where profile_id=target;
  delete from private.qard_push_devices where user_id=p_user;
  return 'ready';
end $$;
revoke all on function public.qard_begin_erasure(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.qard_begin_erasure(uuid,uuid,boolean) to service_role;
notify pgrst,'reload schema';

commit;
