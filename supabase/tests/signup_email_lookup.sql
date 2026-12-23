-- Run as postgres. No accounts created or emails sent; all state is rolled back.
begin;
do $$ begin
  perform set_config('qard.test_email', (select email from auth.users
    where deleted_at is null and email is not null and not is_anonymous limit 1), true);
  assert not has_function_privilege('anon', 'public.qard_email_exists(text)', 'EXECUTE');
  assert not has_function_privilege('authenticated', 'public.qard_email_exists(text)', 'EXECUTE');
  assert not has_schema_privilege('anon', 'qard_private', 'USAGE');
end $$;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$ begin
  assert not public.qard_email_exists('qard-validation-no-account@example.invalid');
  if current_setting('qard.test_email', true) <> '' then
    assert public.qard_email_exists(upper(current_setting('qard.test_email')));
  end if;
end $$;
rollback;
