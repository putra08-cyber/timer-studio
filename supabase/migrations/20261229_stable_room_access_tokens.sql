-- Stable access tokens shared across signed-in devices for Timer Studio.
-- Raw tokens are returned only through an owner-checked SECURITY DEFINER RPC.
alter table public.timer_rooms
  add column if not exists display_token text,
  add column if not exists remote_token text;

create or replace function public.get_or_create_timer_room_access_tokens(p_room_id uuid)
returns table(display_token text, remote_token text)
language plpgsql security definer set search_path = public, extensions
as $$
declare v_room public.timer_rooms%rowtype;
declare v_display text;
declare v_remote text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_room from public.timer_rooms
   where id=p_room_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Room not found or not owned'; end if;

  v_display := v_room.display_token;
  v_remote := v_room.remote_token;
  if v_display is null or v_remote is null then
    v_display := encode(gen_random_bytes(32),'hex');
    v_remote := encode(gen_random_bytes(32),'hex');
    update public.timer_rooms
      set display_token=v_display, remote_token=v_remote,
          display_token_hash=encode(digest(v_display,'sha256'),'hex'),
          remote_token_hash=encode(digest(v_remote,'sha256'),'hex'),
          updated_at=now()
      where id=p_room_id;
  end if;
  return query select v_display,v_remote;
end $$;

create or replace function public.set_timer_room_access_tokens(
 p_room_id uuid,p_display_token text,p_remote_token text
) returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_display_token is null or length(p_display_token)<32
    or p_remote_token is null or length(p_remote_token)<32 then
   raise exception 'Invalid access token';
 end if;
 update public.timer_rooms
  set display_token=p_display_token,remote_token=p_remote_token,
      display_token_hash=encode(digest(p_display_token,'sha256'),'hex'),
      remote_token_hash=encode(digest(p_remote_token,'sha256'),'hex'),
      updated_at=now()
  where id=p_room_id and owner_id=auth.uid();
 if not found then raise exception 'Room not found or not owned'; end if;
 return true;
end $$;

create or replace function public.revoke_timer_room_access(p_room_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 update public.timer_rooms
  set display_token=null,remote_token=null,
      display_token_hash=null,remote_token_hash=null,updated_at=now()
  where id=p_room_id and owner_id=auth.uid();
 if not found then raise exception 'Room not found or not owned'; end if;
 return true;
end $$;

revoke all on function public.get_or_create_timer_room_access_tokens(uuid) from public, anon;
grant execute on function public.get_or_create_timer_room_access_tokens(uuid) to authenticated;
