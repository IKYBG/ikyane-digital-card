-- Private counters used by server-side media and API rate limiting.
create schema if not exists private;

create table if not exists private.qard_rate_limits (
  request_key text primary key,
  request_count integer not null check (request_count > 0),
  resets_at timestamptz not null
);
-- No end-user policies: only service_role can use this private counter.
alter table private.qard_rate_limits enable row level security;
revoke all on private.qard_rate_limits from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert, update on private.qard_rate_limits to service_role;

create or replace function public.qard_allow_request(
  p_key text, p_limit integer, p_window integer default 60
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_time_at timestamptz := clock_timestamp();
  resulting_count integer;
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 256
     or p_limit is null or p_limit < 1 or p_limit > 100000
     or p_window is null or p_window < 1 or p_window > 86400 then
    return false;
  end if;
  insert into private.qard_rate_limits as counter
    (request_key, request_count, resets_at)
  values (p_key, 1, current_time_at + make_interval(secs => p_window))
  on conflict (request_key) do update set
    request_count = case when counter.resets_at <= current_time_at
      then 1 else least(counter.request_count + 1, p_limit + 1) end,
    resets_at = case when counter.resets_at <= current_time_at
      then excluded.resets_at else counter.resets_at end
  returning request_count into resulting_count;
  return resulting_count <= p_limit;
end;
$$;
revoke all on function public.qard_allow_request(text, integer, integer) from public, anon, authenticated;
grant execute on function public.qard_allow_request(text, integer, integer) to service_role;
