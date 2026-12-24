<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:

- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

## Project

Shelf organizes a family's documents, which are stored in Google Drive. It uses TanStack Start, React 19, Tailwind CSS 4 and Nitro. It uses Postgres through Drizzle, and Better Auth with Google sign-in. The Drive access model is not decided yet; ask before choosing one.

- Server-only modules live in `src/server` and end in `.server.ts`, so the build refuses to bundle them for the browser. Read env vars through `env.server.ts`.
- Attach `authMiddleware` from `src/server/auth-middleware.ts` to every server function that touches family data.
- Change the schema in `src/db/schema.ts`, then run `pnpm db:generate` and commit the migration in `drizzle/`. Never edit a migration that has been applied; never edit `src/db/auth-schema.ts` by hand (`pnpm auth:generate`).
- Tests that need a database use `createTestDb()` from `#/test/db.ts` and start with `// @vitest-environment node`.

## Before finishing a change

Run `pnpm check`, `pnpm typecheck` and `pnpm test`. Also run `pnpm build` after changing dependencies, routes or build config. `pnpm fix` corrects most lint and formatting errors.

## Conventions

- Use pnpm only.
- Import from `src` with the `#/` alias.
- Routes live in `src/routes`. Never edit `src/routeTree.gen.ts`; `pnpm dev` and `pnpm build` regenerate it.
- Name tests `*.test.ts(x)` and keep them next to the code. Inside `src/routes`, prefix the file with `-` so the router ignores it.
- The React Compiler is on, so don't add `useMemo`, `useCallback` or `memo` without a measured need.
- Nitro is a pinned release candidate. Don't upgrade it as part of other work.

## Family documents and secrets

- Never log document contents, file names, OAuth tokens or personal details, and never put them in error messages or test fixtures. Use made-up data in tests.
- Call Google Drive only from server code. Tokens and client secrets must never reach the browser.
- Route loaders also run in the browser. Put secrets and Drive access inside server functions or server routes, and check the user's access in each one, not only in route guards.
- Request the narrowest Google permissions that work.
- Never delete, move or change sharing on Drive files without explicit confirmation from the person using the app.
- Never put secrets in variables prefixed with `VITE_`; those are bundled for the browser. Add each new variable to `.env.example` with a placeholder.
