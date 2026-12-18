begin;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000002');
insert into prep_private.members(seat,account) values
 (1,'10000000-0000-0000-0000-000000000001'), (2,'10000000-0000-0000-0000-000000000002');
update prep_private.settings set pin_hash=extensions.crypt('1234',extensions.gen_salt('bf',4));
set local role authenticated;
do $$
declare a uuid; b uuid; last_id bigint;
begin
  perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
  assert public.prep_room('unlock','1234')->>'status'='denied';
  perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
  assert public.prep_room('unlock','0000')->>'status'='denied';
  a := (public.prep_room('unlock','1234')->>'token')::uuid;
  assert a is not null;
  last_id := (public.prep_room('send',token=>a,message=>'Study?')#>>'{messages,0,id}')::bigint;
  assert public.prep_room('unread')->>'unread'='false';
  perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
  assert public.prep_room('sync',token=>a)->>'status'='locked';
  assert public.prep_room('unread')->>'unread'='true';
  b := (public.prep_room('unlock','1234')->>'token')::uuid;
  assert public.prep_room('sync',token=>b)#>>'{messages,0,body}'='Study?';
  perform public.prep_room('sync',token=>b,through_id=>last_id);
  assert public.prep_room('unread')->>'unread'='false';
  perform public.prep_room('lock',token=>b);
  assert public.prep_room('sync',token=>b)->>'status'='locked';
  for i in 1..5 loop perform public.prep_room('unlock','x'); end loop;
  assert public.prep_room('unlock','1234')->>'status'='wait';
end $$;
rollback;
