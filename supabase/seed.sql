insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Arya Admin"}', now(), now()),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'anant@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"anant"}', now(), now()),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'maya@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Maya"}', now(), now()),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Dev"}', now(), now()),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'priya@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Priya"}', now(), now()),
  ('10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rishi@example.com', crypt('password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Rishi"}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, display_name, role)
values
  ('10000000-0000-0000-0000-000000000001', 'Arya Admin', 'admin'),
  ('10000000-0000-0000-0000-000000000002', 'anant', 'user'),
  ('10000000-0000-0000-0000-000000000003', 'Maya', 'user'),
  ('10000000-0000-0000-0000-000000000004', 'Dev', 'user'),
  ('10000000-0000-0000-0000-000000000005', 'Priya', 'user'),
  ('10000000-0000-0000-0000-000000000006', 'Rishi', 'user')
on conflict (id) do update set display_name = excluded.display_name, role = excluded.role;

insert into public.matches (
  id,
  team_a,
  team_b,
  tournament_name,
  status,
  prediction_overs_limit,
  active_innings_number,
  created_by
)
values (
  '20000000-0000-0000-0000-000000000001',
  'India',
  'Australia',
  'Boundary Battle 2026',
  'live',
  10,
  1,
  '10000000-0000-0000-0000-000000000001'
)
on conflict (id) do update set status = excluded.status;

insert into public.innings (id, match_id, batting_team, innings_number)
values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'India', 1),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Australia', 2)
on conflict (match_id, innings_number) do nothing;

insert into public.points_rules (match_id, outcome, points)
values
  ('20000000-0000-0000-0000-000000000001', 'dot', 1),
  ('20000000-0000-0000-0000-000000000001', 'single', 1),
  ('20000000-0000-0000-0000-000000000001', 'double', 1),
  ('20000000-0000-0000-0000-000000000001', 'four', 2),
  ('20000000-0000-0000-0000-000000000001', 'six', 1),
  ('20000000-0000-0000-0000-000000000001', 'wicket', 2)
on conflict (match_id, outcome) do update set points = excluded.points;

insert into public.match_participants (match_id, user_id)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006')
on conflict (match_id, user_id) do nothing;

insert into public.balls (
  id,
  innings_id,
  over_number,
  ball_number,
  status,
  actual_outcome,
  opened_at,
  locked_at,
  scored_at,
  scored_by
)
values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 0, 1, 'scored', 'dot', now() - interval '8 minutes', now() - interval '7 minutes 40 seconds', now() - interval '7 minutes 20 seconds', '10000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 0, 2, 'scored', 'four', now() - interval '7 minutes', now() - interval '6 minutes 40 seconds', now() - interval '6 minutes 20 seconds', '10000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 0, 3, 'scored', 'single', now() - interval '6 minutes', now() - interval '5 minutes 40 seconds', now() - interval '5 minutes 20 seconds', '10000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', 0, 4, 'scored', 'wicket', now() - interval '5 minutes', now() - interval '4 minutes 40 seconds', now() - interval '4 minutes 20 seconds', '10000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000001', 0, 5, 'open', null, now() - interval '2 minutes', null, null, null),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', 0, 6, 'pending', null, null, null, null, null),
  ('40000000-0000-0000-0000-000000000101', '30000000-0000-0000-0000-000000000002', 0, 1, 'pending', null, null, null, null, null)
on conflict (innings_id, over_number, ball_number) do nothing;

insert into public.predictions (ball_id, user_id, chosen_outcome, is_correct, points_awarded, submitted_at)
values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'dot', true, 1, now() - interval '8 minutes'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 'single', false, 0, now() - interval '8 minutes'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 'dot', true, 1, now() - interval '8 minutes'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 'wicket', false, 0, now() - interval '8 minutes'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', 'dot', true, 1, now() - interval '8 minutes'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'single', false, 0, now() - interval '7 minutes'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', 'four', true, 2, now() - interval '7 minutes'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 'four', true, 2, now() - interval '7 minutes'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000005', 'six', false, 0, now() - interval '7 minutes'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'single', true, 1, now() - interval '6 minutes'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'double', false, 0, now() - interval '6 minutes'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 'single', true, 1, now() - interval '6 minutes'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 'single', true, 1, now() - interval '6 minutes'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000006', 'dot', false, 0, now() - interval '6 minutes'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'four', false, 0, now() - interval '5 minutes'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003', 'wicket', true, 2, now() - interval '5 minutes'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'dot', false, 0, now() - interval '5 minutes'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000006', 'wicket', true, 2, now() - interval '5 minutes'),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', 'six', null, 0, now() - interval '2 minutes'),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000004', 'four', null, 0, now() - interval '2 minutes')
on conflict (ball_id, user_id) do update set
  chosen_outcome = excluded.chosen_outcome,
  is_correct = excluded.is_correct,
  points_awarded = excluded.points_awarded;
