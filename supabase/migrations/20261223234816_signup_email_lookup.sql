begin;
create schema if not exists qard_private;
revoke all on schema qard_private from public, anon, authenticated;
grant usage on schema qard_private to service_role;

-- Service-only lookup. No public auth.users grants or exposed user records.
create or replace function qard_private.email_exists(p_email text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
begin
  -- This server operation has no end-user uid; require the service claim instead.
  if coalesce(auth.jwt()->>'role', '') <> 'service_role' then
    raise insufficient_privilege;
  end if;
  return exists (
    select 1 from auth.users
    where email = lower(trim(p_email)) and deleted_at is null
      and coalesce(is_anonymous, false) = false
  );
end;
$$;
revoke all on function qard_private.email_exists(text) from public, anon, authenticated;
grant execute on function qard_private.email_exists(text) to service_role;

create or replace function public.qard_email_exists(p_email text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select qard_private.email_exists(p_email); $$;
revoke all on function public.qard_email_exists(text) from public, anon, authenticated;
grant execute on function public.qard_email_exists(text) to service_role;
commit;
