-- Timer Studio: remove account-based operator/viewer access.
-- Remote and Display continue to use owner-generated public access tokens.

drop policy if exists "Assigned members can view timer rooms" on public.timer_rooms;
drop policy if exists "Assigned operators can update timer rooms" on public.timer_rooms;

drop function if exists public.grant_timer_room_access(uuid, text, text);
drop function if exists public.revoke_timer_room_access_for_member(uuid, uuid);

drop table if exists public.timer_room_members;
