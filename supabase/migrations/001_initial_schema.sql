begin;

create extension if not exists pgcrypto;

do $$
begin
  create type public.outcome as enum ('dot', 'single', 'double', 'four', 'six', 'wicket');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.ball_status as enum ('pending', 'open', 'locked', 'scored');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.match_status as enum ('upcoming', 'live', 'completed');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.user_role as enum ('user', 'admin');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text,
  role public.user_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  team_a text not null check (char_length(team_a) between 1 and 80),
  team_b text not null check (char_length(team_b) between 1 and 80),
  tournament_name text,
  status public.match_status not null default 'upcoming',
  prediction_overs_limit int not null default 10 check (prediction_overs_limit > 0),
  active_innings_number int not null default 1 check (active_innings_number in (1, 2)),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.innings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  batting_team text not null check (char_length(batting_team) between 1 and 80),
  innings_number int not null check (innings_number in (1, 2)),
  unique (match_id, innings_number)
);

create table if not exists public.balls (
  id uuid primary key default gen_random_uuid(),
  innings_id uuid not null references public.innings(id) on delete cascade,
  over_number int not null check (over_number >= 0),
  ball_number int not null check (ball_number between 1 and 6),
  status public.ball_status not null default 'pending',
  actual_outcome public.outcome,
  opened_at timestamptz,
  locked_at timestamptz,
  scored_at timestamptz,
  updated_at timestamptz not null default now(),
  scored_by uuid references public.profiles(id),
  unique (innings_id, over_number, ball_number),
  check (
    (status = 'scored' and actual_outcome is not null)
    or (status <> 'scored')
  )
);

create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(),
  ball_id uuid not null references public.balls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  chosen_outcome public.outcome not null,
  is_correct boolean,
  points_awarded int not null default 0 check (points_awarded >= 0),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ball_id, user_id)
);

create table if not exists public.points_rules (
  match_id uuid not null references public.matches(id) on delete cascade,
  outcome public.outcome not null,
  points int not null check (points >= 0),
  primary key (match_id, outcome)
);

create table if not exists public.match_participants (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create index if not exists balls_innings_order_idx on public.balls (innings_id, over_number, ball_number);
create index if not exists predictions_ball_idx on public.predictions (ball_id);
create index if not exists predictions_user_idx on public.predictions (user_id);
create index if not exists innings_match_idx on public.innings (match_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists matches_set_updated_at on public.matches;
create trigger matches_set_updated_at
before update on public.matches
for each row execute function public.set_updated_at();

drop trigger if exists predictions_set_updated_at on public.predictions;
create trigger predictions_set_updated_at
before update on public.predictions
for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.get_next_ball(p_over_number int, p_ball_number int)
returns table(over_number int, ball_number int)
language sql
immutable
as $$
  select
    case when p_ball_number = 6 then p_over_number + 1 else p_over_number end,
    case when p_ball_number = 6 then 1 else p_ball_number + 1 end;
$$;

create or replace function public.protect_prediction_score_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
    or new.ball_id is distinct from old.ball_id
    or new.is_correct is distinct from old.is_correct
    or new.points_awarded is distinct from old.points_awarded
    or new.submitted_at is distinct from old.submitted_at then
    raise exception 'Users may only update their chosen outcome while predictions are open.';
  end if;

  return new;
end;
$$;

drop trigger if exists predictions_protect_score_fields on public.predictions;
create trigger predictions_protect_score_fields
before update on public.predictions
for each row execute function public.protect_prediction_score_fields();

alter table public.profiles enable row level security;
alter table public.matches enable row level security;
alter table public.innings enable row level security;
alter table public.balls enable row level security;
alter table public.predictions enable row level security;
alter table public.points_rules enable row level security;
alter table public.match_participants enable row level security;

drop policy if exists "Profiles are readable" on public.profiles;
create policy "Profiles are readable"
on public.profiles for select
using (true);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles"
on public.profiles for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Matches are readable" on public.matches;
create policy "Matches are readable"
on public.matches for select
using (true);

drop policy if exists "Admins manage matches" on public.matches;
create policy "Admins manage matches"
on public.matches for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Innings are readable" on public.innings;
create policy "Innings are readable"
on public.innings for select
using (true);

drop policy if exists "Admins manage innings" on public.innings;
create policy "Admins manage innings"
on public.innings for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Balls are readable" on public.balls;
create policy "Balls are readable"
on public.balls for select
using (true);

drop policy if exists "Admins manage balls" on public.balls;
create policy "Admins manage balls"
on public.balls for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Predictions are readable" on public.predictions;
create policy "Predictions are readable"
on public.predictions for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users insert own open prediction" on public.predictions;
create policy "Users insert own open prediction"
on public.predictions for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.balls b
    where b.id = ball_id
      and b.status = 'open'
  )
);

