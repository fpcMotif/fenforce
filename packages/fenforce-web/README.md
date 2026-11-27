# fenforce-web

## At a glance

This package uses Bun 1.4.5 built-in commands to format, lint, and test code. We removed `oxlint-tsgolint`, `vitest`, `@effect/vitest`, and `vitest.config.ts`, and accepted explicit configuration and helper differences documented below. Application type checking (`tsc`, `@effect/tsgo`, `effect:verify`), dead-code analysis (`fallow`), environment safety (`varlock`), and Vite 8 plus StyleX production builds remain unchanged.

## Tooling comparison

| Concern | Previous tool | Bun runtime command | Package delta | Accepted differences |
| --- | --- | --- | --- | --- |
| Format | Standalone `oxfmt` config | `bun fmt --no-script --config .oxfmtrc.json` | None | Needs `--no-script` and explicit `--config` to ignore root config |
| Lint | `oxlint` + `oxlint-tsgolint` | `bun lint --no-script --type-aware --max-warnings=0` | Removed `oxlint-tsgolint` | Kept `oxlint` for config types; Bun prints different diagnostic format |
| Test | `vitest` + `@effect/vitest` | `varlock run -- bun test --environment=happy-dom` | Removed `vitest`, `@effect/vitest` | Preloads in-memory StyleX plugin and local `itEffect` helper |

## Formatting with bun fmt

`bun fmt` reads [`.oxfmtrc.json`](.oxfmtrc.json) natively and formats 77 repository files with zero Prettier delegation (`bun fmt --no-script --doctor`). The `fmt` and `fmt:check` scripts check 71 matched targets in 3 ms.

We accept three differences in daily formatting runs:

1. If you invoke formatting from a `package.json` script named `fmt`, pass `--no-script` so Bun avoids infinite script recursion.
2. Pass `--config .oxfmtrc.json` on the CLI, or Bun loads the parent monorepo [`.oxfmtrc.jsonc`](../../.oxfmtrc.jsonc) first.
3. Built-in `bun fmt` skips third-party Prettier plugins, so all rules must remain supported natively by Oxfmt.

## Linting with bun lint

`bun lint --no-script --type-aware --max-warnings=0` lints 68 source, test, config, and script files (180 ms in validation) with zero warnings or errors. Running `--doctor` reports 451 native rules, 19 JavaScript rules (18 from `ultracite` and 1 from `oxlint-plugin-complexity`), zero unrun rules, and no remaining dependency on `oxlint-tsgolint`.

We accept four differences in lint behavior and setup:

1. [`oxlint.config.ts`](oxlint.config.ts) still imports types and helpers from `oxlint`, so `oxlint`, `ultracite`, and `oxlint-plugin-complexity` stay in `devDependencies`.
2. Bun reports `@typescript-eslint/*`, `n/*`, and `eslint/getter-return` names alongside code excerpts instead of Oxlint box diagnostics. Config parity (`515` total entries) matches Oxlint, and `0` enabled rules fail to execute.
3. `bun lint` checks standard TypeScript type-aware rules and cannot detect Effect custom compiler diagnostics (`TS377001`), which `effect:check` and `effect:verify` enforce separately. It also excludes `@stylexjs/eslint-plugin` rules and excludes [`stylex.config.ts`](stylex.config.ts) and [`vite.config.ts`](vite.config.ts) because `@stylexjs/unplugin/vite` declares an `any` return type.

## Testing with bun test

`bun run test` executes `varlock run -- bun test --environment=happy-dom` across 17 test files (`49` passing tests, `1061` assertions, 559 ms in validation). Eight pure suites import `bun:test`, and nine Effect suites import `itEffect` from [`tests/effect-test.ts`](tests/effect-test.ts).

We accept four runtime differences from Vitest:

1. When `bun test` runs without Vite plugins, StyleX imports fail unless [`tests/stylex-preload.ts`](tests/stylex-preload.ts) preloads via [`bunfig.toml`](bunfig.toml). The preload wraps `@stylexjs/unplugin` (`framework: 'rollup'`, `treeshakeCompensation: false`) in a `Bun.plugin` hook targeting `src/**/*.ts`. It compiles classes in memory without extracting CSS files. Production CSS extraction and dev CSS serving stay verified by `bun run build` and `bun run proof:stylex`.
2. [`tests/effect-test.ts`](tests/effect-test.ts) provides `TestClock`, `TestConsole`, and `Scope` through `itEffect`. It logs `Cause.prettyErrors` on failure. Unlike `@effect/vitest`, it intentionally omits `it.layer`, `it.prop`, and `it.flakyTest` until a suite needs them.
3. Passing `--environment=happy-dom` in the `test` script sets one global DOM environment instead of per-file `@vitest-environment` comments. Callers invoking plain `bun test` directly without `--environment=happy-dom` skip DOM setup.
4. [`tsconfig.json`](tsconfig.json) adds `"types": ["bun"]` so tests and [`scripts/verify-stylex-proof.ts`](scripts/verify-stylex-proof.ts) resolve `bun:test` and `Bun.*` APIs. Browser bundle safety stays enforced by `verify-stylex-proof.ts`, which scans emitted `dist/assets/*.js` files for static or dynamic `node:` imports.

## Package commands

```sh
bun run fmt
bun run check
bun run build
bun run proof:stylex
```

1. Run `bun run fmt` to apply `.oxfmtrc.json` formatting across source, test, config, and script files.
2. Run `bun run check` to execute `env:check`, `i18n:compile`, `typecheck`, `effect:check`, `effect:verify`, `lint`, `fmt:check`, `analyze`, `test`, and `env:scan`.
3. Run `bun run build` to build the Vite 8 client bundle and hashed StyleX CSS.
4. Run `bun run proof:stylex` to verify contrast ratios, clean/warm build times, lazy chunks, and dev CSS delivery into [`test-results/stylex-proof.json`](test-results/stylex-proof.json).
