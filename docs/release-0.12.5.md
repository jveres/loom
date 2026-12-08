# Loom 0.12.5

Version 0.12.5 updates the repository development dependencies, keeps lint
warning-free under Biome 2.6.10, and rebuilds the committed `dist/loom`
bundles with Vite 8.4.1. There are no runtime or public API changes from
[v0.12.4](release-0.12.4.md).

## What changed

The dependency updates and follow-up housekeeping touch tooling, demo styles,
and generated bundles:

- **Development dependencies**: updates `@biomejs/biome` (`2.6.6` to `2.6.10`,
  including the `biome.json` schema), `@types/node` (`^26.6.6` to `^26.6.11`),
  `playwright` (`1.65.0` to `1.65.2`), `vite` (`8.3.6` to `8.4.1`), and
  `vitest` (`^5.1.0` to `^5.1.2`), and refreshes `pnpm-lock.yaml`.
- **Demo CSS specificity ordering**: reorders button and `.latest` rules in
  `demo/db/styles.css` and `demo/live/styles.css` to satisfy Biome 2.6.10's
  `noDescendingSpecificity` rule with zero warnings.
- **Distribution rebuild**: regenerates `dist/loom` chunks with Vite 8.4.1;
  all bundle-size and family budgets remain within limits.

## Checks

All repository verification gates pass with the updated toolchain:

- `pnpm install --frozen-lockfile`, `pnpm run lint` (0 errors, 0 warnings),
  `pnpm run check`, and `pnpm test` (61 files, 629 tests).
- `pnpm run build`, `pnpm run size`, `pnpm run check:api`,
  `pnpm run check:package`, `pnpm run samples`, and `pnpm run build:demo`.
- `pnpm run check:browser`, `pnpm run check:db`, and `pnpm run check:db-demo`
  across Chromium, Firefox, and WebKit. Native Safari and physical iOS remain
  manual checks.

Install with `pnpm add github:jveres/loom#v0.12.5`.
