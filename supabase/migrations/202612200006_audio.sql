begin;
create or replace function prep_private.prep_document(action text, token uuid, filename text default null,
  content text default null, message text default '', document_id bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  raw_file bytea;
  new_id bigint;
  header text;
begin
  perform 1 from prep_private.members m where m.account=me and m.ticket=token and m.expires>now() for update;
  if not found then return '{"status":"locked"}'; end if;
  if action='download' then
    select d.payload into raw_file from prep_private.documents d where d.message_id=document_id;
    if not found then return '{"status":"missing"}'; end if;
    return jsonb_build_object('content',encode(raw_file,'base64'));
  elsif action='documents' then
    return jsonb_build_object('documents',coalesce((
      select jsonb_agg(jsonb_build_object('id',d.message_id,'name',d.filename,'size',d.bytes) order by d.message_id desc)
      from prep_private.documents d where d.message_id>coalesce(document_id,0)
    ),'[]'::jsonb));
  end if;
  if action is distinct from 'upload' or filename is null or length(filename)>180
    or filename !~* '^[^/[:cntrl:]]+[.](pdf|doc|docx|xls|xlsx|ppt|pptx|odt|ods|odp|rtf|txt|md|csv|jpg|jpeg|png|webp|gif|mp3|m4a|wav|aac|ogg|opus|flac)$'
    or position(chr(92) in filename)>0 or filename ~ U&'[\202A-\202E\2066-\2069]'
    or content is null or length(content)>6990508 or length(message)>2000
  then return '{"status":"invalid"}'; end if;
  begin
    raw_file := decode(content,'base64');
  exception when data_exception then return '{"status":"invalid"}';
  end;
  if octet_length(raw_file) not between 1 and 5242880 then return '{"status":"invalid"}'; end if;
  header := encode(substring(raw_file for 12),'hex');
  if (filename ~* '[.](mp3|m4a|wav|aac|ogg|opus|flac)$' and octet_length(raw_file)<12)
    or (filename ~* '[.]mp3$' and header !~ '^(494433|ff(e[23]|f[23ab]))')
    or (filename ~* '[.]m4a$' and header !~ '^.{8}66747970')
    or (filename ~* '[.]wav$' and header !~ '^52494646.{8}57415645')
    or (filename ~* '[.]aac$' and header !~ '^fff[0189]')
    or (filename ~* '[.](ogg|opus)$' and header !~ '^4f676753')
    or (filename ~* '[.]flac$' and header !~ '^664c6143')
  then return '{"status":"invalid"}'; end if;
  if (filename ~* '[.]jpe?g$' and encode(substring(raw_file for 3),'hex')<>'ffd8ff')
    or (filename ~* '[.]png$' and encode(substring(raw_file for 8),'hex')<>'89504e470d0a1a0a')
    or (filename ~* '[.]gif$' and substring(raw_file for 6) not in ('GIF87a'::bytea,'GIF89a'::bytea))
    or (filename ~* '[.]webp$' and (substring(raw_file for 4)<>'RIFF'::bytea or substring(raw_file from 9 for 4)<>'WEBP'::bytea))
  then return '{"status":"invalid"}'; end if;
  -- Serialize the shared quota check and message insert across both seats.
  perform 1 from prep_private.settings for update;
  if (select coalesce(sum(bytes),0) + octet_length(raw_file)>104857600 or count(*)>=1000 from prep_private.documents)
    then return '{"status":"full"}'; end if;
  insert into prep_private.messages(author,body) values(me,coalesce(nullif(btrim(message),''),filename)) returning id into new_id;
  insert into prep_private.documents(message_id,filename,payload) values(new_id,filename,raw_file);
  return jsonb_build_object('id',new_id);
end;
$$;
revoke all on function prep_private.prep_document from public,anon,authenticated;
commit;
