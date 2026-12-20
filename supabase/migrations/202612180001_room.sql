begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema prep_private;
revoke all on schema prep_private from public, anon, authenticated;

create table prep_private.members (
  seat smallint primary key check (seat in (1,2)),
  account uuid unique not null references auth.users(id) on delete cascade,
  seen bigint not null default 0,
  failures integer not null default 0,
  retry_after timestamptz,
  ticket uuid,
  expires timestamptz
);
create table prep_private.messages (
  id bigint generated always as identity primary key,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  sent timestamptz not null default now()
);
create index on prep_private.messages(author,id);
create table prep_private.settings (pin_hash text not null);
insert into prep_private.settings values ('$2a$10$VxXwaRYcvG85xlQCkTUAGuJjyK.Qu1CEtd4aHMwGGMtrg9gcojOEe');

create function public.prep_room(action text, pin text default null,
  token uuid default null, message text default null, through_id bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  member prep_private.members;
  secret text;
  history jsonb;
begin
  select * into member from prep_private.members where account = me for update;
  if not found then return '{"status":"denied"}'; end if;
  if action = 'unread' then
    return jsonb_build_object('unread',exists(
      select from prep_private.messages where author <> me and id > member.seen
    ));
  elsif action = 'unlock' then
    if member.retry_after > now() then return '{"status":"wait"}'; end if;
    select pin_hash into secret from prep_private.settings;
    if pin is null or pin !~ '^[0-9]{4}$' or extensions.crypt(pin,secret) is distinct from secret then
      update prep_private.members set failures = (failures+1)%5,
        retry_after = case when failures=4 then now()+interval '5 minutes' end
        where account=me;
      return '{"status":"denied"}';
    end if;
    update prep_private.members set ticket=gen_random_uuid(), expires=now()+interval '1 hour',
      failures=0, retry_after=null where account=me returning ticket into token;
    return jsonb_build_object('token',token);
  end if;
  if token is null or member.ticket is distinct from token or member.expires <= now() then
    return '{"status":"locked"}';
  end if;
  if action = 'lock' then
    update prep_private.members set ticket=null, expires=null where account=me;
    return '{}';
  elsif action = 'send' then
    if message is null or message !~ '[^[:space:]]' or length(message)>2000 then
      return '{"status":"invalid"}';
    end if;
    insert into prep_private.messages(author,body) values(me,btrim(message));
  elsif action is distinct from 'sync' then
    return '{"status":"invalid"}';
  end if;
  if through_id > member.seen and exists(select from prep_private.messages where id=through_id) then
    update prep_private.members set seen=through_id where account=me;
  end if;
  select coalesce(jsonb_agg(m order by id),'[]') into history from (
    select id,author=me as mine,body,sent from prep_private.messages order by id desc limit 100
  ) m;
  return jsonb_build_object('messages',history);
end;
$$;
revoke all on function public.prep_room from public, anon, authenticated;
grant execute on function public.prep_room to authenticated;
alter table prep_private.members enable row level security;
alter table prep_private.messages enable row level security;
alter table prep_private.settings enable row level security;
notify pgrst, 'reload schema';
commit;
