# Boundary Battle — Cricket Ball Predictor

A real-time, ball-by-ball cricket prediction game. Participants predict the next delivery, earn configurable points for correct answers, and compete on a live leaderboard while an administrator controls the match.

![Boundary Battle stadium card](public/stadium-card.png)

## Features

### Participant experience

- Join a match with a display name
- Predict dot balls, runs, boundaries, wickets, wides, and no-balls
- See the active ball, response distribution, score, and match commentary
- Follow live rank movement, streaks, achievements, and leaderboards
- Open match-specific prediction and leaderboard links

### Admin experience

- Password-protected admin dashboard
- Create, switch, pause, resume, and delete matches
- Open and lock predictions for each delivery
- Score legal and special deliveries and correct recent results
- Manage innings, participants, scoring rules, snapshots, and undo history
- Export match data for analysis

### Persistence

- Supabase-backed shared state for durable, multi-device use
- In-memory demo state when Supabase is not configured
- Database migrations and seed data included in `supabase/`

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 App Router |
| UI | React 19, Tailwind CSS, Framer Motion, Lucide icons |
| State | Client state synchronized through Next.js API routes |
| Persistence | Supabase/PostgreSQL, or an explicit in-memory local demo |
| Language | TypeScript |
| Tests | Vitest |

## Quick Start

### Requirements

- Node.js 22 or later for pnpm 11
- pnpm 11 or later
- A Supabase project for durable shared state (optional for local demo use)

### Install and run

```bash
git clone https://github.com/anant-x/cricket-predictor.git
cd cricket-predictor
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) for the included demo match. Set a local `ADMIN_PASSWORD` to try the admin flow. Without Supabase, demo state is in memory and is lost when the server restarts.

[Hosted leaderboard demo](https://cricket-predictor-beta.vercel.app/leaderboard/boundary-battle-2026-ind-aus)

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_PASSWORD` | For admin access | Password for `/admin/[matchId]` |
| `NEXT_PUBLIC_SUPABASE_URL` | For persistence | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Browser publishable key; not used for shared-state persistence |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional | Alias for newer publishable Supabase keys |
| `SUPABASE_SERVICE_ROLE_KEY` | For persistence | Server-only key for shared-state storage |

If the Supabase URL and service-role key are both omitted, the application uses in-memory demo data. That state is not durable. When Supabase is configured, persistence failures return a service error instead of reporting a successful write to process memory.

Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code or commit it to Git.

## Supabase Setup

The repository includes migrations and seed data:

```text
supabase/
├── migrations/
│   ├── 001_initial_schema.sql
│   ├── 002_app_state_snapshots.sql
│   ├── 003_app_state_snapshot_publishable_access.sql
│   └── 004_app_state_snapshot_server_only.sql
└── seed.sql
```

For an existing deployment, set the server-only service-role key and verify it in staging before running migration 004. Deploy the server change and apply migration 004 as part of the same rollout. Migration 004 does not alter stored snapshots; it removes direct table access for browser keys. The application’s guest player sync is a separate layer and is not made authoritative by this migration.

To connect a hosted project:

```bash
pnpm supabase:login
pnpm supabase:link
pnpm supabase:push
```

Then add the project values to `.env.local` and restart the development server.

## Main Routes

| Route | Purpose |
| --- | --- |
| `/auth` | Join a match or update a participant name |
| `/predict/[matchId]` | Live participant prediction screen |
| `/leaderboard` | Active-match leaderboard |
| `/leaderboard/[matchId]` | Match-specific leaderboard |
| `/admin/[matchId]` | Password-protected match control panel |
| `/api/state` | Shared application-state API |

## Tests and Validation

```bash
pnpm test
pnpm build
```

The test suite covers scoring, ball numbering, state selectors, and scored-points repair behavior.

## Project Structure

```text
.
├── app/                    # Pages and API routes
├── components/
│   ├── admin/              # Match administration
│   ├── leaderboard/        # Rankings and statistics
│   ├── prediction/         # Participant prediction UI
│   └── shared/             # Shared state and UI components
├── lib/
│   ├── cricket/            # Cricket rules and ball helpers
│   ├── scoring/            # Points calculation
│   ├── server/             # Shared-state persistence
│   ├── state/              # Selectors and state repair logic
│   └── supabase/           # Supabase clients
├── supabase/               # Database migrations and seed data
├── types/                  # Domain and database types
└── public/                 # Static assets
```

## Deployment Notes

- Configure all environment variables in the hosting platform.
- Use Supabase for any multi-user or multi-instance deployment.
- Protect administrative credentials with a strong unique password.
- Review access control on `/api/state` before using this as a production or public competition system.
- This project is a game prototype and is not designed for real-money wagering.

## License

No open-source license has been selected yet. Until a license file is added, the repository remains all rights reserved by its owner.
