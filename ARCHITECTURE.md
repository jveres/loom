# Loom runtime architecture

Loom separates reactive graph updates, lifetime ownership, DOM reconciliation,
and optional integrations. The public entrypoints curate the API; internal
modules can share types without expanding those entrypoints.

## Module boundaries

Canonical family entrypoints curate the operations described in the
[API index](docs/api.md). Shared implementation stays internal.

| Module | Responsibility |
| --- | --- |
| `src/db/index.ts`, `types.ts` | Optional generic IndexedDB entrypoint and public contracts, consumed by applications. |
| `src/db/transaction.ts` | Bounded native requests and callback/commit lifetime, consumed by database handles. |
| `src/db/notifications.ts` | Reference-counted database notification bus, consumed by handles and queries. |
| `src/db/db.test.ts`, `bench/db-browser-checks.ts`, `scripts/check-db.mjs` | Node fault checks, real-browser contracts, and cross-tab/latency workloads, consumed by library qualification. |
| `docs/release-0.10.1.md` | Dependency-only patch release and checks, consumed by package users through the README. |
| `docs/release-0.11.0.md` | Key-only database reads, the `when`/`match` branch removal fix, the `bindValue` focus change, and release checks, consumed by package users through the README. |
| `docs/release-0.12.0.md` | Cross-layer runtime/DOM/SSR optimizations, the Loom Observatory demo, and release checks, consumed by package users through the README. |
| `docs/release-0.12.1.md` | Microtask-deferred eviction in `observerPool` for `observeIntersection` and `observeSize` reuse across synchronous stop/re-observe cycles, consumed by package users through the README. |
| `docs/release-0.12.2.md` | `onPress` in `loom/events` for unified tap/click activation with iOS ghost-click and ghost-focus suppression, consumed by package users through the README. |
| `docs/release-0.12.3.md` | `pointerKind` in `loom/browser`, the pointer in use for hover rules on touch-primary devices, consumed by package users through the README. |
| `docs/release-0.13.0.md` | Second cross-layer runtime, DOM, SSR, model, and database performance pass and bundle-budget updates, consumed by package users through the README. |
| `docs/release-0.10.0.md` | Release changes and qualification limits, consumed by package users through the README. |
| `docs/db.md` | Public generic database guide and design rationale, consumed by package users. |
| `index.html`, `demo/main.tsx`, `demo/styles.css` | Loom Observatory interactive showcase of reactive telemetry, subtree pause/resume, atomic LIS moves, and streaming `morph`; not part of the package. |
| `db/index.html`, `demo/db/`, `scripts/check-db-demo.mjs` | Stockroom demo of the public database API and its three-engine UI check; not part of the package. |
| `src/index.ts` | Public reactive primitives and helper exports. |
| `src/loom.ts` | Reactive nodes, bitflag node/lifecycle state, lazy symbol-cached direct `StateNode` resolution for `mutate`/`trigger`, tracking context, scheduler, computed recovery, and scope operations that coordinate effect queues. |
| `src/jsx-props.ts` | Shared JSX prop and attribute helpers (`cssPropName`, `isAriaAttr`, `propsWithoutKey`) used across DOM and HTML runtimes. |
| `src/core/tracking.ts` | Small untrack callback hook; active tracking state stays local to the reactive engine. |
| `src/core/lifetime.ts` | Terminal manual/signal lifetime and all-cleanup-before-error behavior. |
| `src/core/graph.ts` | Vendored dependency-graph algorithm; preserve its upstream control flow. |
| `src/core/scope-ownership.ts` | Scope/resource types, indexed removal, transition-guarded pause counts, terminal resource stop, and resource traversal. |
| `src/core/errors.ts` | Shared synchronous-callback guard (`SyncResult`, `isPromiseLike`, `ignorePromiseRejection`), single-error rethrow, and multi-error aggregation. |
| `src/dom/index.ts` | DOM factories, bindings, dynamic slots, and public list adapters. |
| `src/dom/keyed-reconcile.ts` | Single-pass key validation and identity fast paths, per-element item baselines, staged row construction, item updates, placement, and outgoing-row cleanup. |
| `src/dom/place.ts` | Contiguous-region fast path, prefix/suffix + 1-move/2-swap reorder fast paths, and minimum-move LIS fallback. |
| `src/dom/morph.ts` | Positional zero-allocation live HTML reconciliation with `data-key` matching, protected subtrees, and cursor preservation. |
| `src/dom/ownership-base.ts` | Node-owned resources, construction rollback, resource groups, and subtree disposal. |
| `src/dom/ownership.ts` | Adapter between raw reactive effects and DOM ownership. |
| `src/dom/virtual-list.ts` | Standalone fixed-height windowing, using only the small ownership layer. |

