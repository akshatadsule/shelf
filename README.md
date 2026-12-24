# Shelf

A document organizer for our family, using files stored in Google Drive.

## Setup

You need Node 26 (`.node-version` is read by fnm) and pnpm, which Corepack
provides at the version pinned in `package.json`.

```bash
fnm use
corepack enable
pnpm install
cp .env.example .env.local
pnpm dev
```

The app runs at <http://localhost:3000>.

## Commands

| Command          | What it does                              |
| ---------------- | ----------------------------------------- |
| `pnpm dev`       | Start the dev server                      |
| `pnpm check`     | Check linting and formatting              |
| `pnpm fix`       | Fix linting and formatting where possible |
| `pnpm typecheck` | Check types                               |
| `pnpm test`      | Run tests once (`test:watch` to watch)    |
| `pnpm build`     | Build for production into `.output/`      |

A pre-commit hook runs Biome on staged files. CI runs check, typecheck, test
and build.

## Stack

TanStack Start and Router, React 19 with the React Compiler, Tailwind CSS 4,
Nitro, Biome with Ultracite, and Vitest.
