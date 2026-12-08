# Loom 0.13.0

Version 0.13.0 delivers a comprehensive performance pass across the reactive
core, deferred lane, keyed DOM reconciliation, node ownership, live HTML
morphing, server-side HTML serialization, revision and model caches, and
IndexedDB transactions. There are no public API breaks and no new runtime
dependencies from [v0.12.5](release-0.12.5.md).

## Runtime, DOM, SSR, and model performance

Every subsystem hot path reduces per-operation allocations, hidden-class
transitions, exception-frame overhead, and redundant DOM or collection lookups:

- **Core reactivity and scope lifecycle (`loom`, `loom/defer`)**: aligns
  reactive node field offsets while keeping `EffectNode` at 48 bytes via
  bitflags (`DeferredQueued`, `HasRelease`, `DirectPaused`), removes rest-array
  allocations in `state()` and `writable()`, flattens nested `try/finally`
  blocks out of `effect()`, `runEffect()`, `updateComputed()`, `stopEffect()`,
  and `flush()`, fast-exits `unwatched()` on plain `StateNode` unlinks, inlines
  flat effect queueing in `notify()`, fuses `bumpPausedCount()` with
  `flushScope()` during `scope.resume()`, reuses a shared watcher with a
  constant symbol for `mutate()` and `trigger()`, and replaces tuple
  allocations in `loom/defer` with unboxed parallel heap arrays. Production
  `create-stop/10000-effects` drops from `0.257 ms` to `0.217 ms` (`1.18×`),
  `trigger/50000` drops from `1.345 ms` to `1.216 ms` (`1.11×`), scoped
  `write -> effect` rises `33.6%` (`15.94M` to `21.30M hz`), and 50-deep paused
  scope resume rises `38.5%` (`619` to `858 hz`).
- **Keyed DOM reconciliation, ownership, and morphing (`loom/dom`)**: replaces
  DOM wrapper expando symbols in `reconcileKeyed()` with a cached `RowEntry`
  table, three constant-time slot hints (same slot, delta-shifted slot, and
  reversed slot), a zero-allocation `unchanged` fast path, a `Set`-free
  single-insertion check, and a flat outgoing scan. `positionOrdered()` caches
  `parent.moveBefore` per pass, `runOwned()` and `ownStoppableResource()` cut
  per-binding closure and hidden-class overhead on leaf nodes, `applyProps()`
  fast-paths `isSvgTag()` and event/form checks, `cssPropName()` memoizes
  camelCase lookups, and `morph()` extends zero-allocation positional walks to
  `{ skip }` trees on elements without direct skipped children. In Headless
  Chromium 159, 1,000-row `keyed/unchanged` drops from `0.0273 ms` to
  `0.0158 ms` (`1.73×`), `keyed/append` drops `21.5%`, `keyed/prepend` drops
  `18.9%`, `group/remove-900-of-1000` drops `13.9%`, and 150-chunk streaming
  `morph()` drops from `43.6 ms` to `36.3 ms` (`2.79×` faster than Idiomorph).
- **Server-side HTML serialization (`loom/html`, `loom/html/jsx-runtime`)**:
  rewrites `escapeText()` as a `charCodeAt()` slice loop (`1.73×` faster on
  mixed entity strings, `0.0281 ms` to `0.0162 ms`), replaces computed-symbol
  object literals in `unsafeHtml()` with prototype-verified `HtmlBox`
  instances, fast-paths numeric children in `renderToString()`, and adds
  bounded metadata caches for attributes, CSS properties, and JSX tags
  (`html-jsx/200-cards` improves `1.46×`, `0.2968 ms` to `0.2029 ms`, and
  `serializeAttributes/200-rich` improves `1.40×`).
- **Model caches and IndexedDB (`loom/model`, `loom/db`)**: defers `state()`
  allocation in `revisions.read()` on untracked non-inspected reads and clears
  unmaterialized tables in constant time during `prune()` (`revisions/churn-1000`
  improves `1.94×`, `0.1225 ms` to `0.0630 ms`), collapses double `WeakMap`
  lookups in `weakMemo()`, avoids cache-hit closure allocations in
  `keyedStates.value()`, eliminates per-key `Set` allocations in
  `loom/db` transactions, and removes `Set`-spread allocations during
  `NotificationBus` invalidation.

## Bundle budgets and verification

Select family budgets in `api/bundle-budgets.json` and app gates in
`scripts/size.mjs` move modestly on 128-byte boundaries to accommodate the
lookup caches and specialized fast paths while keeping minimal
`state + computed + effect` at `3,262 B` gzip (budget `3,500 B`) and full
`loom` core at `5,465 B` gzip (budget `6,000 B`).

All repository verification gates pass:

- `pnpm run lint` (0 errors, 0 warnings), `pnpm run check` (strict TypeScript
  7), and `pnpm test` (61 files, 629 tests).
- `pnpm run build`, `pnpm run size`, `pnpm run check:api`,
  `pnpm run check:package`, `pnpm run samples`, and `pnpm run build:demo`.
- `pnpm run check:browser`, `pnpm run check:db`, and `pnpm run check:db-demo`
  across Chromium, Firefox, and WebKit, including both Chromium forced-GC
  zero-retention checks.

Install with `pnpm add github:jveres/loom#v0.13.0`.
