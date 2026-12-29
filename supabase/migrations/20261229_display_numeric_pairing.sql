-- One-time numeric pairing codes for public Timer Studio Display devices.
create extension if not exists pgcrypto;

create table if not exists public.timer_display_pair_codes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.timer_rooms(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '3 minutes'),
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists timer_display_pair_codes_owner_room_idx
  on public.timer_display_pair_codes(owner_id, room_id, created_at desc);
alter table public.timer_display_pair_codes enable row level security;
revoke all on public.timer_display_pair_codes from anon, authenticated;

create or replace function public.create_timer_display_pair_code(p_room_id uuid)
returns table(pair_code text, expires_at timestamptz)
language plpgsql security definer set search_path=public,extensions
as $$
declare v_code text; v_token text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.timer_rooms where id=p_room_id and owner_id=auth.uid()) then
   raise exception 'Room not found or not owned';
 end if;
 -- Replace previous active codes for this owner/room; each code is single-use.
 update public.timer_display_pair_codes set redeemed_at=coalesce(redeemed_at,now())
  where room_id=p_room_id and owner_id=auth.uid() and redeemed_at is null;
 v_code := lpad((floor(random()*100000000)::integer)::text,8,'0');
 insert into public.timer_display_pair_codes(room_id,owner_id,code_hash,expires_at)
 values(p_room_id,auth.uid(),encode(digest(v_code,'sha256'),'hex'),now()+interval '3 minutes');
 return query select v_code,now()+interval '3 minutes';
end $$;

create or replace function public.redeem_timer_display_pair_code(p_code text)
returns table(display_token text, room_id uuid)
language plpgsql security definer set search_path=public,extensions
as $$
declare v_pair public.timer_display_pair_codes%rowtype; v_token text;
begin
 if p_code is null or p_code !~ '^[0-9]{8} then raise exception 'Kode pairing tidak valid'; end if;
 select * into v_pair from public.timer_display_pair_codes
  where code_hash=encode(digest(p_code,'sha256'),'hex')
    and redeemed_at is null and expires_at>now()
  for update;
 if not found then raise exception 'Kode salah, kedaluwarsa, atau sudah digunakan'; end if;
 update public.timer_display_pair_codes set redeemed_at=now() where id=v_pair.id;
 select display_token into v_token from public.timer_rooms
  where id=v_pair.room_id and owner_id=v_pair.owner_id;
 if v_token is null then raise exception 'Display token tidak tersedia'; end if;
 return query select v_token,v_pair.room_id;
end $$;

revoke all on function public.create_timer_display_pair_code(uuid) from public,anon;
revoke all on function public.redeem_timer_display_pair_code(text) from public;
grant execute on function public.create_timer_display_pair_code(uuid) to authenticated;
grant execute on function public.redeem_timer_display_pair_code(text) to anon,authenticated;
 then raise exception 'Kode pairing tidak valid'; end if;
 select * into v_pair from public.timer_display_pair_codes
  where code_hash=encode(digest(p_code,'sha256'),'hex')
    and redeemed_at is null and expires_at>now()
  for update;
 if not found then raise exception 'Kode salah, kedaluwarsa, atau sudah digunakan'; end if;
 update public.timer_display_pair_codes set redeemed_at=now() where id=v_pair.id;
 select display_token into v_token from public.timer_rooms
  where id=v_pair.room_id and owner_id=v_pair.owner_id;
 if v_token is null then raise exception 'Display token tidak tersedia'; end if;
 return query select v_token,v_pair.room_id;
end $$;

revoke all on function public.create_timer_display_pair_code(uuid) from public,anon;
revoke all on function public.redeem_timer_display_pair_code(text) from public;
grant execute on function public.create_timer_display_pair_code(uuid) to authenticated;
grant execute on function public.redeem_timer_display_pair_code(text) to anon,authenticated;
