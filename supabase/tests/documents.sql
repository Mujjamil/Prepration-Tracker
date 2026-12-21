begin;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000002');
insert into prep_private.members(seat,account,ticket,expires) values
 (1,'10000000-0000-0000-0000-000000000001',gen_random_uuid(),now()+interval '1 hour'),
 (2,'10000000-0000-0000-0000-000000000002',gen_random_uuid(),now()+interval '1 hour');
do $$
declare a uuid; b uuid; msg bigint;
begin
 select ticket into a from prep_private.members where seat=1;
 select ticket into b from prep_private.members where seat=2;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 assert public.prep_document('upload',a,'a.exe','YQ==')->>'status'='invalid';
 assert public.prep_document('upload',a,'a.docx','bad!')->>'status'='invalid';
 assert public.prep_document('upload',a,'a.txt','')->>'status'='invalid';
 assert public.prep_document('upload',a,'a.pdf',repeat('A',6990509))->>'status'='invalid';
 msg := (public.prep_document('upload',a,'book.pdf','YQ==','study')->>'id')::bigint;
 assert msg is not null;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 assert public.prep_document('download',a,document_id=>msg)->>'status'='locked';
 assert public.prep_room('unread')->>'unread'='true';
 assert public.prep_document('documents',b)#>>'{documents,0,name}'='book.pdf';
 assert public.prep_document('documents',b,document_id=>msg)->'documents'='[]'::jsonb;
 assert public.prep_document('download',b,document_id=>msg)->>'content'='YQ==';
 assert public.prep_document('upload',b,'bad.jpg','YQ==')->>'status'='invalid';
 assert public.prep_document('upload',b,'bad.svg','YQ==')->>'status'='invalid';
 msg := (public.prep_document('upload',b,'Notes.PNG','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','Diagram')->>'id')::bigint;
 assert msg is not null;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 assert public.prep_document('download',a,document_id=>msg)->>'content' like 'iVBORw0KGgo%';
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 assert public.prep_document('upload',b,'bad.mp3','YQ==')->>'status'='invalid';
 assert public.prep_document('upload',b,'bad.wav','QUJDREVGR0hJSktM')->>'status'='invalid';
 msg := (public.prep_document('upload',b,'study.WAV','UklGRiQAAABXQVZF')->>'id')::bigint;
 assert msg is not null;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 assert public.prep_document('download',a,document_id=>msg)->>'content'='UklGRiQAAABXQVZF';
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 perform public.prep_room('lock',token=>b);
 assert public.prep_document('download',b,document_id=>msg)->>'status'='locked';
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
 assert public.prep_document('documents',a)->>'status'='locked';
end $$;
rollback;
