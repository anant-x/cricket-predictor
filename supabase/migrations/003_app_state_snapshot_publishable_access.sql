begin;

drop policy if exists "App state snapshots are readable" on public.app_state_snapshots;
create policy "App state snapshots are readable"
on public.app_state_snapshots for select
using (true);

drop policy if exists "App state snapshots are insertable" on public.app_state_snapshots;
create policy "App state snapshots are insertable"
on public.app_state_snapshots for insert
with check (true);

drop policy if exists "App state snapshots are updatable" on public.app_state_snapshots;
create policy "App state snapshots are updatable"
on public.app_state_snapshots for update
using (true)
with check (true);

commit;