Scope ownership imports reactive types only. Scope creation, active-scope
registration, stop orchestration, and resume flushing remain in `loom.ts` because
they coordinate scheduler state. This keeps ownership traversal independent
without adding a runtime import cycle or an injected scheduler abstraction.

Reactive nodes encode both their node kind (`Computed`, `Source`) and effect
lifecycle state (`Paused`, `Deferred`) in the upper bits of `node.flags` alongside
the graph's lower 6 propagation bits (`Mutable`, `Watching`, `RecursedCheck`,
`Recursed`, `Dirty`, `Pending`). `EffectNode` instances are initialized with a
fixed monomorphic shape, and hot paths gate metadata access behind `inspectHooks`
and `runtimeHooks` so unobserved nodes pay zero missing-property lookups.

The deferred lane, inspection, async helpers, and devtools remain optional.
The graph algorithm is unchanged by the consolidation. Bundle checks cover minimal
core, full core, inspection/deferred/async/watchSettled combinations, minimal DOM,
and standalone windowing (`scripts/size.mjs`), plus one budget per package family
(`api/bundle-budgets.json`).

## Ownership and disposal

An effect can belong to an ambient scope and, when created inside another
effect, to that effect's rerun lifetime. DOM bindings clear the parent-effect
context before construction and register with their owning node. They do not inherit the ambient scope. Scope metadata can label a binding
without controlling its lifetime. `untrack()` clears reactive tracking and
parent-effect ownership; it does not escape the ambient scope.

Scope pause counts include paused ancestors. `bumpPausedCount` propagates effect
pause state only when a scope's `pausedCount` transitions between `0` and `1`,
and an effect's `Paused` bitflag tracks whether either its owning scope or its
DOM subtree is paused. Independently paused descendants stay paused when an
ancestor resumes. Resource traversal snapshots registrations before invoking user
callbacks, because a callback can stop itself or another resource. Stops mark
ownership terminal before cleanup and detach registrations in constant time.

Public `source()` created in a scope cannot reconnect while that scope is paused
or after it stops. Internal pooled reads use subscriber-owned `sharedSource()`;
one consumer scope cannot terminate another consumer's producer. Paused
subscriptions still retain shared producers.

Node ownership performs descendant-first subtree disposal. A resource group
provides collective teardown while retaining granular removal: stopped entries
leave the arena immediately, including bindings stopped through their returned `Stop`.
Registration ordinals remain independent of array slots so removal cannot alter
ordered group cleanup.

The construction journal is separate from a resource group's lifetime arena.
Nested construction can roll back newly created node resources without requiring
nested public groups. Cleanup attempts all applicable work before surfacing
errors. DOM cleanup preserves a single thrown value, including `undefined`, and
aggregates multiple failures. Scope operations preserve their existing first-error
contract; they do not use the DOM aggregation helper.

## Tracking and equality

State writes and successful computed values use strict equality. Computed
failures remain retryable after invalidation; recovery is observable even when
the recovered value equals the last successful value.

`weakMemo()` reads its version and computes misses untracked. `revisions.read()`
tracks, while pruning runs untracked and retains subscribed cells. A pruned
counter restarts at zero, so callers must discard untracked caches for retired
paths separately. Typed keyed-state schemas constrain string keys and values;
`value()` stores functions literally and `factory()` creates custom states.

Keyed-list item reads and key selection track during reconciliation. Renderers
and item-update callbacks run untracked and cannot add structural dependencies. Use node-owned bindings
for ongoing row updates. Optional `update(node, item, previous)` callbacks run
untracked when an existing key receives an item that differs by strict equality.
Without that callback, existing rows retain their original bindings and the
reconciler does not retain previous items.

## Reconciliation guarantees

Both keyed APIs validate all identities before rendering. New resources are
staged until placement succeeds, then item baselines commit before outgoing-row
cleanup. Failed construction preserves the prior baseline for retry. Arbitrary
callback side effects and DOM writes are outside the rollback journal, so update
callbacks must be safe to repeat.

Contiguous regions avoid placement maps and unrelated sibling scans. Reorders
use the existing LIS algorithm to minimize moves; unmanaged siblings remain
outside Loom's ownership. Atomic DOM moves preserve browser state where the
platform supports them, with `insertBefore()` as the fallback.

Virtual lists cache only completed scroll windows. Every scroll pass reads
geometry, but unchanged bounds and revision skip source traversal. `refresh()`
still scans source keys; `setItems()` advances the revision and refreshes visible
content. Failed passes remain retryable.

## Verification and history

The [refactor plan](docs/refactor-plan.md) records each stage and its checks.
[Benchmark documentation](bench/README.md) describes workloads, reproduction,
measured gains, and limits. Keep benchmark history there rather than embedding
one-machine timing claims in runtime comments.
