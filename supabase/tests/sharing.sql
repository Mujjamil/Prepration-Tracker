-- Run as postgres in a test project's SQL Editor after applying the migration.
-- The transaction uses temporary account IDs and rolls back its changes.
begin;
select set_config('test.account_a', gen_random_uuid()::text, true),
       set_config('test.account_b', gen_random_uuid()::text, true),
       set_config('test.source', gen_random_uuid()::text, true),
       set_config('test.copy', gen_random_uuid()::text, true);
insert into auth.users(id) values
  (current_setting('test.account_a')::uuid), (current_setting('test.account_b')::uuid);

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.account_a'),true);
insert into public.trackers(id,body) values (current_setting('test.source')::uuid,
  '{"title":"Java","lastSection":"private","phases":[{"title":"Foundations","sections":[{"title":"Strings","topics":[{"number":"1.1","title":"String Constant Pool","starred":true,"done":true,"revise":true,"notes":"private note","examples":[{"id":"ex","language":"SQL","code":"SELECT 1"}]}]}]}]}');
select set_config('test.token', public.share_tracker(current_setting('test.source')::uuid)::text, true);

set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare preview jsonb := public.preview_template(current_setting('test.token')::uuid);
begin
  if preview is distinct from
    '{"title":"Java","phases":[{"title":"Foundations","sections":[{"title":"Strings","topics":[{"number":"1.1","title":"String Constant Pool","starred":true}]}]}]}'::jsonb
    then raise exception 'Anonymous preview fields or values differed'; end if;
  begin
    perform id from public.trackers;
    raise exception 'Anonymous table access succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.copy_template(current_setting('test.token')::uuid,gen_random_uuid());
    raise exception 'Anonymous copy succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.account_b'),true);
do $$
declare token uuid := current_setting('test.token')::uuid;
        copy_id uuid := current_setting('test.copy')::uuid;
begin
  if exists(select 1 from public.trackers) then raise exception 'Account B can read A'; end if;
  update public.trackers set share_token = null where id = current_setting('test.source')::uuid;
  if found then raise exception 'Account B can revoke A'; end if;
  perform public.copy_template(token,copy_id);
  perform public.copy_template(token,copy_id);
  if (select count(*) from public.trackers) <> 1 then raise exception 'Copy retry created a duplicate'; end if;
  if (select body from public.trackers where id=copy_id) is distinct from public.preview_template(token)
    then raise exception 'Copied document differs from clean template'; end if;
  update public.trackers set body=jsonb_set(body,'{title}','"B edit"') where id=copy_id;
end;
$$;

select set_config('request.jwt.claim.sub',current_setting('test.account_a'),true);
do $$
begin
  if (select body->>'title' from public.trackers) is distinct from 'Java'
    then raise exception 'Edit to copy altered source'; end if;
  update public.trackers set share_token=null where id=current_setting('test.source')::uuid;
end;
$$;

select set_config('request.jwt.claim.sub',current_setting('test.account_b'),true);
do $$
declare token uuid := current_setting('test.token')::uuid;
begin
  if public.preview_template(token) is not null then raise exception 'Revoked preview worked'; end if;
  begin
    perform public.copy_template(token,gen_random_uuid());
    raise exception 'Revoked copy worked';
  exception when raise_exception then
    if sqlerrm <> 'This template link is unavailable' then raise; end if;
  end;
  if (select body->>'title' from public.trackers where id=current_setting('test.copy')::uuid)
    is distinct from 'B edit' then raise exception 'Copy lost after revocation'; end if;
end;
$$;
rollback;
