# Shelf

A document organizer for our family, using files stored in Google Drive.

## Setup

You need Node 26 (`.node-version` is read by fnm) and pnpm, which Corepack
provides at the version pinned in `package.json`.

```bash
fnm use
corepack enable
pnpm install
cp .env.example .env   # then fill in the values
pnpm db:up             # Postgres in Docker, on localhost:5432
pnpm db:migrate
pnpm dev
```

The app runs at <http://localhost:3000>. Sign-in needs a Google OAuth client
whose redirect URI is `<BETTER_AUTH_URL>/api/auth/callback/google`, and your
email in `ALLOWED_EMAILS`.

## Running on the home server

```bash
cp .env.example .env   # set BETTER_AUTH_URL to the URL people will use
docker compose up -d --build
```

This starts Postgres, applies migrations, then serves the app on port 3000.
Add `--profile tunnel` (and `TUNNEL_TOKEN`) to also run the Cloudflare Tunnel.

## Database

The schema lives in `src/db/schema.ts`; Better Auth's tables are generated
into `src/db/auth-schema.ts` by `pnpm auth:generate`. After changing either,
run `pnpm db:generate` to write a migration into `drizzle/`, review it, and
commit it. Seed data goes in a custom migration
(`pnpm db:generate --custom --name <name>`).

Tests that need a database use `createTestDb()` from `src/test/db.ts`, an
in-memory Postgres (PGlite) with every migration applied, so they don't need
Docker.

## Commands

| Command            | What it does                              |
| ------------------ | ----------------------------------------- |
| `pnpm dev`         | Start the dev server                      |
| `pnpm check`       | Check linting and formatting              |
| `pnpm fix`         | Fix linting and formatting where possible |
| `pnpm typecheck`   | Check types                               |
| `pnpm test`        | Run tests once (`test:watch` to watch)    |
| `pnpm build`       | Build for production into `.output/`      |
| `pnpm db:up`       | Start Postgres in Docker                  |
| `pnpm db:migrate`  | Apply migrations                          |
| `pnpm db:generate` | Write a migration from schema changes     |
| `pnpm db:studio`   | Browse the database                       |

A pre-commit hook runs Biome on staged files. CI runs check, typecheck, test
and build.

## Stack

TanStack Start and Router, React 19 with the React Compiler, Tailwind CSS 4,
Nitro, Postgres with Drizzle, Better Auth (Google sign-in), Zod, Biome with
Ultracite, Vitest, and Docker Compose.
