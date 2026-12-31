-- Run against an isolated database after all migrations.
begin;
insert into auth.users(id,email) values
 ('abc00000-0000-4000-8000-000000000001','crystal-owner@example.test'),
 ('abc00000-0000-4000-8000-000000000002','crystal-other@example.test');
select set_config('qa.test_profile',(select id::text from public.qard_profiles where user_id='abc00000-0000-4000-8000-000000000001'),true);
update public.qard_profiles set onboarding_completed=true,published=true where user_id='abc00000-0000-4000-8000-000000000001';
set local role service_role;
do $$
declare
 a uuid:='abc00000-0000-4000-8000-000000000001';
 b uuid:='abc00000-0000-4000-8000-000000000002';
 pic uuid:=gen_random_uuid(); hidden uuid:=gen_random_uuid();
 item jsonb:=jsonb_build_object('id',gen_random_uuid(),'photo',pic,'enabled',true);
 draft jsonb:=jsonb_build_object('id',gen_random_uuid(),'photo',hidden,'enabled',false);
begin
 assert public.qard_save_services(a,0,true,jsonb_build_array(item),pic,'thumb','image')=1;
 assert public.qard_save_services(a,0,false,'[]',null,null,null)=-1;
 assert public.qard_save_services(a,1,true,jsonb_build_array(draft,item),hidden,'other','other')=2;
 assert public.qard_service_photo(pic,null,true)='image';
 assert public.qard_service_photo(hidden,null,false) is null;
 assert public.qard_service_photo(hidden,b,true) is null;
 assert public.qard_service_photo(hidden,a,true)='other';
 assert (select items from public.qard_service_listings where items @> jsonb_build_array(item))=jsonb_build_array(item);
 begin
   perform public.qard_save_services(b,0,true,jsonb_build_array(item),null,null,null);
   raise exception 'cross-account photo reuse';
 exception when raise_exception then
   if sqlerrm<>'unknown photo' then raise; end if;
 end;
 assert public.qard_save_services(a,2,false,jsonb_build_array(item),null,null,null)=3;
 assert public.qard_service_photo(pic,b,false) is null;
 assert public.qard_service_photo(hidden,a,true) is null;
 assert public.qard_save_services(a,3,true,jsonb_build_array(item),null,null,null)=4;
 assert not has_table_privilege('authenticated','public.qard_service_catalogs','update');
 assert not has_table_privilege('anon','public.qard_service_photos','select');
 assert not has_function_privilege('authenticated','public.qard_service_photo(uuid,uuid,boolean)','execute');
end $$;
reset role;
select set_config('app.actor','abc00000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.sub','abc00000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ begin
  assert not exists(select 1 from public.qard_service_catalogs where profile_id=current_setting('qa.test_profile')::uuid);
end $$;
reset role;
select set_config('app.actor','abc00000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.sub','abc00000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
  assert exists(select 1 from public.qard_service_catalogs where profile_id=current_setting('qa.test_profile')::uuid);
end $$;
reset role;
update public.qard_profiles set published=false where user_id='abc00000-0000-4000-8000-000000000001';
do $$ declare pic uuid;begin
 select f.id into strict pic from public.qard_service_photos f join public.qard_profiles p on p.id=f.profile_id where p.user_id='abc00000-0000-4000-8000-000000000001';
 assert public.qard_service_photo(pic,null,false) is null;
 delete from public.qard_profiles where user_id='abc00000-0000-4000-8000-000000000001';
 assert not exists(select 1 from public.qard_service_photos where id=pic);
end $$;
rollback;
