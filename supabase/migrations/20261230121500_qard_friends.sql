-- Never expose the social graph through the public profile or its embeds.
create table private.qard_friendships (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.qard_profiles(id) on delete cascade,
  recipient uuid not null references public.qard_profiles(id) on delete cascade,
  state text not null default 'pending' check (state in ('pending','accepted','blocked')),
  created_at timestamptz not null default now(),
  check (sender <> recipient)
);
create unique index qard_one_pair on private.qard_friendships
  (least(sender,recipient), greatest(sender,recipient));
create index qard_by_sender on private.qard_friendships(sender);
create index qard_by_recipient on private.qard_friendships(recipient);

-- Absence means no consent. Visibility is independent in each direction.
create table private.qard_friend_sharing (
  profile_id uuid primary key references public.qard_profiles(id) on delete cascade
);
alter table private.qard_friendships enable row level security;
alter table private.qard_friend_sharing enable row level security;
revoke all on private.qard_friendships, private.qard_friend_sharing from public, anon, authenticated;
grant select,insert,update,delete on private.qard_friendships to service_role;
grant select,insert,delete on private.qard_friend_sharing to service_role;

-- Only the server supplies the verified session subject. Actions on existing
-- relations use an opaque invitation ID, never a caller-selected profile ID.
create function public.qard_friends(p_user uuid, p_action text, p_id uuid default null, p_slug text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  me uuid;
  is_live boolean;
  peer uuid;
  result jsonb;
begin
  select id,published into me,is_live from public.qard_profiles where user_id=p_user;
  if me is null then return '{"error":"profile"}'; end if;

  case p_action
  when 'card' then
    select jsonb_build_object('slug',p.slug,'profileId',p.id) into result
    from private.qard_friendships f
    join public.qard_profiles p on p.id=case when f.sender=me then f.recipient else f.sender end
    join private.qard_friend_sharing s on s.profile_id=p.id
    where f.id=p_id and me in (f.sender,f.recipient) and f.state='accepted' and p.published;
    return coalesce(result,'{"error":"unavailable"}'::jsonb);
  when 'invite' then
    if not is_live then return '{"error":"hidden"}'; end if;
    select id into peer from public.qard_profiles where slug=p_slug and published;
    if peer is null then
      select p.id into peer from public.qard_slug_aliases a join public.qard_profiles p on p.id=a.profile_id
      where a.slug=p_slug and p.published;
    end if;
    if peer is null then return '{"error":"missing"}'; end if;
    if peer=me then return '{"error":"self"}'; end if;
    insert into private.qard_friendships(sender,recipient) values (me,peer) on conflict do nothing;
    if not found then
      if exists(select from private.qard_friendships where state='blocked'
        and least(sender,recipient)=least(me,peer) and greatest(sender,recipient)=greatest(me,peer))
        then return '{"error":"missing"}'; end if;
      return '{"error":"exists"}';
    end if;
  when 'accept' then
    if not is_live then return '{"error":"hidden"}'; end if;
    update private.qard_friendships f set state='accepted'
    where f.id=p_id and f.recipient=me and f.state='pending'
      and exists(select from public.qard_profiles where id=f.sender and published);
    if not found then return '{"error":"stale"}'; end if;
  when 'cancel','decline','remove','unblock' then
    delete from private.qard_friendships where id=p_id and (
      (p_action='cancel' and sender=me and state='pending') or
      (p_action='decline' and recipient=me and state='pending') or
      (p_action='remove' and me in (sender,recipient) and state='accepted') or
      (p_action='unblock' and sender=me and state='blocked'));
    if not found then return '{"error":"stale"}'; end if;
  when 'block' then
    -- Block owner is always sender. The other party cannot clear the block.
    update private.qard_friendships set state='blocked',sender=me,
      recipient=case when sender=me then recipient else sender end
    where id=p_id and me in (sender,recipient) and state<>'blocked';
    if not found then return '{"error":"stale"}'; end if;
  when 'enable' then
    if not is_live then return '{"error":"hidden"}'; end if;
    insert into private.qard_friend_sharing values(me) on conflict do nothing;
  when 'disable' then
    delete from private.qard_friend_sharing where profile_id=me;
  when 'list' then null;
  else return '{"error":"invalid"}';
  end case;

  select jsonb_build_object(
    'sharing', exists(select from private.qard_friend_sharing where profile_id=me),
    'published',is_live,
    'people',coalesce(jsonb_agg(jsonb_build_object(
      'id',f.id,
      'status',case when f.state<>'pending' then f.state when f.sender=me then 'sent' else 'received' end,
      'name',case when p.published then p.display_name end,
      'avatar',case when p.published then p.avatar_url end,
      'slug',case when p.published then p.slug end,
      'available',f.state='accepted' and p.published and s.profile_id is not null
    ) order by f.created_at desc, f.id),'[]'::jsonb)
  ) into result
  from private.qard_friendships f
  join public.qard_profiles p on p.id=case when f.sender=me then f.recipient else f.sender end
  left join private.qard_friend_sharing s on s.profile_id=p.id
  where f.sender=me or (f.recipient=me and f.state<>'blocked');
  return result;
end;
$$;
revoke all on function public.qard_friends(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.qard_friends(uuid,text,uuid,text) to service_role;
