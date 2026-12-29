-- Store a public image URL for each timer room (no image files uploaded).
alter table public.timer_rooms add column if not exists logo_url text;

drop function if exists public.get_timer_room_display(text);\
create function public.get_timer_room_display(p_token text)
returns table(id uuid, name text, duration_seconds integer, remaining_seconds integer,
 status text, ends_at timestamptz, color text, logo_url text)
language sql security definer set search_path = public, extensions
as $$
  select r.id,r.name,r.duration_seconds,r.remaining_seconds,r.status,r.ends_at,r.color,r.logo_url
  from public.timer_rooms r
  where p_token is not null and r.display_token_hash = encode(digest(p_token,'sha256'),'hex')
$$;

revoke all on function public.get_timer_room_display(text) from public;
grant execute on function public.get_timer_room_display(text) to anon, authenticated;
