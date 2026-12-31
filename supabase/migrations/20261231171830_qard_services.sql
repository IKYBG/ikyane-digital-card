-- Owner drafts and the public projection are separate. A public profile join
-- must never serialize a hidden title, fee or photo identifier.
create table public.qard_service_catalogs (
  profile_id uuid primary key references public.qard_profiles(id) on delete cascade,
  revision integer not null check (revision > 0),
  visible boolean not null,
  items jsonb not null check (jsonb_array_length(items) <= 12)
);
create table public.qard_service_listings (
  profile_id uuid primary key references public.qard_profiles(id) on delete cascade,
  items jsonb not null check (jsonb_array_length(items) <= 12)
);
-- Private, bounded WebP renditions. No permanent public object URL, orphan
-- uploads or separate cleanup job on profile deletion.
create table public.qard_service_photos (
  id uuid primary key,
  profile_id uuid not null references public.qard_service_catalogs(profile_id) on delete cascade,
  thumb text not null check (length(thumb) between 1 and 65536),
  image text not null check (length(image) between 1 and 262144)
);
create index qard_service_photos_owner on public.qard_service_photos(profile_id);
alter table public.qard_service_catalogs enable row level security;
alter table public.qard_service_listings enable row level security;
alter table public.qard_service_photos enable row level security;
revoke all on public.qard_service_catalogs, public.qard_service_listings, public.qard_service_photos from public, anon, authenticated;
grant select on public.qard_service_catalogs to authenticated;
grant select on public.qard_service_listings to anon, authenticated;
grant select,insert,update,delete on public.qard_service_catalogs, public.qard_service_listings, public.qard_service_photos to service_role;
create policy "Owners read their catalog" on public.qard_service_catalogs for select to authenticated
using (exists(select 1 from public.qard_profiles p where p.id=profile_id and p.user_id=(select auth.uid())));
create policy "Published cards expose their listing" on public.qard_service_listings for select to anon, authenticated
using (exists(select 1 from public.qard_profiles p where p.id=profile_id and p.published));

-- Writes only from the authenticated server route. Compare revisions under
-- the same lock as photo replacement, public projection and cleanup.
create function public.qard_save_services(p_user uuid,p_revision integer,p_visible boolean,p_items jsonb,
  p_photo uuid,p_thumb text,p_image text) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid;
  current_revision integer;
  published_items jsonb;
begin
  select id into strict owner_id from public.qard_profiles where user_id=p_user for update;
  select revision into current_revision from public.qard_service_catalogs where profile_id=owner_id;
  if coalesce(current_revision,0) is distinct from p_revision then return -1; end if;
  if jsonb_array_length(p_items) <> (select count(distinct value->>'id') from jsonb_array_elements(p_items))
  or jsonb_array_length(p_items) <> (select count(distinct value->>'photo') from jsonb_array_elements(p_items)) then
    raise exception 'invalid services';
  end if;
  insert into public.qard_service_catalogs values (owner_id,p_revision+1,p_visible,p_items)
    on conflict(profile_id) do update set revision=excluded.revision, visible=excluded.visible, items=excluded.items;
  if p_photo is not null then
    insert into public.qard_service_photos(id,profile_id,thumb,image) values(p_photo,owner_id,p_thumb,p_image);
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) i
    where not exists(select 1 from public.qard_service_photos f where f.profile_id=owner_id and f.id=(i->>'photo')::uuid)) then
    raise exception 'unknown photo';
  end if;
  delete from public.qard_service_photos f where f.profile_id=owner_id and not exists
    (select 1 from jsonb_array_elements(p_items) i where (i->>'photo')::uuid=f.id);
  select jsonb_agg(item order by position) into published_items
    from jsonb_array_elements(p_items) with ordinality t(item,position)
    where p_visible and item->'enabled'='true'::jsonb;
  if published_items is null then
    delete from public.qard_service_listings where profile_id=owner_id;
  else
    insert into public.qard_service_listings values (owner_id,published_items)
      on conflict(profile_id) do update set items=excluded.items;
  end if;
  return p_revision+1;
end $$;

create function public.qard_service_photo(p_photo uuid,p_viewer uuid,p_full boolean)
returns text language sql stable security invoker set search_path = '' as $$
  select case when p_full then f.image else f.thumb end
    from public.qard_service_photos f join public.qard_profiles p on p.id=f.profile_id
    where f.id=p_photo and (p.user_id=p_viewer or (p.published and exists (
      select 1 from public.qard_service_listings l where l.profile_id=p.id
        and l.items @> jsonb_build_array(jsonb_build_object('photo',p_photo)))));
$$;
revoke all on function public.qard_save_services(uuid,integer,boolean,jsonb,uuid,text,text),public.qard_service_photo(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.qard_save_services(uuid,integer,boolean,jsonb,uuid,text,text),public.qard_service_photo(uuid,uuid,boolean) to service_role;


-- Keep account deletion fail-closed for unknown dependencies. These two new
-- children cascade with their profile. Abort on a different guard definition.
do $check$
begin
 if (select prosrc from pg_catalog.pg_proc where oid='private.qard_auth_standalone()'::regprocedure)
 is distinct from $old$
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
$old$ then raise exception 'account guard changed'; end if;
end $check$;
create or replace function private.qard_auth_standalone() returns boolean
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
        ('public','qard_service_catalogs'),('public','qard_service_listings'),
        ('public','qard_profiles'),('public','qard_subscriptions'),('private','qard_push_devices'),
        ('public','qard_friend_signals'),('public','qard_appearance'),('public','qard_social_links'),
        ('public','qard_analytics_events'),('public','qard_slug_aliases'),('private','qard_friendships'),
        ('private','qard_friend_sharing'),('private','qard_holds'),('private','qard_reports'))
    );
$$;
