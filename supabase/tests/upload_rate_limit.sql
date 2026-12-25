-- Run against a Supabase test database; all counter changes are rolled back.
begin;
do $$
begin
  if has_function_privilege('anon', 'public.qard_allow_request(text,integer,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.qard_allow_request(text,integer,integer)', 'execute') then
    raise exception 'End users must not execute the server rate limiter';
  end if;
end $$;
set local role service_role;
do $$
declare k text := 'qa-rate-' || gen_random_uuid()::text;
begin
  if public.qard_allow_request(k, 2, 60) is not true then raise exception 'first request rejected'; end if;
  if public.qard_allow_request(k, 2, 60) is not true then raise exception 'second request rejected'; end if;
  if public.qard_allow_request(k, 2, 60) is not false then raise exception 'quota not enforced'; end if;
  update private.qard_rate_limits set resets_at=now()-interval '1 second' where request_key=k;
  if public.qard_allow_request(k, 2, 60) is not true then raise exception 'window did not reset'; end if;
  if public.qard_allow_request(k, 0, 60) is not false then raise exception 'invalid quota accepted'; end if;
end $$;
rollback;
