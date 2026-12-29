-- Consolidate the public Display RPC after logo URL and Timer Editor migrations.
-- Run this migration in Supabase SQL Editor.
alter table public.timer_rooms
  add column if not exists logo_url text,
  add column if not exists display_config jsonb not null default '{}'::jsonb;

drop function if exists public.get_timer_room_display(text);

create function public.get_timer_room_display(p_token text)
returns table(
  id uuid,
  name text,
  duration_seconds integer,
  remaining_seconds integer,
  status text,
  ends_at timestamptz,
  color text,
  logo_url text,
  display_config jsonb,
  activity_name text
)
language sql
security definer
set search_path = public, extensions
as $$
  select
    r.id,
    r.name,
    r.duration_seconds,
    r.remaining_seconds,
    r.status,
    r.ends_at,
    r.color,
    r.logo_url,
    coalesce(r.display_config, '{}'::jsonb),
    a.name
  from public.timer_rooms r
  left join public.activities a on a.id = r.activity_id
  where p_token is not null
    and r.display_token_hash = encode(digest(p_token, 'sha256'), 'hex')
$$;

revoke all on function public.get_timer_room_display(text) from public;
grant execute on function public.get_timer_room_display(text) to anon, authenticated;
