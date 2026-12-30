-- A recipient-only wake-up signal. Neither the graph nor push tokens are
-- published to Realtime. Always read the current invitations after a signal.
create table public.qard_friend_signals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid()
);
alter table public.qard_friend_signals enable row level security;
revoke all on public.qard_friend_signals from public, anon, authenticated;
grant select on public.qard_friend_signals to authenticated;
create policy read_own_signal on public.qard_friend_signals for select
  to authenticated using ((select auth.uid()) = user_id);
alter publication supabase_realtime add table public.qard_friend_signals;

create function private.qard_signal_invitation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if tg_op='INSERT' and new.state='pending' then target := new.recipient;
  elsif tg_op<>'INSERT' and old.state='pending' then target := old.recipient;
  else return null;
  end if;
  insert into public.qard_friend_signals(user_id)
  select p.user_id from public.qard_profiles p join auth.users u on u.id=p.user_id where p.id=target
  on conflict(user_id) do update set revision=gen_random_uuid();
  return null;
end;
$$;
revoke all on function private.qard_signal_invitation() from public,anon,authenticated;
create trigger qard_invitation_changed after insert or update or delete on private.qard_friendships
  for each row execute function private.qard_signal_invitation();

create function public.qard_pending_invitations(p_user uuid) returns uuid[]
language sql stable security invoker set search_path = '' as $$
  select array(select f.id from private.qard_friendships f
    join public.qard_profiles p on p.id=f.recipient
    where p.user_id=p_user and f.state='pending' order by f.created_at desc,f.id);
$$;

-- A device belongs to one login. Revoking the session removes the subscription.
create table private.qard_push_devices (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique check (token ~ '^([a-f0-9]{2}){16,200}$')
);
create index qard_push_recipient on private.qard_push_devices(user_id);
alter table private.qard_push_devices enable row level security;
revoke all on private.qard_push_devices from public,anon,authenticated;
grant select,insert,update,delete on private.qard_push_devices to service_role;

create function public.qard_push_device(p_user uuid,p_session uuid,p_action text,p_token text default null)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_action='enable' then
    delete from private.qard_push_devices where token=p_token and session_id<>p_session;
    insert into private.qard_push_devices(session_id,user_id,token) values(p_session,p_user,p_token)
      on conflict(session_id) do update set token=excluded.token
        where private.qard_push_devices.user_id=p_user;
  elsif p_action='disable' then
    delete from private.qard_push_devices where session_id=p_session and user_id=p_user;
  elsif p_action='expired' then
    delete from private.qard_push_devices where session_id=p_session and user_id=p_user and token=p_token;
  end if;
  return exists(select from private.qard_push_devices where session_id=p_session and user_id=p_user);
end;
$$;

-- Dispatch only for this exact, still pending invitation from the verified sender.
create function public.qard_invite_devices(p_user uuid,p_invite uuid)
returns table(session_id uuid,user_id uuid,token text)
language sql stable security invoker set search_path = '' as $$
  select d.session_id,d.user_id,d.token from private.qard_friendships f
    join public.qard_profiles sender on sender.id=f.sender
    join public.qard_profiles recipient on recipient.id=f.recipient
    join private.qard_push_devices d on d.user_id=recipient.user_id
    where f.id=p_invite and sender.user_id=p_user and f.state='pending'
      and sender.published and recipient.published;
$$;
revoke all on function public.qard_pending_invitations(uuid),public.qard_push_device(uuid,uuid,text,text),
  public.qard_invite_devices(uuid,uuid) from public,anon,authenticated;
grant execute on function public.qard_pending_invitations(uuid),public.qard_push_device(uuid,uuid,text,text),
  public.qard_invite_devices(uuid,uuid) to service_role;

-- Return the committed invitation ID to the server even when using a slug alias.
create or replace function public.qard_friends(p_user uuid, p_action text, p_id uuid default null, p_slug text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  me uuid;
  is_live boolean;
  peer uuid;
  invitation uuid;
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
    insert into private.qard_friendships(sender,recipient) values (me,peer) on conflict do nothing returning id into invitation;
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
  if invitation is not null then
    result := result || jsonb_build_object('invitation',invitation);
  end if;
  return result;
end;
$$;
