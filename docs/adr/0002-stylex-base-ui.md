# Adopt StyleX in fenforce-web and retain Linaria in Twenty baseline

Status: accepted for `packages/fenforce-web` under [#78](https://github.com/fpcMotif/fenforce/issues/78) and [#79](https://github.com/fpcMotif/fenforce/issues/79); `Twenty baseline` retains Linaria and Base UI until cutover.

The existing M1 preview in `Twenty baseline` ships 863 lines of unscoped global CSS locked to light mode. We adopt StyleX with `@effect/ui-kit` inside the standalone `packages/fenforce-web` package, while keeping Linaria and Base UI untouched in `Twenty baseline`. The isolated `Account` surface proof passes contrast, extracted CSS, multi-locale RTL, and lazy-chunk checks without disrupting live M1 routes.

## Considered options

We compared three paths before opening follow-up migration work on `packages/fenforce-web`:

1. Keep Linaria and Base UI inside the new `@effect/ui` package. That choice adds CSS-in-JS transform wiring to a non-React runtime without adding dark-mode tokens.
2. Rewrite all styles in `Twenty baseline` at once. That choice stalls active CRM work and mixes styling risk with ongoing M1 feature delivery.
3. Adopt StyleX in `packages/fenforce-web` after a one-surface proof while staging migration. This isolates build risk behind strict compiler gates and leaves `Twenty baseline` intact until route cutover.

## Proof evidence and remaining gates

The proof suite in [`verify-stylex-proof.ts`](../../packages/fenforce-web/scripts/verify-stylex-proof.ts) measures built output and dev-server CSS serving across `packages/fenforce-web`:

- Light tokens reach `6.70` text contrast and `4.83` UI contrast. Dark tokens reach `7.64` text contrast and `4.39` UI contrast against WCAG AA thresholds (`4.5` and `3.0`).
- Vite `8.4.0` completes a clean build in `736 ms` and a warm build in `634 ms`.
- Production CSS extracts to `11,903` bytes (`2,925` bytes gzip) across `646` lines versus `863` lines in [`ConvexCompaniesPreview.css`](../../packages/twenty-front/src/pages/convex-preview/ConvexCompaniesPreview.css) and [`SalesProjects.css`](../../packages/twenty-front/src/pages/convex-preview/SalesProjects.css).
- Production JavaScript outputs a `530,926`-byte entry chunk (`171,929` bytes gzip) alongside lazy chunks (`805` bytes and `1,210` bytes).
- The Vite dev server returns `/virtual:stylex.css` (`8,013` bytes) with HTTP `200` on HTML and module requests.
- Six Lingui catalogs (`en`, `zh-CN`, `zh-TW`, `pseudo-en`, `ar-SA`, `he-IL`) pass with RTL `DirectionProvider` and invariant `Format preferences`.
- Package verification passes `49` `bun test` tests, `bun lint --type-aware`, `@effect/tsgo`, and `fallow`.

Three ADR 0002 gates stay open for later migration slices:

1. Wire `@stylexjs/eslint-plugin` rules alongside `bun lint` and `oxlint`.
2. Automate a live file-edit HMR refresh check in the Vite dev server.
3. Verify extracted static CSS and lazy route chunks through `deployments/cloudflare-front` in [#87](https://github.com/fpcMotif/fenforce/issues/87).

## Consequences and trade-offs

Lingui remains the translation layer across both frontends under [ADR 0001](0001-retain-lingui.md). `Twenty baseline` retains Linaria and Base UI until every consumer reaches `Feature parity` and moves off React. This plan accepts dual styling toolchains during transition until [#87](https://github.com/fpcMotif/fenforce/issues/87) and [#90](https://github.com/fpcMotif/fenforce/issues/90) remove legacy assets. We reverse this choice back to Linaria if Cloudflare delivery, live HMR refresh, or StyleX lint gaps block M1 cutover.

## References

- [StyleX proof runner](../../packages/fenforce-web/scripts/verify-stylex-proof.ts).
- [fenforce-web Bun runtime notes](../../packages/fenforce-web/README.md).
- [Feature and acceptance migration maps](../migration/README.md).
- [Official StyleX Vite and React integration](https://stylexjs.com/docs/learn/installation/vite/vite-react).
- [Base UI scope and styling independence](https://base-ui.com/react/overview/about).
