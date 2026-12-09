begin;

create schema if not exists tracker_private;
revoke all on schema tracker_private from public, anon, authenticated;
grant usage on schema tracker_private to anon, authenticated;

create table public.trackers (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body jsonb not null check (
    jsonb_typeof(body) = 'object' and body ?& array['title','phases'] and
    jsonb_typeof(body->'title') = 'string' and jsonb_typeof(body->'phases') = 'array'
  ),
  version integer not null default 1,
  share_token uuid unique,
  copied_from_token uuid,
  created_at timestamptz not null default now()
);
create index trackers_owner_created on public.trackers(owner_id, created_at);

alter table public.trackers enable row level security;
create policy "Owners manage their trackers" on public.trackers
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke all on public.trackers from public, anon, authenticated;
grant select, delete on public.trackers to authenticated;
grant insert(id, body), update(body, share_token) on public.trackers to authenticated;

create function tracker_private.bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;
create trigger tracker_content_version before update of body on public.trackers
  for each row execute function tracker_private.bump_version();

-- The public representation is constructed from an allowlist at every level.
-- WITH ORDINALITY preserves document order, including repeated topic names.
create function tracker_private.template_body(source jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('title',source->>'title','phases', coalesce((
    select jsonb_agg(jsonb_build_object('title',p->>'title','sections',coalesce((
      select jsonb_agg(jsonb_build_object('title',s->>'title','topics',coalesce((
        select jsonb_agg(jsonb_build_object(
          'number',coalesce(t->>'number',''), 'title',t->>'title', 'starred',t->'starred' = 'true'::jsonb
        ) order by tn) from jsonb_array_elements(s->'topics') with ordinality topics(t,tn)
      ),'[]'::jsonb)) order by sn)
      from jsonb_array_elements(p->'sections') with ordinality sections(s,sn)
    ),'[]'::jsonb)) order by pn)
    from jsonb_array_elements(source->'phases') with ordinality phases(p,pn)
  ),'[]'::jsonb))
$$;

create function public.share_tracker(tracker_id uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare token uuid;
begin
  update public.trackers set share_token = coalesce(share_token, gen_random_uuid())
    where id = tracker_id returning share_token into strict token;
  return token;
end;
$$;

create function tracker_private.preview_template(link_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select tracker_private.template_body(body) from public.trackers
  where share_token = link_token
$$;
create function public.preview_template(link_token uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select tracker_private.preview_template(link_token)
$$;

create function tracker_private.copy_template(link_token uuid, copy_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid := auth.uid();
  template jsonb;
  copied public.trackers%rowtype;
begin
  if recipient is null then raise exception 'Sign in to copy this tracker'; end if;
  -- Serialize a copy with revocation and deletion of its source.
  select tracker_private.template_body(body) into template from public.trackers
    where share_token = link_token for share;
  if template is null then raise exception 'This template link is unavailable'; end if;
  insert into public.trackers(id, owner_id, body, copied_from_token)
    values(copy_id, recipient, template, link_token)
    on conflict (id) do nothing;
  select * into strict copied from public.trackers
    where id = copy_id and owner_id = recipient and copied_from_token = link_token;
  return jsonb_build_object('id',copied.id,'body',copied.body,'version',copied.version);
end;
$$;
create function public.copy_template(link_token uuid, copy_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  select tracker_private.copy_template(link_token, copy_id)
$$;

revoke all on all functions in schema tracker_private from public, anon, authenticated;
revoke all on function public.preview_template(uuid), public.copy_template(uuid,uuid),
  public.share_tracker(uuid) from public, anon, authenticated;
grant execute on function public.preview_template(uuid), tracker_private.preview_template(uuid)
  to anon, authenticated;
grant execute on function public.copy_template(uuid,uuid), tracker_private.copy_template(uuid,uuid),
  public.share_tracker(uuid) to authenticated;

commit;
