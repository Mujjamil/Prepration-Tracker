begin;
-- Scope each write for the API role with safeupdate enabled.
create or replace function prep_private.expire_chat() returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from prep_private.settings where auto_delete) then return; end if;
  perform 1 from prep_private.settings where auto_delete for update;
  if not found then return; end if;
  delete from prep_private.messages where sent<=now()-interval '24 hours';
  if found then update prep_private.settings set clear_version=clear_version+1 where auto_delete; end if;
end;
$$;
create or replace function public.prep_room(action text, pin text default null,
 token uuid default null, message text default null, through_id bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  result jsonb;
  locked_version bigint;
begin
  if not exists(select from prep_private.members where account=auth.uid()) then
    return '{"status":"denied"}';
  end if;
  perform 1 from prep_private.settings for update;
  perform prep_private.expire_chat();
  if action in ('clear_now','expire_24h','keep') then
    if not exists(select from prep_private.members where account=auth.uid() and ticket=token and expires>now()) then
      return '{"status":"locked"}';
    end if;
    select clear_version into strict locked_version from prep_private.settings;
    if action='clear_now' then
      delete from prep_private.messages where id <= (select max(id) from prep_private.messages);
      update prep_private.settings set clear_version=clear_version+1 where clear_version=locked_version;
    else
      update prep_private.settings set auto_delete=(action='expire_24h') where clear_version=locked_version;
      perform prep_private.expire_chat();
    end if;
    action:='sync';
  end if;
  result:=prep_private.prep_room(action,pin,token,message,through_id);
  if result ? 'messages' then
    return result || (select jsonb_build_object('autoDelete',auto_delete,'clearVersion',clear_version) from prep_private.settings);
  end if;
  return result;
end;
$$;
commit;
