-- Timer Studio foundation: Activities -> Timer Rooms.
-- Run this migration in Supabase SQL Editor before the dashboard begins assigning rooms to activities.

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.activities enable row level security;

drop policy if exists "Users can view their own activities" on public.activities;
create policy "Users can view their own activities"
  on public.activities for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Users can create their own activities" on public.activities;
create policy "Users can create their own activities"
  on public.activities for insert to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update their own activities" on public.activities;
create policy "Users can update their own activities"
  on public.activities for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Users can delete their own activities" on public.activities;
create policy "Users can delete their own activities"
  on public.activities for delete to authenticated
  using (auth.uid() = owner_id);

grant select, insert, update, delete on public.activities to authenticated;

alter table public.timer_rooms
  add column if not exists activity_id uuid references public.activities(id) on delete set null;

create index if not exists timer_rooms_activity_id_idx
  on public.timer_rooms(activity_id);

-- Keep ownership isolated while permitting existing ungrouped rooms during migration.
drop policy if exists "Users can create their own timer rooms" on public.timer_rooms;
create policy "Users can create their own timer rooms"
  on public.timer_rooms for insert to authenticated
  with check (
    auth.uid() = owner_id
    and (activity_id is null or exists (
      select 1 from public.activities a
      where a.id = activity_id and a.owner_id = auth.uid()
    ))
  );

drop policy if exists "Users can update their own timer rooms" on public.timer_rooms;
create policy "Users can update their own timer rooms"
  on public.timer_rooms for update to authenticated
  using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and (activity_id is null or exists (
      select 1 from public.activities a
      where a.id = activity_id and a.owner_id = auth.uid()
    ))
  );
