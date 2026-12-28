-- Token-based public display and remote access for Timer Studio.
create extension if not exists pgcrypto;

alter table public.timer_rooms
  add column if not exists display_token_hash text,
  add column if not exists remote_token_hash text;

create index if not exists timer_rooms_display_token_hash_idx
  on public.timer_rooms(display_token_hash) where display_token_hash is not null;
create index if not exists timer_rooms_remote_token_hash_idx
  on public.timer_rooms(remote_token_hash) where remote_token_hash is not null;

create or replace function public.set_timer_room_access_tokens(
  p_room_id uuid, p_display_token text, p_remote_token text
) returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_display_token is null or length(p_display_token) < 32
     or p_remote_token is null or length(p_remote_token) < 32 then
    raise exception 'Invalid access token';
  end if;
  update public.timer_rooms
    set display_token_hash = encode(digest(p_display_token, 'sha256'), 'hex'),
        remote_token_hash = encode(digest(p_remote_token, 'sha256'), 'hex'),
        updated_at = now()
    where id = p_room_id and owner_id = auth.uid();
  if not found then raise exception 'Room not found or not owned'; end if;
  return true;
end $$;

create or replace function public.revoke_timer_room_access(p_room_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.timer_rooms set display_token_hash = null, remote_token_hash = null,
    updated_at = now() where id = p_room_id and owner_id = auth.uid();
  if not found then raise exception 'Room not found or not owned'; end if;
  return true;
end $$;

create or replace function public.get_timer_room_display(p_token text)
returns table(id uuid, name text, duration_seconds integer, remaining_seconds integer,
 status text, ends_at timestamptz, color text)
language sql security definer set search_path = public, extensions
as $$
  select r.id,r.name,r.duration_seconds,r.remaining_seconds,r.status,r.ends_at,r.color
  from public.timer_rooms r
  where p_token is not null and r.display_token_hash = encode(digest(p_token,'sha256'),'hex')
$$;

create or replace function public.get_timer_room_remote(p_token text)
returns table(id uuid, name text, duration_seconds integer, remaining_seconds integer,
 status text, ends_at timestamptz, color text)
language sql security definer set search_path = public, extensions
as $$
  select r.id,r.name,r.duration_seconds,r.remaining_seconds,r.status,r.ends_at,r.color
  from public.timer_rooms r
  where p_token is not null and r.remote_token_hash = encode(digest(p_token,'sha256'),'hex')
$$;

create or replace function public.update_timer_room_remote(p_token text, p_patch jsonb)
returns table(id uuid, name text, duration_seconds integer, remaining_seconds integer,
 status text, ends_at timestamptz, color text)
language plpgsql security definer set search_path = public, extensions
as $$
declare v_room public.timer_rooms%rowtype;
declare v_status text;
declare v_remaining integer;
declare v_ends_at timestamptz;
begin
  if p_token is null then raise exception 'Invalid remote token'; end if;
  select * into v_room from public.timer_rooms
   where remote_token_hash = encode(digest(p_token,'sha256'),'hex') for update;
  if not found then raise exception 'Invalid or revoked remote link'; end if;

  v_status := coalesce(p_patch->>'status',v_room.status);
  v_remaining := coalesce((p_patch->>'remaining_seconds')::integer,v_room.remaining_seconds);
  if v_status not in ('ready','running','paused','finished')
     or v_remaining < 0 or v_remaining > 10800 then raise exception 'Invalid timer update'; end if;
  if p_patch ? 'ends_at' then
    v_ends_at := nullif(p_patch->>'ends_at','')::timestamptz;
  else v_ends_at := v_room.ends_at; end if;

  update public.timer_rooms r set status=v_status, remaining_seconds=v_remaining,
    ends_at=v_ends_at, updated_at=now()
   where r.id=v_room.id returning r.* into v_room;

  return query select v_room.id,v_room.name,v_room.duration_seconds,v_room.remaining_seconds,
    v_room.status,v_room.ends_at,v_room.color;
end $$;

revoke all on function public.set_timer_room_access_tokens(uuid,text,text) from public, anon;
revoke all on function public.revoke_timer_room_access(uuid) from public, anon;
revoke all on function public.get_timer_room_display(text) from public;
revoke all on function public.get_timer_room_remote(text) from public;
revoke all on function public.update_timer_room_remote(text,jsonb) from public;

grant execute on function public.set_timer_room_access_tokens(uuid,text,text) to authenticated;
grant execute on function public.revoke_timer_room_access(uuid) to authenticated;
grant execute on function public.get_timer_room_display(text) to anon, authenticated;
grant execute on function public.get_timer_room_remote(text) to anon, authenticated;
grant execute on function public.update_timer_room_remote(text,jsonb) to anon, authenticated;