drop policy if exists "Users edit own open prediction" on public.predictions;
create policy "Users edit own open prediction"
on public.predictions for update
using (
  user_id = auth.uid()
  and exists (
    select 1
    from public.balls b
    where b.id = ball_id
      and b.status = 'open'
  )
)
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.balls b
    where b.id = ball_id
      and b.status = 'open'
  )
);

drop policy if exists "Admins manage predictions" on public.predictions;
create policy "Admins manage predictions"
on public.predictions for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Points rules are readable" on public.points_rules;
create policy "Points rules are readable"
on public.points_rules for select
using (true);

drop policy if exists "Admins manage points rules" on public.points_rules;
create policy "Admins manage points rules"
on public.points_rules for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Participants are readable" on public.match_participants;
create policy "Participants are readable"
on public.match_participants for select
using (true);

drop policy if exists "Users join as themselves" on public.match_participants;
create policy "Users join as themselves"
on public.match_participants for insert
with check (user_id = auth.uid());

drop policy if exists "Admins manage participants" on public.match_participants;
create policy "Admins manage participants"
on public.match_participants for all
using (public.is_admin())
with check (public.is_admin());

create or replace function public.submit_prediction(
  p_match_id uuid,
  p_ball_id uuid,
  p_outcome public.outcome
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ball public.balls%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.';
  end if;

  select b.*
  into v_ball
  from public.balls b
  join public.innings i on i.id = b.innings_id
  where b.id = p_ball_id
    and i.match_id = p_match_id
  for update of b;

  if not found then
    raise exception 'Ball does not belong to this match.';
  end if;

  if v_ball.status <> 'open' then
    raise exception 'Predictions are not open for this ball.';
  end if;

  insert into public.match_participants (match_id, user_id)
  values (p_match_id, v_user_id)
  on conflict (match_id, user_id) do nothing;

  insert into public.predictions (
    ball_id,
    user_id,
    chosen_outcome,
    is_correct,
    points_awarded,
    submitted_at,
    updated_at
  )
  values (p_ball_id, v_user_id, p_outcome, null, 0, now(), now())
  on conflict (ball_id, user_id)
  do update set
    chosen_outcome = excluded.chosen_outcome,
    is_correct = null,
    points_awarded = 0,
    updated_at = now();

  return (
    select jsonb_build_object(
      'ball_id', p_ball_id,
      'user_id', v_user_id,
      'chosen_outcome', p_outcome
    )
  );
end;
$$;

create or replace function public.score_ball(
  p_match_id uuid,
  p_innings_id uuid,
  p_ball_id uuid,
  p_actual_outcome public.outcome
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ball public.balls%rowtype;
  v_innings public.innings%rowtype;
  v_match public.matches%rowtype;
  v_points int;
  v_next_over int;
  v_next_ball int;
  v_responses int;
  v_correct int;
  v_total_points int;
begin
  if not public.is_admin() then
    raise exception 'Admin access is required.';
  end if;

  select *
  into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Match not found.';
  end if;

  select *
  into v_innings
  from public.innings
  where id = p_innings_id
    and match_id = p_match_id;

  if not found then
    raise exception 'Innings does not belong to this match.';
  end if;

  select *
  into v_ball
  from public.balls
  where id = p_ball_id
    and innings_id = p_innings_id
  for update;

  if not found then
    raise exception 'Ball does not belong to this innings.';
  end if;

  if v_ball.status not in ('locked', 'scored') then
    raise exception 'A ball must be locked before it can be scored.';
  end if;

  if v_ball.status = 'scored' and exists (
    select 1
    from public.balls later
    where later.innings_id = v_ball.innings_id
      and later.status = 'scored'
      and (later.over_number * 6 + later.ball_number) > (v_ball.over_number * 6 + v_ball.ball_number)
  ) then
    raise exception 'Only the most recently scored ball can be corrected without an explicit historical override.';
  end if;

  select points
  into v_points
  from public.points_rules
  where match_id = p_match_id
    and outcome = p_actual_outcome;

  if v_points is null then
    raise exception 'No points rule exists for this outcome.';
  end if;

  update public.predictions
  set
    is_correct = (chosen_outcome = p_actual_outcome),
    points_awarded = case when chosen_outcome = p_actual_outcome then v_points else 0 end,
    updated_at = now()
  where ball_id = p_ball_id;

  update public.balls
  set
    status = 'scored',
    actual_outcome = p_actual_outcome,
    scored_at = coalesce(scored_at, now()),
    updated_at = now(),
    scored_by = auth.uid()
  where id = p_ball_id;

  select over_number, ball_number
  into v_next_over, v_next_ball
  from public.get_next_ball(v_ball.over_number, v_ball.ball_number);

  if not (v_ball.over_number = v_match.prediction_overs_limit - 1 and v_ball.ball_number = 6)
    and v_next_over < v_match.prediction_overs_limit then
    insert into public.balls (innings_id, over_number, ball_number, status, actual_outcome, updated_at)
    values (p_innings_id, v_next_over, v_next_ball, 'pending', null, now())
    on conflict (innings_id, over_number, ball_number) do nothing;
  elsif v_innings.innings_number = 2 then
    update public.matches
    set status = 'completed'
    where id = p_match_id;
  end if;

  select
    count(*),
    count(*) filter (where is_correct = true),
    coalesce(sum(points_awarded), 0)
  into v_responses, v_correct, v_total_points
  from public.predictions
  where ball_id = p_ball_id;

  return jsonb_build_object(
    'ball_id', p_ball_id,
    'actual_outcome', p_actual_outcome,
    'responses', v_responses,
    'correct_predictions', v_correct,
    'points_awarded', v_total_points,
    'next_ball', case
      when v_next_over < v_match.prediction_overs_limit then jsonb_build_object('over_number', v_next_over, 'ball_number', v_next_ball)
      else null
    end
  );
end;
$$;

create or replace view public.match_leaderboard as
with aggregate as (
  select
    i.match_id,
    p.user_id,
    pr.display_name,
    coalesce(sum(p.points_awarded), 0)::int as points,
    count(*) filter (where p.is_correct = true)::int as correct_guesses,
    count(*)::int as answered_balls,
    min(p.submitted_at) as first_prediction_at
  from public.predictions p
  join public.balls b on b.id = p.ball_id
  join public.innings i on i.id = b.innings_id
  join public.profiles pr on pr.id = p.user_id
  group by i.match_id, p.user_id, pr.display_name
)
select
  match_id,
  user_id,
  display_name,
  points,
  correct_guesses,
  answered_balls,
  case when answered_balls = 0 then 0 else round((correct_guesses::numeric / answered_balls) * 100, 2) end as accuracy,
  rank() over (
    partition by match_id
    order by points desc, correct_guesses desc,
      case when answered_balls = 0 then 0 else (correct_guesses::numeric / answered_balls) end desc,
      first_prediction_at asc
  ) as rank
from aggregate;

create or replace view public.global_leaderboard as
with aggregate as (
  select
    p.user_id,
    pr.display_name,
    coalesce(sum(p.points_awarded), 0)::int as total_points,
    count(distinct i.match_id)::int as matches_played,
    count(*) filter (where p.is_correct = true)::int as correct_guesses,
    count(*)::int as answered_balls,
    min(p.submitted_at) as first_prediction_at
  from public.predictions p
  join public.balls b on b.id = p.ball_id
  join public.innings i on i.id = b.innings_id
  join public.profiles pr on pr.id = p.user_id
  group by p.user_id, pr.display_name
)
select
  user_id,
  display_name,
  total_points,
  matches_played,
  correct_guesses,
  answered_balls,
  case when answered_balls = 0 then 0 else round((correct_guesses::numeric / answered_balls) * 100, 2) end as accuracy,
  rank() over (
    order by total_points desc, correct_guesses desc,
      case when answered_balls = 0 then 0 else (correct_guesses::numeric / answered_balls) end desc,
      first_prediction_at asc
  ) as rank
from aggregate;

commit;
