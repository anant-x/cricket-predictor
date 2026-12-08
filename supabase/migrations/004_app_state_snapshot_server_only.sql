begin;

drop policy if exists "App state snapshots are readable" on public.app_state_snapshots;
drop policy if exists "App state snapshots are insertable" on public.app_state_snapshots;
drop policy if exists "App state snapshots are updatable" on public.app_state_snapshots;

revoke all on table public.app_state_snapshots from public, anon, authenticated;
grant select, insert, update on table public.app_state_snapshots to service_role;

commit;
