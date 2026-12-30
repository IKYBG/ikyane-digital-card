-- Run on an isolated local database with the Qard migrations. No real accounts.
begin;
do $$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
  slug_a text:='a'||substr(md5(a::text),1,16);
  slug_b text:='b'||substr(md5(b::text),1,16);
  edge uuid;
  device uuid:=gen_random_uuid();
begin
  assert not has_function_privilege('authenticated','public.qard_friends(uuid,text,uuid,text)','execute');
  assert not has_function_privilege('anon','public.qard_friends(uuid,text,uuid,text)','execute');
  assert not has_table_privilege('authenticated','private.qard_friendships','select');
  insert into auth.users(id,email) values (a,slug_a||'@example.invalid'),(b,slug_b||'@example.invalid'),(outsider,outsider::text||'@example.invalid');
  insert into public.qard_profiles(user_id,slug,display_name,published)
  values (a,slug_a,'A',true),(b,slug_b,'B',true),(outsider,'c'||substr(md5(outsider::text),1,16),'C',true)
  on conflict(user_id) do update set slug=excluded.slug,published=true;
  assert public.qard_friends(a,'invite',null,slug_a)->>'error'='self';
  edge:=(public.qard_friends(a,'invite',null,slug_b)#>>'{people,0,id}')::uuid;
  assert public.qard_pending_invitations(b)=array[edge];
  assert cardinality(public.qard_pending_invitations(outsider))=0;
  assert not has_table_privilege('authenticated','private.qard_push_devices','select');
  assert not has_function_privilege('authenticated','public.qard_invite_devices(uuid,uuid)','execute');
  assert not has_function_privilege('authenticated','public.qard_pending_invitations(uuid)','execute');
  assert exists(select from public.qard_friend_signals where user_id=b);
  insert into auth.sessions(id,user_id) values(device,b);
  assert public.qard_push_device(b,device,'enable',repeat('ab',32));
  assert not exists(select from public.qard_invite_devices(outsider,edge));
  assert exists(select from public.qard_invite_devices(a,edge) where user_id=b);
  assert public.qard_friends(b,'invite',null,slug_a)->>'error'='exists';
  assert public.qard_friends(a,'accept',edge)->>'error'='stale';
  assert public.qard_friends(outsider,'accept',edge)->>'error'='stale';
  assert public.qard_friends(b,'accept',edge)#>>'{people,0,available}'='false';
  assert cardinality(public.qard_pending_invitations(b))=0;
  assert not exists(select from public.qard_invite_devices(a,edge));
  delete from auth.sessions where id=device;
  assert not public.qard_push_device(b,device,'status');
  perform public.qard_friends(a,'enable');
  assert public.qard_friends(b,'card',edge)->>'slug'=slug_a;
  assert public.qard_friends(outsider,'card',edge)->>'error'='unavailable';
  assert public.qard_friends(a,'card',edge)->>'error'='unavailable';
  update public.qard_profiles set published=false where user_id=a;
  assert public.qard_friends(b,'card',edge)->>'error'='unavailable';
  assert public.qard_friends(b,'list')#>>'{people,0,slug}' is null;
  update public.qard_profiles set published=true where user_id=a;
  perform public.qard_friends(a,'disable');
  assert public.qard_friends(b,'card',edge)->>'error'='unavailable';
  perform public.qard_friends(b,'block',edge);
  assert public.qard_friends(a,'unblock',edge)->>'error'='stale';
  assert public.qard_friends(a,'invite',null,slug_b)->>'error'='missing';
  perform public.qard_friends(b,'unblock',edge);
  edge:=(public.qard_friends(a,'invite',null,slug_b)#>>'{people,0,id}')::uuid;
  perform public.qard_friends(a,'cancel',edge);
  assert public.qard_friends(b,'accept',edge)->>'error'='stale';
  edge:=(public.qard_friends(a,'invite',null,slug_b)#>>'{people,0,id}')::uuid;
  perform public.qard_friends(b,'decline',edge);
  assert public.qard_friends(a,'list')->'people'='[]'::jsonb;
  edge:=(public.qard_friends(a,'invite',null,slug_b)#>>'{people,0,id}')::uuid;
  perform public.qard_friends(b,'accept',edge);
  perform public.qard_friends(a,'remove',edge);
  assert public.qard_friends(b,'list')->'people'='[]'::jsonb;
end;
$$;
rollback;
