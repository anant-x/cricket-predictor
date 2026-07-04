begin;

create table if not exists public.app_state_snapshots (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.set_app_state_snapshot_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists app_state_snapshots_set_updated_at on public.app_state_snapshots;
create trigger app_state_snapshots_set_updated_at
before update on public.app_state_snapshots
for each row execute function public.set_app_state_snapshot_updated_at();

alter table public.app_state_snapshots enable row level security;

commit;
