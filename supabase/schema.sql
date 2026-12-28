-- Timer Studio: user-owned timer rooms with Row Level Security.
create table if not exists public.timer_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  duration_seconds integer not null check (duration_seconds between 60 and 10800),
  remaining_seconds integer not null check (remaining_seconds between 0 and 10800),
  status text not null default 'ready' check (status in ('ready','running','paused','finished')),
  ends_at timestamptz,
  color text not null default 'mint-bg' check (color in ('mint-bg','purple-bg')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.timer_rooms enable row level security;

drop policy if exists "Users can view their own timer rooms" on public.timer_rooms;
create policy "Users can view their own timer rooms"
  on public.timer_rooms for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Users can create their own timer rooms" on public.timer_rooms;
create policy "Users can create their own timer rooms"
  on public.timer_rooms for insert to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update their own timer rooms" on public.timer_rooms;
create policy "Users can update their own timer rooms"
  on public.timer_rooms for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Users can delete their own timer rooms" on public.timer_rooms;
create policy "Users can delete their own timer rooms"
  on public.timer_rooms for delete to authenticated
  using (auth.uid() = owner_id);

grant select, insert, update, delete on public.timer_rooms to authenticated;

-- Enable realtime replication for the room table (run once; ignore duplicate membership error).
do $$
begin
  alter publication supabase_realtime add table public.timer_rooms;
exception when duplicate_object then null;
end $$;
