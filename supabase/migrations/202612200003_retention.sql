begin;
alter table prep_private.settings add column auto_delete boolean not null default false,
  add column clear_version bigint not null default 0;
create index room_sent_idx on prep_private.messages(sent);

-- The existing attachment foreign key cascades deletes from messages.
create function prep_private.expire_chat() returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from prep_private.settings where auto_delete) then return; end if;
  perform 1 from prep_private.settings where auto_delete for update;
  if not found then return; end if;
  delete from prep_private.messages where sent<=now()-interval '24 hours';
  if found then update prep_private.settings set clear_version=clear_version+1; end if;
end;
$$;
revoke all on function prep_private.expire_chat from public,anon,authenticated;

-- Keep the existing membership, PIN, session and file checks behind the public functions.
alter function public.prep_room(text,text,uuid,text,bigint) set schema prep_private;
alter function public.prep_document(text,uuid,text,text,text,bigint) set schema prep_private;
revoke all on function prep_private.prep_room from public,anon,authenticated;
revoke all on function prep_private.prep_document from public,anon,authenticated;

create function public.prep_room(action text, pin text default null,
 token uuid default null, message text default null, through_id bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  result jsonb;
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
    if action='clear_now' then
      delete from prep_private.messages;
      update prep_private.settings set clear_version=clear_version+1;
    else
      update prep_private.settings set auto_delete=(action='expire_24h');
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
create function public.prep_document(action text, token uuid, filename text default null,
 content text default null, message text default '', document_id bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from prep_private.members where account=auth.uid() and ticket=token and expires>now()) then
    return '{"status":"locked"}';
  end if;
  perform 1 from prep_private.settings for update;
  perform prep_private.expire_chat();
  return prep_private.prep_document(action,token,filename,content,message,document_id);
end;
$$;
revoke all on function public.prep_room, public.prep_document from public,anon,authenticated;
grant execute on function public.prep_room, public.prep_document to authenticated;
notify pgrst,'reload schema';
commit;
