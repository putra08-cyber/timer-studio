-- Timer Studio: user profiles and workspace roles foundation.
-- Safe to re-run. Profiles are tied to Supabase Auth users.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text not null default '',
  role text not null default 'owner' check (role in ('owner','operator','viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile"
  on public.user_profiles for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile"
  on public.user_profiles for insert to authenticated
  with check (auth.uid() = user_id and role = 'owner');

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and role = 'owner');

grant select, insert, update on public.user_profiles to authenticated;

create or replace function public.handle_new_timer_studio_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id, display_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    'owner'
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_timer_studio_auth_user_created on auth.users;
create trigger on_timer_studio_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_timer_studio_user();

-- Backfill profiles for users who existed before this migration.
insert into public.user_profiles (user_id, display_name, avatar_url, role)
select
  id,
  coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', ''),
  coalesce(raw_user_meta_data->>'avatar_url', ''),
  'owner'
from auth.users
on conflict (user_id) do nothing;
