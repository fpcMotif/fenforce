# CLAUDE.md

Twenty is an open-source CRM in a Bun workspace that Vite+ orchestrates. Main packages include `twenty-front` (React 18, Jotai, Linaria, Vite), `twenty-server` (NestJS, TypeORM, PostgreSQL, Redis, GraphQL), and `twenty-shared`. The workspace also includes `twenty-ui`, `twenty-sdk` (application SDK and CLI), and `twenty-e2e-testing` (Playwright).

Match the surrounding code. Adjacent files in the directory you edit beat any written rule and set local file naming.

## Gotchas

- **`twenty-shared/dist` is per-branch state nothing tracks.** After switching branches or editing `twenty-shared`, run `bunx vite-plus run --no-cache twenty-shared#build` before trusting any typecheck or test failure in a dependent package.
- **Task caching can serve a stale pass.** To verify a fix, run `bun check --no-script -b` in the package directly.
- **Do not commit translation catalogs unless translations are the task.** Extracting or compiling Lingui messages regenerates `packages/twenty-server/src/engine/core-modules/i18n/locales/`. Leave those files out of your commit.
- **Never rewrite committed upgrade command logic.** Lint and CI enforce the rest. See `packages/twenty-server/docs/UPGRADE_COMMANDS.md`.
- **Entity file changes need a generated instance command.** Run `bunx vite-plus run twenty-server#database:migrate:generate --name <name> --type <fast|slow>` (slow adds a data-backfill step).
- For E2E login, click "Continue with Email" and use the prefilled credentials.
