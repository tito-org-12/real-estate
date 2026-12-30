# Imitungo Market

Homes for sale and rent in Rwanda. A pnpm and Turborepo monorepo:

| Folder | What it is |
|---|---|
| `apps/web` | The website, dashboard and Admin (Next.js). Runs on Vercel. See `apps/web/AGENTS.md`. |
| `apps/server` | The API server (Hono). Runs on Render. Also runs the jobs: emails each minute, saved-search emails (every 5 minutes, daily, weekly), late agent replies every 10 minutes, and the weekly photo clean-up. |
| `packages/api` | The API calls (oRPC). `permissions.ts` says what each staff role can do; `homes/status.ts` how a home moves between statuses. |
| `packages/auth` | Sign-in with a 6-digit code by email (better-auth). |
| `packages/db` | Tables (Drizzle) and migrations (`src/migrations`). |

## Run it on your computer

```bash
pnpm install
cp apps/server/.env.example apps/server/.env   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
cp apps/web/.env.example apps/web/.env
docker compose up -d     # Postgres
pnpm db:migrate          # make the tables (also adds the first guides)
pnpm db:seed             # test homes for the local database only
pnpm dev                 # website on :3001, API on :3000
```

To sign in, enter any email: without `RESEND_API_KEY` the code is printed in the API server's terminal.
To open Admin, sign in once, then `pnpm make-admin you@example.com`. After that, add other staff in Admin → Staff.
Admin → Settings holds the rules: closing the site for repairs, two-step sign-in for staff, charging for plans.

## Changing the tables

Edit `packages/db/src/schema/*`, then `pnpm db:generate` and commit the new file in `packages/db/src/migrations`.
Render runs `pnpm db:migrate` before each deploy. Do not use `db:push` on the real database.

## Going live

Render (API, paid plan: `render.yaml`), Neon (a new database), Vercel (website), Resend (email, needs a domain),
Cloudinary (photos). Put each key in the service's settings, never in git. The settings each part needs are in
`apps/server/.env.example` and `apps/web/.env.example`.
