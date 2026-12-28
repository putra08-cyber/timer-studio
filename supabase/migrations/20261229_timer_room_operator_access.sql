-- Timer Studio: operator access foundation (workspace owner grants access per timer room).
-- Re-runnable migration. Operators must already have signed in once using Google.

create table if not exists public.timer_room_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  room_id uuid not null references public.timer_rooms(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('operator','viewer')),
  created_at timestamptz not null default now(),
  unique(room_id, member_user_id)
);

create index if not exists timer_room_members_owner_idx on public.timer_room_members(owner_id);
create index if not exists timer_room_members_member_idx on public.timer_room_members(member_user_id);

alter table public.timer_room_members enable row level security;
drop policy if exists "Room owners manage members" on public.timer_room_members;
create policy "Room owners manage members" on public.timer_room_members
 for all to authenticated
 using (auth.uid() = owner_id)
 with check (auth.uid() = owner_id);

drop policy if exists "Members view own room access" on public.timer_room_members;
create policy "Members view own room access" on public.timer_room_members
 for select to authenticated using (auth.uid() = member_user_id);

grant select, insert, update, delete on public.timer_room_members to authenticated;

-- Owner can grant access to an existing Timer Studio account by email.
-- Email lookup is performed server-side and is not exposed as a public table query.
create or replace function public.grant_timer_room_access(
  p_room_id uuid,
  p_email text,
  p_role text
) returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner uuid := auth.uid();
  v_member uuid;
  v_room_owner uuid;
  v_email text := lower(trim(p_email));
begin
  if v_owner is null then raise exception 'Authentication required'; end if;
  if p_role not in ('operator','viewer') then raise exception 'Invalid role'; end if;
  select owner_id into v_room_owner from public.timer_rooms where id=p_room_id;
  if v_room_owner is distinct from v_owner then raise exception 'Room not owned by current user'; end if;
  select id into v_member from auth.users where lower(email)=v_email limit 1;
  if v_member is null then raise exception 'Account not found. User must sign in to Timer Studio first.'; end if;
  if v_member = v_owner then raise exception 'Owner cannot be added as a member'; end if;
  insert into public.timer_room_members(owner_id,room_id,member_user_id,role)
  values(v_owner,p_room_id,v_member,p_role)
  on conflict(room_id,member_user_id) do update set role=excluded.role, owner_id=excluded.owner_id;
  return v_member;
end;
$$;

create or replace function public.revoke_timer_room_access_for_member(
  p_room_id uuid,
  p_member_user_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.timer_room_members
  where owner_id=auth.uid() and room_id=p_room_id and member_user_id=p_member_user_id;
  return found;
end;
$$;

revoke all on function public.grant_timer_room_access(uuid,text,text) from public;
revoke all on function public.revoke_timer_room_access_for_member(uuid,uuid) from public;
grant execute on function public.grant_timer_room_access(uuid,text,text) to authenticated;
grant execute on function public.revoke_timer_room_access_for_member(uuid,uuid) to authenticated;

-- Members can read their assigned room. Operators may change timer state/data;
-- viewers have read-only access. Owner policies remain intact.
drop policy if exists "Assigned members can view timer rooms" on public.timer_rooms;
create policy "Assigned members can view timer rooms" on public.timer_rooms
 for select to authenticated
 using (exists (
   select 1 from public.timer_room_members m
   where m.room_id=timer_rooms.id and m.member_user_id=auth.uid()
 ));

drop policy if exists "Assigned operators can update timer rooms" on public.timer_rooms;
create policy "Assigned operators can update timer rooms" on public.timer_rooms
 for update to authenticated
 using (exists (
   select 1 from public.timer_room_members m
   where m.room_id=timer_rooms.id and m.member_user_id=auth.uid() and m.role='operator'
 ))
 with check (exists (
   select 1 from public.timer_room_members m
   where m.room_id=timer_rooms.id and m.member_user_id=auth.uid() and m.role='operator'
 ));
