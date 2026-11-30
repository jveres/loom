# Loom 0.12.4

Version 0.12.4 optimizes hot paths in `loom` (`watch`) and `loom/browser`
(`observerPool` and `observeIntersection`) for virtualized scrolling and
high-frequency observer workloads.

## What changed

- **`observerPool` (`loom/browser`)**: stores a single callback directly per
  target instead of allocating a `Set` and wrapper closure for every element,
  promotes to a `Set` only when a target has multiple registrations (still
  preserving independent teardown for duplicate identical callbacks), and wraps
  each observer batch in a single outer `untrack()` call instead of allocating
  a per-entry closure and snapshot array.
- **`observeIntersection` (`loom/browser`)**: memoizes `rootMargin`
  normalization in a bounded `Map`, fast-paths omitted and numeric `threshold`
  options without sorting/filtering arrays, and unifies viewport and rooted
  pool maps in one host `WeakMap`.
- **`watch` (`loom`)**: invokes `onChange(value, prior)` directly under
  suspended tracking instead of allocating a closure for `untrack()` on every
  change.

## Checks

The full `loom/browser` family grows by 32 gzip bytes (6,111 to 6,143 B),
within its 6,144-byte budget; `loom` core grows by 2 gzip bytes (5,023 to
5,025 B); all family and app budgets remain unchanged.

Qualified with `pnpm run lint`, `pnpm run check`, `pnpm test` (61 files, 629
tests), `pnpm run build`, `pnpm run size`, `pnpm run check:api`,
`pnpm run check:package`, and `pnpm run samples`.

Install with `pnpm add github:jveres/loom#v0.12.4`.
