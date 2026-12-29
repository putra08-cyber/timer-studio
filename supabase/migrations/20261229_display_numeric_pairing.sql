-- One-time numeric pairing codes for public Timer Studio Display devices.
-- Codes expire after 3 minutes and are redeemed atomically once.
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

-- Throttle anonymous redeem attempts by the forwarding IP fingerprint.
create table if not exists public.timer_display_pair_attempts (
  client_hash text primary key,
  attempt_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.timer_display_pair_attempts enable row level security;
revoke all on public.timer_display_pair_attempts from anon, authenticated;

create or replace function public.create_timer_display_pair_code(p_room_id uuid)
returns table(pair_code text, expires_at timestamptz)
language plpgsql security definer set search_path=public,extensions
as $$
declare v_code text; v_exp timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.timer_rooms where id=p_room_id and owner_id=auth.uid()) then
    raise exception 'Room not found or not owned';
  end if;

  -- Invalidate any previous unredeemed codes for this room.
  update public.timer_display_pair_codes
    set redeemed_at=coalesce(redeemed_at,now())
    where room_id=p_room_id and owner_id=auth.uid() and redeemed_at is null;

  v_code := lpad(((
    ('x' || substr(encode(gen_random_bytes(4),'hex'),1,8))::bit(32)::bigint
  ) % 100000000)::text,8,'0');
  v_exp := now()+interval '3 minutes';

  insert into public.timer_display_pair_codes(room_id,owner_id,code_hash,expires_at)
    values(p_room_id,auth.uid(),encode(digest(v_code,'sha256'),'hex'),v_exp);

  return query select v_code,v_exp;
end $$;

create or replace function public.redeem_timer_display_pair_code(p_code text)
returns table(display_token text, room_id uuid)
language plpgsql security definer set search_path=public,extensions
as $$
declare
  v_pair public.timer_display_pair_codes%rowtype;
  v_token text;
  v_headers jsonb;
  v_ip text;
  v_client_hash text;
  v_attempt public.timer_display_pair_attempts%rowtype;
begin
  v_headers := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
  v_ip := coalesce(nullif(trim(v_headers->>'cf-connecting-ip'),''), nullif(trim(split_part(v_headers->>'x-forwarded-for',',',1)),''), 'unknown-client');
  v_client_hash := encode(digest(v_ip,'sha256'),'hex');

  insert into public.timer_display_pair_attempts(client_hash)
    values(v_client_hash) on conflict(client_hash) do nothing;
  select * into v_attempt from public.timer_display_pair_attempts
    where client_hash=v_client_hash for update;

  if v_attempt.blocked_until is not null and v_attempt.blocked_until>now() then
    raise exception 'Terlalu banyak percobaan. Coba lagi setelah beberapa menit.';
  end if;

  if p_code is null or p_code !~ '^[0-9]{8}$' then
    update public.timer_display_pair_attempts
      set attempt_count=case when window_started_at<now()-interval '5 minutes' then 1 else attempt_count+1 end,
          window_started_at=case when window_started_at<now()-interval '5 minutes' then now() else window_started_at end,
          blocked_until=case when (case when window_started_at<now()-interval '5 minutes' then 1 else attempt_count+1 end)>=10 then now()+interval '5 minutes' else blocked_until end,
          updated_at=now()
      where client_hash=v_client_hash;
    raise exception 'Kode pairing tidak valid';
  end if;

  select * into v_pair from public.timer_display_pair_codes
    where code_hash=encode(digest(p_code,'sha256'),'hex')
      and redeemed_at is null and expires_at>now()
    for update;

  if not found then
    update public.timer_display_pair_attempts
      set attempt_count=case when window_started_at<now()-interval '5 minutes' then 1 else attempt_count+1 end,
          window_started_at=case when window_started_at<now()-interval '5 minutes' then now() else window_started_at end,
          blocked_until=case when (case when window_started_at<now()-interval '5 minutes' then 1 else attempt_count+1 end)>=10 then now()+interval '5 minutes' else blocked_until end,
          updated_at=now()
      where client_hash=v_client_hash;
    raise exception 'Kode salah, kedaluwarsa, atau sudah digunakan';
  end if;

  update public.timer_display_pair_codes set redeemed_at=now() where id=v_pair.id;
  select display_token into v_token from public.timer_rooms
    where id=v_pair.room_id and owner_id=v_pair.owner_id;
  if v_token is null then raise exception 'Display token tidak tersedia'; end if;

  update public.timer_display_pair_attempts
    set attempt_count=0,window_started_at=now(),blocked_until=null,updated_at=now()
    where client_hash=v_client_hash;

  return query select v_token,v_pair.room_id;
end $$;

revoke all on function public.create_timer_display_pair_code(uuid) from public,anon;
revoke all on function public.redeem_timer_display_pair_code(text) from public;
grant execute on function public.create_timer_display_pair_code(uuid) to authenticated;
grant execute on function public.redeem_timer_display_pair_code(text) to anon,authenticated;
