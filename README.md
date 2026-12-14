# VizGrind

**A mobile-first, AI-assisted workout operating system** — phone-first one-handed set logging, a double-progression engine that suggests your next load, and a "Busy Gym Swap" that ranks exercise substitutions on the fly.

> Motto: *"the vision earns the right to grind, and the grind earns the vision."*

![VizGrind — mobile workout cockpit](public/concepts/vizgrind-mobile-concept.png)

[Project walkthrough · How I turned my journal into a daily checklist and fit workouts into the time I have](https://austinparkerstevens.com/projects/vizgrind)

## What This MVP Does

- Phone-first workout cockpit with big one-handed set logging.
- Required logging fields only: weight and reps.
- Optional effort tags: Easy, Solid, Maxed, Pain.
- Previous weights/reps are prefilled from seeded performance snapshots.
- Double-progression engine suggests the next load.
- Busy Gym Swap ranks substitutions by muscle, movement pattern, setup friction, and preferences.
- Workout drafts autosave to `localStorage` while a lift is in progress.
- Deterministic session review works without AI.
- Server-side AI routes are structured JSON only and fall back safely if OpenAI is unavailable.
- PWA manifest and icons are included for install-to-home-screen.
- Password login avoids depending on Supabase magic-link email delivery or custom SMTP.
- Supabase schema is multi-user-ready with RLS, even though the MVP is private.

## Local Setup

Use Node 22. The repo includes `.nvmrc` and `.node-version`.

```bash
npm install
cp .env.example .env.local
nvm use
npm run dev
```

Open `http://localhost:3000/dashboard`.

Use `localhost`, not `127.0.0.1`, for local browser testing.

If Supabase env vars are empty, the app runs in local demo mode. That is intentional for UI and workout-flow testing.

## Local Phone Testing

`localhost` only works on the Mac running the dev server. If you open `localhost` on your phone, it points to the phone itself and the browser will show a refused-connection page.

For phone testing on the same Wi-Fi:

1. Start the app with:

```bash
npm run dev:lan
```

2. Find the Mac's local network IP. On macOS this is usually:

```bash
ipconfig getifaddr en0
```

3. In Supabase Auth redirect URLs, add:

```text
http://YOUR_MAC_IP:3000/auth/callback
```

4. On the phone, open:

```text
http://YOUR_MAC_IP:3000/login
```

5. Sign in with the allowlisted email and `VIZGRIND_LOGIN_PASSWORD`.

If that URL still refuses to connect, the phone is not on the same Wi-Fi as the Mac, the network blocks local-device traffic, or macOS firewall is blocking the dev server. Use the deployed Vercel URL for normal phone access.

## Required Env Vars

```bash
OPENAI_API_KEY=
OPENAI_MODEL_PLANNER=gpt-4.1-mini
OPENAI_MODEL_COACH=gpt-4.1-mini
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SECRET_KEY=
SUPABASE_SERVICE_ROLE_KEY=
VIZGRIND_LOGIN_PASSWORD=
ALLOWED_EMAILS=austin@example.com
```

`OPENAI_API_KEY` is only used by server route handlers. Never put it in client-side code.
Use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` if Supabase shows a Publishable key. The older `NEXT_PUBLIC_SUPABASE_ANON_KEY` name still works as a fallback.
Use `SUPABASE_SECRET_KEY` if Supabase shows a Secret key. The older `SUPABASE_SERVICE_ROLE_KEY` name still works as a fallback.
Use `VIZGRIND_LOGIN_PASSWORD` as the private app password. It is server-only and lets VizGrind create/refresh the allowlisted Supabase user without sending a login email.

## Supabase Setup

1. Create a Supabase project.
2. Open the project, then click **Connect** in the top bar or go to **Project Settings** -> **Data API**.
3. Copy **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`.
4. Copy **Publishable key** into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. If your dashboard shows a legacy `anon` key instead, put that in `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. Copy **Secret key** into `SUPABASE_SECRET_KEY` only for local/server/deployment secrets. If your dashboard shows a legacy `service_role` key instead, put that in `SUPABASE_SERVICE_ROLE_KEY`.
6. In Supabase Auth settings, set the site URL to your deployed app and add this redirect URL:

```text
https://your-domain.com/auth/callback
```

For local testing, also add:

```text
http://localhost:3000/auth/callback
```

7. Run the schema migration:

```bash
supabase db push
```

Or paste/run:

```text
supabase/migrations/001_initial_schema.sql
```

8. Seed the exercise library:

```bash
supabase db execute --file supabase/seed/exercise_library.sql
```

The schema includes `ensure_default_profile()` so the first authenticated user can be seeded with Austin's profile/settings/equipment profile after login.

## No-SMTP Login

VizGrind does not need Supabase magic-link email to work. Password login is the primary path.

1. Set a strong `VIZGRIND_LOGIN_PASSWORD` in local env and Vercel Production env.
2. Make sure `ALLOWED_EMAILS` contains the private login email.
3. Open `/login`.
4. Enter the allowlisted email and the VizGrind password.
5. On first successful password attempt, VizGrind uses the server-only Supabase secret key to create or refresh that Supabase auth user, confirms the email server-side, signs in, and seeds the default profile.

Supabase email delivery/templates are not required for the primary login path.

## Security Model

- Password bootstrap is rate-limited by IP and by target email.
- API POST routes reject cross-origin browser requests.
- API request bodies have size caps before JSON parsing.
- AI routes require an authenticated allowlisted user before any OpenAI call.
- AI routes have per-user and per-IP fixed-window rate limits.
- OpenAI calls have a 20-second timeout and capped output tokens.
- Settings and workout persistence routes require an authenticated allowlisted user.
- Supabase RLS scopes private tables to `auth.uid()`, so a different Supabase user cannot read or write Austin's rows.
- Production `/api/health` returns only a generic ready status.
- `/login` is marked `noindex`, `no-store`, and has no magic-link button.

Important limit: if someone has the real allowlisted email plus the real private password, they are signing in as that user. At that point the right upgrade is adding a second factor such as passkeys, OTP, or device approval.

## Vercel Deployment

1. Push the app to a repo.
2. Import into Vercel.
3. Add all env vars in Vercel Project Settings.
4. Keep `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` server-only.
5. Add `VIZGRIND_LOGIN_PASSWORD` as a server-only Production env var.
6. Deploy.

The proxy route guard protects private routes when Supabase env vars are present. `ALLOWED_EMAILS` limits the MVP to approved emails.

## OpenAI Setup

1. Create an OpenAI API key.
2. Add it as `OPENAI_API_KEY` locally and in Vercel.
3. Choose models with:

```bash
OPENAI_MODEL_PLANNER=gpt-4.1-mini
OPENAI_MODEL_COACH=gpt-4.1-mini
```

AI routes:

- `POST /api/ai/session-review`
- `POST /api/ai/weekly-review`
- `POST /api/ai/adjust-plan`
- `POST /api/ai/exercise-substitution`
- `POST /api/ai/coach-note`

All AI routes return structured JSON. They require an authenticated allowlisted session before OpenAI is called. If OpenAI fails, deterministic fallbacks keep logging and progression working.

## Persistence Routes

- `POST /api/workouts/complete` saves finished sessions, sets, skipped items, and session reviews when Supabase auth is connected.
- `POST /api/settings` saves profile and preference changes when Supabase auth is connected.
- `POST /api/auth/bootstrap-password` creates or refreshes the allowlisted Supabase auth user when the private password matches `VIZGRIND_LOGIN_PASSWORD`.
- `GET /api/health` returns a generic ready status in production.

Without Supabase keys, these routes return local-mode responses so the phone UI remains fully testable.

## Use It At The Gym

1. Open `/dashboard`.
2. Tap **Start Today's Lift**.
3. Each exercise starts with previous weight/reps.
4. Use the huge `+` and `-` controls.
5. Tap **Complete Set**.
6. Let the rest timer help, or skip it.
7. If equipment is taken, open **Busy Gym Swap** and pick the first good substitute.
8. Tap **Finish Lift** for the review.

## Add To Phone Home Screen

On iPhone: open the deployed site in Safari, tap Share, then **Add to Home Screen**.

On Android: open in Chrome, tap the menu, then **Install app** or **Add to Home screen**.

## Tests

```bash
npm run lint
npm run test
npm run build
npm run audit:prod
```

Test coverage includes double progression, estimated 1RM, PR detection, weekly muscle volume, missed workout adaptation, substitution ranking, exercise seed breadth, AI schema validation, rate limiting, and secure JSON body parsing.

## Troubleshooting

- **Redirected to login locally:** leave Supabase env vars blank for local demo mode, or sign in with an email in `ALLOWED_EMAILS`.
- **Magic link says expired:** ignore it and use password login. Magic links are not the primary auth path.
- **Supabase email is blank / SMTP is not set up:** no action needed. Use password login with `VIZGRIND_LOGIN_PASSWORD`.
- **Login works in Supabase but returns to login:** make sure the email is included in `ALLOWED_EMAILS`, then redeploy after changing Vercel env vars.
- **API says too many attempts:** wait for the `Retry-After` window to pass, then try again.
- **AI returns fallback:** check `OPENAI_API_KEY` and model env vars.
- **Workout draft looks stale:** clear `localStorage` keys beginning with `vizgrind:draft:`.
- **RLS blocks writes:** confirm the row has `user_id = auth.uid()`.
- **Exercise library is empty in Supabase:** run `supabase/seed/exercise_library.sql`.
