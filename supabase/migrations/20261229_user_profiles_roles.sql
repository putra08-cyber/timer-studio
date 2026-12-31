-- Timer Studio: user profiles with persistent custom display names and workspace roles.
-- Idempotent migration, includes metadata backfill for existing Google-auth users.
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '', organization text not null default '', job_title text not null default '', avatar_url text not null default '',
  role text not null default 'owner' check (role in ('owner','operator','viewer')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.user_profiles add column if not exists display_name text not null default '';
alter table public.user_profiles add column if not exists organization text not null default '';
alter table public.user_profiles add column if not exists job_title text not null default '';
alter table public.user_profiles add column if not exists avatar_url text not null default '';
alter table public.user_profiles add column if not exists role text not null default 'owner';
alter table public.user_profiles add column if not exists created_at timestamptz not null default now();
alter table public.user_profiles add column if not exists updated_at timestamptz not null default now();
alter table public.user_profiles enable row level security;
drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile" on public.user_profiles for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile" on public.user_profiles for insert to authenticated with check ((select auth.uid()) = user_id and role = 'owner');
drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile" on public.user_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and role = 'owner');
grant select, insert, update on public.user_profiles to authenticated;
insert into public.user_profiles (user_id,display_name,organization,job_title,avatar_url,role)
select id,coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name',''),coalesce(raw_user_meta_data->>'organization',''),coalesce(raw_user_meta_data->>'job_title',''),coalesce(raw_user_meta_data->>'avatar_url',''),'owner'
from auth.users on conflict (user_id) do update set
display_name=case when public.user_profiles.display_name='' then excluded.display_name else public.user_profiles.display_name end,
organization=case when public.user_profiles.organization='' then excluded.organization else public.user_profiles.organization end,
job_title=case when public.user_profiles.job_title='' then excluded.job_title else public.user_profiles.job_title end,
avatar_url=case when public.user_profiles.avatar_url='' then excluded.avatar_url else public.user_profiles.avatar_url end;
create or replace function public.handle_new_timer_studio_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
insert into public.user_profiles(user_id,display_name,organization,job_title,avatar_url,role)
values(new.id,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',''),coalesce(new.raw_user_meta_data->>'organization',''),coalesce(new.raw_user_meta_data->>'job_title',''),coalesce(new.raw_user_meta_data->>'avatar_url',''),'owner')
on conflict(user_id) do nothing;
return new;
end;$$;
drop trigger if exists on_timer_studio_auth_user_created on auth.users;
create trigger on_timer_studio_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_timer_studio_user();
