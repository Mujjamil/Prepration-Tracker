begin;
-- Guard against unqualified writes rejected by the Supabase API's safeupdate module.
do $$
declare body text;
begin
  for body in select prosrc from pg_proc where oid in (
    'public.prep_room(text,text,uuid,text,bigint)'::regprocedure,
    'prep_private.expire_chat()'::regprocedure
  ) loop
    assert not exists (
      select from regexp_split_to_table(body, ';') stmt
      where stmt ~* '(delete from|update) prep_private[.]' and stmt !~* ' where '
    ), 'Unscoped chat history write';
  end loop;
end $$;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000002');
insert into prep_private.members(seat,account,ticket,expires) values
 (1,'10000000-0000-0000-0000-000000000001',gen_random_uuid(),now()+interval '1 hour'),
 (2,'10000000-0000-0000-0000-000000000002',gen_random_uuid(),now()+interval '1 hour');
do $$
declare a uuid; b uuid; old_id bigint; fresh_id bigint; state jsonb;
begin
 select ticket into a from prep_private.members where seat=1;
 select ticket into b from prep_private.members where seat=2;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 old_id:=(public.prep_document('upload',a,'old.txt','YQ==')->>'id')::bigint;
 fresh_id:=(public.prep_document('upload',a,'fresh.txt','Yg==')->>'id')::bigint;
 update prep_private.messages set sent=now()-interval '24 hours' where id=old_id;
 update prep_private.messages set sent=now()-interval '23 hours' where id=fresh_id;
 set local role authenticated;
 assert public.prep_room('clear_now',token=>b)->>'status'='locked';
 assert jsonb_array_length(public.prep_room('sync',token=>a)->'messages')=2;
 state:=public.prep_room('expire_24h',token=>a);
 assert state->>'autoDelete'='true' and jsonb_array_length(state->'messages')=1;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 assert public.prep_room('sync',token=>b)->>'autoDelete'='true';
 assert public.prep_document('download',b,document_id=>old_id)->>'status'='missing';
 assert public.prep_document('download',b,document_id=>fresh_id)->>'content'='Yg==';
 assert public.prep_room('keep',token=>b)->>'autoDelete'='false';
 assert public.prep_room('clear_now',token=>b)->'messages'='[]'::jsonb;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 assert public.prep_room('sync',token=>a)->>'clearVersion'='2';
 assert public.prep_room('sync',token=>a)->>'autoDelete'='false';
 assert public.prep_room('unread')->>'unread'='false';
 assert public.prep_document('documents',a)->'documents'='[]'::jsonb;
 assert public.prep_room('unlock','0000')->>'status'='denied';
end $$;
rollback;
