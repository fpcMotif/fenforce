# CLAUDE.md

Twenty is an open-source CRM in a Bun workspace that Vite+ orchestrates. Main packages include `twenty-front` (React 18, Jotai, Linaria, Vite), `twenty-server` (NestJS, TypeORM, PostgreSQL, Redis, GraphQL), and `twenty-shared`. The workspace also includes `twenty-ui`, `twenty-sdk` (application SDK and CLI), and `twenty-e2e-testing` (Playwright).

Match the surrounding code. Adjacent files in the directory you edit beat any written rule and set local file naming.

## House rules

Where this repo differs from your defaults:

- Prefer event handlers over `useEffect` for state updates.
- Write full names (`fieldMetadata`, not `fm`).
- Use existing guards before writing your own. Import `isDefined`, `isNonEmptyArray`, and `isPlainObject` from `twenty-shared/utils`. Import `isNonEmptyString`, `isString`, `isNull`, and `isObject` from `@sniptt/guards`. Reimplementing an existing util is the most common AI-authored defect here.
- For Twenty product concepts, consult `packages/twenty-ui/src/icon/icon-dictionary.md` and use the canonical icon.
- Test behavior, not implementation. Query by user-visible text and roles, and use `@testing-library/user-event` for interactions.
- Packages are deep modules. Read `packages/README.md` before you add or import one.

## Commands

```bash
bunx jest path/to/file.spec.ts --config=packages/<pkg>/jest.config.mjs   # single test file (preferred)
bunx vitest run --root packages/twenty-ui --project unit <file>          # twenty-ui runs on vitest, not jest
```

## Gotchas

- **`twenty-shared/dist` is per-branch state nothing tracks.** After switching branches or editing `twenty-shared`, run `bunx vite-plus run --no-cache twenty-shared#build` before trusting any typecheck or test failure in a dependent package.
- **Task caching can serve a stale pass.** To verify a fix, run `bun check --no-script -b` in the package directly.
- **Do not commit translation catalogs unless translations are the task.** Running `lingui extract` or `compile` regenerates `packages/twenty-server/src/engine/core-modules/i18n/locales/*.po` and `locales/generated/*` whenever you touch any `msg` string. The i18n pipeline maintains them. Leave them out of your commit.
- **Upgrade commands** (`packages/twenty-server/src/database/commands/upgrade-version-command/`). CI and `twenty/upgrade-command-filename` enforce the version folder and timestamp rules. Include `up` and `down`. Never rewrite committed command logic. Keep command-only helpers and constants in the version folder, not in runtime modules. Never make runtime code branch on migration state. See `packages/twenty-server/docs/UPGRADE_COMMANDS.md`.
- **Entity file changes need a generated instance command.** Run `bunx vite-plus run twenty-server#database:migrate:generate --name <name> --type <fast|slow>` (slow adds a data-backfill step).
- For E2E login, click "Continue with Email" and use the prefilled credentials.
