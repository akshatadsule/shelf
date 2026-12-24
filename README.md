# Shelf

A document organizer, using files stored in Google Drive.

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

The app runs at <http://localhost:3000>. Every page except `/login` needs a
Google account listed in `ALLOWED_EMAILS`; restart the app after changing it.

### Google sign-in

In the [Google Cloud console](https://console.cloud.google.com/auth/overview):

1. Create a project and set up the Google Auth Platform with an External
   audience.
2. Add no scopes. Shelf asks only for `openid`, `email` and `profile`, so the
   app can stay in Testing and nobody needs to be added as a test user.
3. Under Clients, create a Web application client with the redirect URI
   `<BETTER_AUTH_URL>/api/auth/callback/google`, for example
   `http://localhost:3000/api/auth/callback/google`.
4. Copy the client ID and secret into `.env`.

Google accepts plain `http` only for localhost, and refuses LAN IP addresses and
private hostnames. On the home server, `BETTER_AUTH_URL` must be an `https` URL
on a public domain, such as a `*.ts.net` name from Tailscale Serve, and people
must open the app at exactly that URL.

## Running on the home server

```bash
cp .env.example .env   # set BETTER_AUTH_URL to the URL people will use
docker compose up -d --build
```

This starts Postgres, applies migrations, then serves the app on port 3000
(set `WEB_PORT` to change it).
Add `--profile tunnel` (and `TUNNEL_TOKEN`) to also run the Cloudflare Tunnel.

If `cloudflared` already runs on the host, skip that profile. Set
`WEB_PORT=127.0.0.1:3001` and add a public hostname to the tunnel that points
to `http://localhost:3001`.

### Deploying automatically

`deploy/` holds a systemd user timer that checks `main` every three minutes.
When a new commit has passed CI, it builds the images, backs up the database,
applies migrations and restarts the app. It needs `gh`, signed in, and runs in
its own clone, because each deploy discards local changes there:

```bash
git clone https://github.com/AkshatAdsule/shelf.git ~/.local/share/shelf
cd ~/.local/share/shelf
touch .deploy-clone
install -m 600 /path/to/your/.env .env
mkdir -p ~/.config/systemd/user
cp deploy/shelf-deploy.{service,timer} ~/.config/systemd/user/
loginctl enable-linger   # keep running while logged out
systemctl --user daemon-reload
systemctl --user enable --now shelf-deploy.timer
```

- Read the log: `journalctl --user -u shelf-deploy`
- Pause: `systemctl --user stop shelf-deploy.timer`
- Retry a failed commit, or redeploy after editing `.env`:
  `systemd-run --user --pipe -p KillMode=process ~/.local/share/shelf/deploy/deploy.sh --force`

The last 10 database backups are in `~/.local/state/shelf-deploy/backups`. They
contain family data. A failed deploy is not rolled back automatically.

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
