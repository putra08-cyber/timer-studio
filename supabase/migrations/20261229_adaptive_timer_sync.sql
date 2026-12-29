-- Adaptive synchronization: server-clock sampling and Display-authoritative Pause.
create or replace function public.timer_room_clock(p_token text)
returns bigint
language plpgsql security definer set search_path=public,extensions
as $$
begin
 if p_token is null or not exists (
   select 1 from public.timer_rooms r
   where r.display_token_hash=encode(digest(p_token,'sha256'),'hex')
      or r.remote_token_hash=encode(digest(p_token,'sha256'),'hex')
 ) then raise exception 'Invalid timer access token'; end if;
 return floor(extract(epoch from clock_timestamp())*1000)::bigint;
end $$;

create or replace function public.pause_timer_room_remote(p_token text)
returns table(id uuid,name text,duration_seconds integer,remaining_seconds integer,status text,ends_at timestamptz,color text)
language plpgsql security definer set search_path=public,extensions
as $$
declare v_room public.timer_rooms%rowtype; v_rem integer;
begin
 if p_token is null then raise exception 'Invalid remote token'; end if;
 select * into v_room from public.timer_rooms
 where remote_token_hash=encode(digest(p_token,'sha256'),'hex') for update;
 if not found then raise exception 'Invalid or revoked remote link'; end if;
 if v_room.status='running' and v_room.ends_at is not null then
   v_rem:=greatest(0,least(10800,ceil(extract(epoch from (v_room.ends_at-clock_timestamp())))::integer));
 else v_rem:=greatest(0,v_room.remaining_seconds); end if;
 update public.timer_rooms r set
   status=case when v_rem=0 then 'finished' else 'paused' end,
   remaining_seconds=v_rem,ends_at=null,updated_at=clock_timestamp()
 where r.id=v_room.id returning r.* into v_room;
 return query select v_room.id,v_room.name,v_room.duration_seconds,v_room.remaining_seconds,v_room.status,v_room.ends_at,v_room.color;
end $$;
revoke all on function public.timer_room_clock(text) from public;
revoke all on function public.pause_timer_room_remote(text) from public;
grant execute on function public.timer_room_clock(text) to anon,authenticated;
grant execute on function public.pause_timer_room_remote(text) to anon,authenticated;
