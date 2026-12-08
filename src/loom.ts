import {
  ignorePromiseRejection,
  isPromiseLike,
  type SyncResult,
  throwCollected,
} from "./core/errors.js";
import {
  createReactiveSystem,
  type Link,
  type ReactiveNode,
} from "./core/graph.js";
import {
  bumpPausedCount,
  type OwnedScopeResource,
  type ScopeNode,
  type ScopeResource,
  stopScopeResource,
  swapRemove,
  walkResources,
} from "./core/scope-ownership.js";
import { installUntrack } from "./core/tracking.js";

const Mutable = 1;
const Watching = 2;
const RecursedCheck = 4;
const Recursed = 8;
const Dirty = 16;
const Pending = 32;
const HasChildEffect = 64;
const Paused = 128;
const Deferred = 256;
const Computed = 512;
const Source = 1024;
const DeferredQueued = 2048;
const HasRelease = 4096;
const DirectPaused = 8192;

export interface State<T> {
  (): T;
  (next: T): void;
}

export type Read<T> = () => T;
export type Stop = () => void;
// A scope handle: dispose all owned effects, or suspend/resume their runs as a group.
export interface Scope {
  readonly stop: Stop;
  readonly pause: () => void;
  readonly resume: () => void;
}
export type EffectFn = () => void;
// Global effect error boundary (see configure). Receives the throw and, when inspection is on, the
// offending node. Without one set, a throwing effect propagates to whatever triggered the run.
export type ErrorHandler = (error: unknown, node?: NodeInfo) => void;
// Wire an external producer to `set`; return a teardown run when the source goes unobserved.
export type SourceConnect<T> = (set: (value: T) => void) => Stop;
export type NodeKind = "state" | "computed" | "effect";

// Shared creation options for every primitive. `effect` adds `target`, `defer`, and `maxStale`
// (see EffectOptions); the others (state/computed/props/source/poll/scope) take NodeOptions directly.
export interface NodeOptions {
  readonly internal?: boolean;
  readonly label?: string;
}

export interface EffectOptions extends NodeOptions {
  readonly target?: object;
  /**
   * Run this effect in the deferred lane (requires `import "loom/defer"` once at startup):
   * re-runs happen off the critical path (idle-first,
   * coalesced) instead of in the synchronous flush. The initial run is still synchronous (so deps
   * are tracked and the first output is immediate); only re-runs defer. Coalesced means it sees the
   * latest value, NOT every transition — use a channel for every-transition.
   */
  readonly defer?: boolean;
  /**
   * Deferred lane only: the guaranteed-refresh floor in ms — runs when idle, but at least this often
   * under sustained load. Default 200ms. Best-effort, not hard real-time: an app task longer than
   * this delays everything.
   */
  readonly maxStale?: number;
}

/**
 * Schedules a deferred drain to run no later than `maxStale` ms, preferring idle time, passing it a
 * `hasBudget()` to poll so it can yield mid-drain. Returns a cancel. Override via
 * configure({ deferScheduler }) — e.g. a synchronous one in tests, a no-op on the server.
 */
export type DeferScheduler = (
  drain: (hasBudget: () => boolean) => void,
  maxStale: number,
) => () => void;

// The identifying fields of a reactive node — the lean shape a `configure({ onError })` boundary gets
// to name the culprit, without pulling the full inspect surface (loom/observe) into the core import.
export interface NodeInfo {
  readonly id: number;
  readonly kind: NodeKind;
  readonly label: string;
}

// An effect body that returns a cleanup run before each re-run and on dispose (see effect()).
// Exported so callers can name the contract, not just satisfy it.
export type CleanupEffectFn = () => Stop;
type InternalEffectFn = () => unknown;

type PropKey<T extends object> = Extract<keyof T, string>;

export type Props<T extends object> = {
  readonly [K in PropKey<T>]: State<T[K]>;
};

export type NodeBase = ReactiveNode & {
  deps?: Link | undefined;
  depsTail?: Link | undefined;
  meta?: InspectMeta | undefined;
  subs?: Link | undefined;
  subsTail?: Link | undefined;
};

export interface StateNode<T> extends NodeBase {
  currentValue: T;
  pendingValue: T;
  source?: State<unknown> | undefined;
}

// A lazy external source: a state-shaped value signal that runs `connect` when it gains its first
// subscriber and the returned `disconnect` when it loses its last (see sourceOper / unwatched).
interface SourceNode<T> extends StateNode<T> {
  connect: SourceConnect<T>;
  disconnect: Stop | undefined;
  active: boolean;
  generation: number;
  scope?: ScopeNode | undefined;
  stopped?: boolean;
}

export interface ComputedNode<T> extends NodeBase {
  value: T | undefined;
  getter(previousValue?: T): T;
  // A failed evaluation is cached until invalidation, separately from the last
  // successful value. The wrapper also represents `throw undefined`.
  failure?: { readonly error: unknown } | undefined;
}

interface EffectNode extends NodeBase {
  fn: InternalEffectFn;
  cleanup: Stop | undefined;
  /** Internal group unlink, installed only for effects captured by a DOM resource group. */
  releaseOwnership?: Stop | undefined;
  // The scope that owns this effect (for collective stop/pause/resume), if any, and this effect's
  // slot in scope.effects — so a manual stop can swap-remove in O(1) instead of leaking the dead node.
  scope: ScopeNode | undefined;
  scopeIndex: number;
  directPausedCount?: number | undefined;
  deferredQueued?: boolean; // currently in deferredQueue (O(1) dedup, replaces an includes() scan)
  maxStale?: number; // deferred lane: guaranteed-refresh floor in ms
  // Deferred lane: absolute fire-by time (now()+maxStale) stamped at enqueue. A leftover from a
  // budget-exhausted drain reschedules with the time REMAINING to this, not a fresh maxStale — so
  // sustained load can't stretch staleness past the documented floor.
  deferDeadline?: number;
}

export interface InspectMeta {
  readonly id: number;
  readonly internal: boolean;
  readonly kind: NodeKind;
  readonly label: string;
  readonly target: WeakRef<object> | undefined;
  disposed: boolean;
  runs: number;
  group?: number; // props() group id (set by props() when inspection is on)
  key?: string; // property key within that group
}

// The deferred-lane seam. loom.ts routes a deferred effect's re-run through `lane.enqueue`; the
// implementation (queue, drain, scheduler) lives in ./core/defer.ts and installs itself when that
// module loads — apps that never use { defer: true } bundle none of it. A property on a stable
// const object (not a live `let` binding): one property load per call in every module system, with
// no per-call live-binding getter. `scheduler` carries the configure({ deferScheduler })
// override to the lane.
export const deferredLane: {
  enqueue: ((node: EffectNode) => void) | undefined;
  scheduler: DeferScheduler | undefined;
} = { enqueue: undefined, scheduler: undefined };

let cycle = 0;
let runDepth = 0;
let batchDepth = 0;
let notifyIndex = 0;
let queuedLength = 0;
let flushing = false;
let activeSub: NodeBase | undefined;
let activeScope: ScopeNode | undefined;
const queued: Array<EffectNode | undefined> = [];
const defaultMaxStale = 200; // ms, for a deferred effect that doesn't set its own
let liveScopes = 0; // non-internal scopes alive now (for inspectResources; off the reactive path)
let liveScopeResources = 0;
let onError: ErrorHandler | undefined;
// The inspection subsystem's seam. core/inspect.ts installs these when it is loaded (any import
// of loom/observe); until then every hook site is an undefined-check no-op and none of the
// registry/metadata machinery is even bundled. `inspectRequested` buffers a configure({ inspect })
// made before the module loaded (e.g. dynamic import ordering).
export interface InspectHooks {
  register(
    node: NodeBase,
    kind: NodeKind,
    options: NodeOptions | EffectOptions | undefined,
  ): InspectMeta | undefined;
  unregister(id: number): void;
  setEnabled(on: boolean): void;
  nextGroup(): number;
  /** Dev diagnostics: a tracked run wrote `node` — warn if the writer also subscribes to it. */
  trackedWrite?(node: NodeBase, writer: NodeBase): void;
}
let inspectHooks: InspectHooks | undefined;

/** @internal Optional observability hooks installed by loom/observe. */
export interface RuntimeHooks {
  create(meta: InspectMeta | undefined): void;
  read(node: NodeBase, sub: NodeBase): void;
  write(
    node: StateNode<unknown>,
    previous: unknown,
    next: unknown,
    writer: NodeBase | undefined,
  ): void;
  compute(node: ComputedNode<unknown>): void;
  effect(node: EffectNode): void;
  beginFlush(): number | undefined;
  endFlush(appBatchSize: number, startedAt: number): void;
  dispose(node: EffectNode): void;
}
let runtimeHooks: RuntimeHooks | undefined;

export function installRuntimeHooks(hooks: RuntimeHooks): void {
  runtimeHooks = hooks;
}
let inspectRequested = false;
export function installInspectHooks(hooks: InspectHooks): void {
  inspectHooks = hooks;
  if (inspectRequested) hooks.setEnabled(true);
}
// Read-only seams for core/inspect.ts (not part of the public barrel).
export function ambientOptions(): NodeOptions | undefined {
  return activeScope?.options;
}
export function liveScopeCount(): number {
  return liveScopes;
}

const { link, unlink, propagate, checkDirty, shallowPropagate } =
  createReactiveSystem({
    update(node) {
      if (node.flags & Computed)
        return updateComputed(node as ComputedNode<unknown>);
      return updateState(node as StateNode<unknown>);
    },
    notify(node) {
      // Paused effects stay dirty and catch up on resume.
      const flags = node.flags;
      if (!(flags & (Paused | Deferred))) {
        if (node.subs === undefined) {
          queued[queuedLength++] = node as EffectNode;
          node.flags = flags & ~Watching;
        } else {
          queueEffect(node as EffectNode);
        }
      } else if (!(flags & Paused)) {
        (deferredLane.enqueue as (node: EffectNode) => void)(
          node as EffectNode,
        );
      }
    },
    unwatched(node) {
      const flags = node.flags;
      if (flags === Mutable) return;
      if (flags & Computed) {
        if (node.depsTail !== undefined) {
          node.flags = Computed | Mutable | Dirty;
          disposeDeps(node as ComputedNode<unknown>);
        }
      } else if (flags & Source) {
        disconnectSource(node as SourceNode<unknown>);
      } else if (!(flags & Mutable)) {
        stopEffect.call(node as EffectNode);
      }
    },
  });

export function state<T>(initial: T, options?: NodeOptions): State<T> {
  return createState(initial, options);
}

function createState<T>(
  initial: T,
  options?: NodeOptions,
  group?: number,
  key?: string,
): State<T> {
  const node = createStateNode(initial);
  const source = stateOper.bind(node) as State<T>;
  const meta = inspectHooks?.register(node, "state", options);
  // Only inspected states need the reverse accessor used by the editor. Keep ordinary state nodes
  // on the smaller hot shape.
  if (meta !== undefined) {
    node.source = source as State<unknown>;
    if (group) {
      meta.group = group;
      meta.key = key as string;
    }
  }
  runtimeHooks?.create(meta);
  return source;
}

/**
 * A derived writable: reads through `read` (tracked — bindings and computeds subscribe through
 * whatever it reads), writes through `write`. The two-way UI-vocabulary adapter (a picker showing
 * a label over a domain signal) as a first-class helper. Arity decides direction — rest-args, so
 * writing `undefined` through a `State<T | undefined>` is a WRITE, exactly like `state()` itself.
 */
export function writable<T>(read: () => T, write: (next: T) => void): State<T> {
  return function (next?: T): T | undefined {
    // biome-ignore lint/complexity/noArguments: avoids rest-array allocation on bound/polymorphic calls.
    if (arguments.length === 0) return read();
    write(next as T);
    return undefined;
  } as State<T>;
}

/**
 * A lazy reactive source backed by an external producer. `connect(set)` is invoked the first
 * time the source is read inside a live effect/computed (its first subscriber); it wires up the
 * producer — a timer, event listener, `PerformanceObserver`, socket — and returns a teardown
 * run automatically when the last subscriber goes away. Reads while unobserved return the last
 * value (or `initial`). `connect` may push a synchronous initial value to resync.
 * A source created inside a scope cannot connect while that scope is paused or
 * after it stops. Teardown may publish a final value synchronously; callbacks
 * from that connection are ignored after teardown returns.
 */
export function source<T>(
  connect: SourceConnect<T>,
  initial: T,
  options?: NodeOptions,
): Read<T> {
  const node = createSourceNode(connect, initial);
  const read = sourceOper.bind(node) as Read<T>;
  const meta = inspectHooks?.register(node, "state", options);
  // When created inside a scope, pausing the scope disconnects the producer even though paused
  // subscribers stay linked; resuming reconnects it if anything is still observing.
  const erased = node as SourceNode<unknown>;
  if (activeScope !== undefined) {
    node.scope = activeScope;
    registerScopeResource({
      pause: () => disconnectSource(erased),
      resume: () => reconnectSource(erased),
      stop: () => {
        node.stopped = true;
        node.scope = undefined;
        disconnectSource(erased);
      },
    });
  }
  runtimeHooks?.create(meta);
  return read;
}

/** @internal Install manually owned work without inheriting a scope or effect. */
export function detached<T>(run: () => T): T {
  return withoutScope(() => untrack(run));
}

// Run `fn` with no ambient scope, so nothing it creates is owned by the caller's scope.
function withoutScope<T>(fn: () => T): T {
  const previous = activeScope;
  activeScope = undefined;
  try {
    return fn();
  } finally {
    activeScope = previous;
  }
}

/** @internal A cached producer belongs to its subscribers, not its first
 * caller's scope. Creation also avoids inheriting that caller's inspect options. */
export function sharedSource<T>(
  connect: SourceConnect<T>,
  initial: T,
  options?: NodeOptions,
): Read<T> {
  return withoutScope(() => source(connect, initial, options));
}

function connectSource<T>(node: SourceNode<T>): void {
  if (
    node.active ||
    node.stopped ||
    node.scope?.stopped ||
    node.scope?.pausedCount
  )
    return;
  const generation = ++node.generation;
  node.active = true; // set first so a re-entrant read during connect() doesn't connect twice
  let disconnect: Stop;
  try {
    disconnect = node.connect((value) => {
      if (node.generation === generation) sourceSet(node, value);
    });
  } catch (error) {
    // connect() failed: leave the source disconnected (not wedged "active" with no teardown) so a
    // later observation can retry, then surface the failure to the reader that triggered it.
    if (node.generation === generation) {
      node.active = false;
      node.generation++;
    }
    throw error;
  }
  // A synchronous producer may pause/stop its owner, or trigger a newer
  // connection, before returning its teardown. Never overwrite the newer one.
  if (node.active && node.generation === generation)
    node.disconnect = disconnect;
  else disconnect();
}

function disconnectSource(node: SourceNode<unknown>): void {
  if (!node.active) return;
  node.active = false;
  const generation = node.generation;
  const off = node.disconnect;
  node.disconnect = undefined;
  try {
    off?.();
  } finally {
    // A teardown can publish its final value synchronously. Reject its late
    // callbacks without invalidating a connection started during teardown.
    if (node.generation === generation) node.generation++;
  }
}

function reconnectSource(node: SourceNode<unknown>): void {
  // Reconnect only if it was observed (still has subscribers) but is currently disconnected.
  if (node.active || node.subs === undefined) return;
  connectSource(node);
}

export function computed<T>(
  getter: (previousValue?: T) => T,
  options?: NodeOptions,
): Read<T> {
  const node = createComputedNode(getter);
  const read = computedOper.bind(node) as Read<T>;
  const meta = inspectHooks?.register(node, "computed", options);
  runtimeHooks?.create(meta);
  return read;
}

/**
 * Run `fn` now and again whenever a signal it read changes. If `fn` returns a function, that
 * cleanup runs before the next run and when the effect stops; any other return value is ignored.
 * `fn` must be synchronous. Returns the effect's stop.
 */
export function effect<Result>(
  fn: () => SyncResult<Result>,
  options?: EffectOptions,
): Stop;
export function effect(fn: InternalEffectFn, options?: EffectOptions): Stop {
  return stopEffect.bind(startEffectNode(fn, options));
}

function startEffectNode(
  fn: InternalEffectFn,
  options: EffectOptions | undefined,
  ownedByDom = false,
): EffectNode {
  const node = createEffectNode(fn);
  if (!ownedByDom && activeScope !== undefined) {
    node.scope = activeScope;
    node.scopeIndex = activeScope.effects.length;
    if (activeScope.pausedCount > 0) node.flags |= Paused;
    activeScope.effects.push(node);
  }
  if (options?.defer === true) {
    if (deferredLane.enqueue === undefined) {
      throw new Error(
        'effect({ defer: true }) requires the deferred lane — import "loom/defer" once at startup.',
      );
    }
    node.flags |= Deferred;
    if (options.maxStale !== undefined && options.maxStale !== defaultMaxStale)
      node.maxStale = options.maxStale;
  }
  const meta = inspectHooks?.register(node, "effect", options);
  runtimeHooks?.create(meta);
  const previous = setActiveSub(node);
  if (!ownedByDom && previous !== undefined) {
    link(node, previous, 0);
    previous.flags |= HasChildEffect;
  }
  let result: unknown;
  try {
    runDepth++;
    result = node.fn();
    finishRun(node, previous);
  } catch (error) {
    handleStartEffectError(error, node, previous);
  }
  // Most effects return undefined. Keep that overwhelmingly common path to one branch instead of
  // paying promise/cleanup classification helpers after every run.
  if (result !== undefined) settleEffectResult(node, result);
  if (meta) meta.runs++;
  runtimeHooks?.effect(node);
  return node;
}

function handleStartEffectError(
  error: unknown,
  node: EffectNode,
  previous: NodeBase | undefined,
): void {
  finishRun(node, previous);
  if (onError === undefined) {
    stopEffect.call(node);
    throw error;
  }
  reportEffectError(error, node);
}
/** @internal Create a node-owned DOM effect without linking it to the currently running effect. */
export function domEffect(
  fn: InternalEffectFn,
  label: string,
  target: Node,
  options?: EffectOptions,
): EffectNode {
  // The default DOM binding path needs options only when inspection is installed. Avoid allocating
  // one options object per binding in ordinary applications while retaining labels/targets whenever
  // the inspector can consume them. Explicit options always win over the DOM defaults.
  const resolved =
    options !== undefined
      ? { label, target, ...options }
      : inspectHooks && { label, target };
  if (activeScope === undefined) {
    return startEffectNode(fn, resolved, true);
  }
  const previousScope = activeScope;
  const merged = resolved && mergeOptions(previousScope.options, resolved);
  activeScope = undefined;
  try {
    return startEffectNode(fn, merged, true);
  } finally {
    activeScope = previousScope;
  }
}

/** @internal Stop a raw owner-bound DOM effect. */
export function stopEffectNode(node: EffectNode): void {
  stopEffect.call(node);
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    flushPending();
  }
}

/**
 * Group the effects created inside `fn` so they can be torn down or suspended together: `stop()`
 * disposes them, `pause()` suspends their runs (intervening changes just mark them dirty), and
 * `resume()` re-runs the ones that went dirty while paused. Scopes nest — a scope created inside
 * another becomes its child, and an effect runs only while no scope in its parent chain is paused.
 * So pausing a parent freezes its whole subtree, and resuming it leaves an independently-paused
 * child suspended.
 */
export function scope<Result>(
  fn: () => SyncResult<Result>,
  options?: NodeOptions,
): Scope {
  const node: ScopeNode = {
    effects: [],
    resources: [],
    children: [],
    parent: activeScope,
    childIndex: activeScope !== undefined ? activeScope.children.length : -1,
    // Inherit the parent scope's defaults, letting this scope's own options override.
    options: mergeOptions(activeScope?.options, options),
    paused: false,
    // Inherit the parent's paused-ancestor count: a scope created under a paused chain starts paused.
    pausedCount: activeScope?.pausedCount ?? 0,
    stopped: false,
  };
  if (node.options?.internal !== true) liveScopes++;
  activeScope?.children.push(node);
  const previous = activeScope;
  activeScope = node;
  try {
    const result = fn();
    if (isPromiseLike(result)) {
      ignorePromiseRejection(result);
      throw new TypeError("scope() callbacks must be synchronous.");
    }
  } catch (error) {
    // The body threw partway through: tear down whatever it already created so those effects and
    // resources aren't orphaned — the caller never receives a disposer. See alien-signals #118.3.
    stopScope(node);
    throw error;
  } finally {
    activeScope = previous;
  }
  return {
    stop: () => stopScope(node),
    pause: () => pauseScope(node),
    resume: () => resumeScope(node),
  };
}

// Non-barrel seam for the deferred lane (./core/defer.ts): hands the lane a plain function
// reference ONCE at install. Under live-binding transforms an imported binding is a getter per
// access; returning the internal runner lets the lane capture it into a
// module-local const and pay a plain call forever after.
export function installDeferredLane(
  enqueue: (node: EffectNode) => void,
): (node: EffectNode) => boolean {
  deferredLane.enqueue = enqueue;
  return runEffect;
}
export type { EffectNode };

/** @internal Suspend one raw owner-bound effect. */
export function pauseEffectNode(node: EffectNode): void {
  if (node.flags === 0) return;
  node.directPausedCount = (node.directPausedCount ?? 0) + 1;
  node.flags |= Paused | DirectPaused;
}

/** @internal Resume one raw owner-bound effect. */
export function resumeEffectNode(node: EffectNode): void {
  if (node.flags === 0) return;
  const directPausedCount = node.directPausedCount ?? 0;
  if (directPausedCount > 0) {
    node.directPausedCount = directPausedCount - 1;
    if (directPausedCount === 1) {
      node.flags &= node.scope?.pausedCount
        ? ~DirectPaused
        : ~(Paused | DirectPaused);
    }
  }
  if (!(node.flags & Paused) && (node.flags & (Dirty | Pending)) !== 0) {
    enqueueEffect(node);
    flushPendingAtTopLevel();
  }
}

function stopOwnedScopeResource(resource: OwnedScopeResource): void {
  if (!resource.stopped && resource.owner !== undefined) liveScopeResources--;
  stopScopeResource(resource);
}

// Register a resource with the ambient scope (pause/resume/stop ride the scope's lifecycle) and
// return its terminal stop. Manual stop swap-removes the registration in O(1), so a later scope
// resume cannot resurrect the resource and a long-lived scope cannot retain it. Exported for the
// sibling core modules (meter) — not part of the public barrel.
export function registerScopeResource(resource: ScopeResource): Stop {
  const owner = activeScope;
  const owned = resource as OwnedScopeResource;
  owned.owner = owner;
  owned.ownerIndex = owner?.resources.length ?? -1;
  owned.stopped = false;
  if (owner !== undefined) {
    liveScopeResources++;
    owner.resources.push(owned);
  }
  return () => stopOwnedScopeResource(owned);
}

const reindexScopeChild = (moved: ScopeNode, i: number): void => {
  moved.childIndex = i;
};
const reindexScopeEffect = (moved: EffectNode, i: number): void => {
  moved.scopeIndex = i;
};

function stopScope(node: ScopeNode): void {
  if (node.stopped) return;
  node.stopped = true;
  if (node.options?.internal !== true) liveScopes--;
  let errors: unknown[] | undefined;
  const children = node.children;
  for (let i = 0; i < children.length; i++) {
    try {
      stopScope(children[i] as ScopeNode);
    } catch (error) {
      errors ??= [];
      errors.push(error);
    }
  }
  children.length = 0;
  const effects = node.effects;
  for (let i = 0; i < effects.length; i++) {
    const effectNode = effects[i] as EffectNode;
    if (effectNode.flags === 0) continue;
    try {
      stopEffect.call(effectNode);
    } catch (error) {
      errors ??= [];
      errors.push(error);
    }
  }
  effects.length = 0;
  const resources = node.resources;
  for (let i = 0; i < resources.length; i++) {
    try {
      stopOwnedScopeResource(resources[i] as OwnedScopeResource);
    } catch (error) {
      errors ??= [];
      errors.push(error);
    }
  }
  resources.length = 0;
  const parent = node.parent;
  // When the parent is tearing us down it clears its own list, so only self-detach otherwise.
  // Swap-remove via childIndex (mirroring stopEffect's scope.effects handling) keeps each stop O(1).
  if (parent !== undefined && !parent.stopped) {
    swapRemove(parent.children, node.childIndex, reindexScopeChild);
    node.childIndex = -1;
  }
  throwCollected(errors, "Multiple Loom scope cleanups failed.");
}

const pauseOwnedResource = (r: OwnedScopeResource): void => r.pause();
const resumeOwnedResource = (r: OwnedScopeResource): void => r.resume();

function pauseScope(node: ScopeNode): void {
  if (node.paused || node.stopped) return;
  // Suspend resources only when this newly pauses the chain (an ancestor pause already did so).
  const newlySuspends = node.pausedCount === 0;
  node.paused = true;
  bumpPausedCount(node, 1);
  if (newlySuspends && liveScopeResources > 0)
    walkResources(node, pauseOwnedResource);
}

function resumeAndQueueScope(node: ScopeNode): void {
  const next = --node.pausedCount;
  if (next === 0) {
    const effects = node.effects;
    for (let i = 0; i < effects.length; i++) {
      const effectNode = effects[i] as EffectNode;
      let flags = effectNode.flags;
      if (flags === 0 || flags & DirectPaused) continue;
      flags &= ~Paused;
      effectNode.flags = flags;
      if (flags & (Dirty | Pending)) enqueueEffect(effectNode);
    }
  }
  const children = node.children;
  for (let i = 0; i < children.length; i++) {
    resumeAndQueueScope(children[i] as ScopeNode);
  }
}

function resumeScope(node: ScopeNode): void {
  if (!node.paused || node.stopped) return;
  node.paused = false;
  if (
    node.pausedCount === 1 &&
    liveScopeResources === 0 &&
    deferredLane.scheduler === undefined
  ) {
    resumeAndQueueScope(node);
    flushPendingAtTopLevel();
    return;
  }
  bumpPausedCount(node, -1);
  // If an ancestor is still paused, the chain stays suspended — do nothing yet.
  if (node.pausedCount > 0) return;
  let errors: unknown[] | undefined;
  if (liveScopeResources > 0) {
    try {
      walkResources(node, resumeOwnedResource);
    } catch (error) {
      errors = [error];
    }
  }
  // A broken resource must not strand dirty effects after the scope itself became active again.
  try {
    flushScope(node);
    flushPendingAtTopLevel();
  } catch (error) {
    errors ??= [];
    errors.push(error);
  }
  throwCollected(errors, "Multiple Loom scope resumes failed.");
}

// Queue every dirty effect in the subtree whose chain is now unpaused; independently-paused
// children stay deferred. The caller flushes the queued effects.
function flushScope(node: ScopeNode): void {
  if (node.pausedCount > 0) return;
  for (const effectNode of deferredLane.scheduler
    ? node.effects.slice()
    : node.effects) {
    const flags = effectNode.flags;
    if (!(flags & Paused) && (flags & (Dirty | Pending)) !== 0)
      enqueueEffect(effectNode);
  }
  for (const child of node.children) flushScope(child);
}

// Route an effect to its lane: deferred re-runs go off the critical path, the rest queue for the
// synchronous flush.
function enqueueEffect(node: EffectNode): void {
  if (node.flags & Deferred)
    (deferredLane.enqueue as (node: EffectNode) => void)(node);
  else queueEffect(node);
}

// A poll handle is a callable reactive read (like `state`/`computed`/`source`) that also carries a
// `stop` to clear its interval — so `p()` reads and `p.stop()` tears down.
export type Polled<T> = Read<T> & { readonly stop: Stop };

/**
 * The **pull** bridge for external data: re-samples `sample()` every `ms` milliseconds into a
 * value-deduped signal, for values you can read imperatively at any time (clocks, `performance`
 * counters, media state). Bindings reading the poll (`p()`) re-run only when the sampled value
 * actually changed. Call `.stop()` to clear the timer; created inside a scope, the timer suspends
 * and resumes with it. The backing state honours `options` (e.g. `{ internal: true }`).
 * Push-style producers want {@link source}; async request/response wants `resource` (loom/async).
 */
export function poll<T>(
  sample: () => T,
  ms: number,
  options?: NodeOptions,
): Polled<T> {
  const signal = state(sample(), options);
  let timer: ReturnType<typeof setInterval> | undefined;
  const start = (): void => {
    timer = setInterval(() => signal(sample()), ms);
  };
  const clear = (): void => {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
  start();
  // When created inside a scope, the timer suspends while the scope is paused (resuming with an
  // immediate catch-up sample) and clears when the scope stops.
  const stop = registerScopeResource({
    pause: clear,
    resume: () => {
      if (timer === undefined) {
        signal(sample());
        start();
      }
    },
    stop: clear,
  });
  return Object.assign((): T => signal(), { stop });
}

const stateNodeSymbol = /* @__PURE__ */ Symbol();
type TaggedState<T> = State<T> &
  Record<symbol, StateNode<T> | null | undefined>;
let sharedWatcher: NodeBase | undefined;

function probeDirectState<T>(source: State<T>): StateNode<T> | null {
  let sub = sharedWatcher;
  if (sub !== undefined) sharedWatcher = undefined;
  else sub = createWatcherNode();
  sub.flags = Watching;
  const previous = setActiveSub(sub);
  let direct: StateNode<T> | null = null;
  try {
    source();
    const first = sub.deps;
    if (
      first !== undefined &&
      first === sub.depsTail &&
      !(first.dep.flags & (Computed | Source))
    ) {
      direct = first.dep as StateNode<T>;
    }
  } finally {
    restoreActiveSub(previous);
    sub.flags = 0;
    disposeDeps(sub);
    sharedWatcher = sub;
  }
  return direct;
}

function resolveDirectState<T>(
  source: State<T>,
  cache = true,
): StateNode<T> | null {
  const cached = (source as TaggedState<T>)[stateNodeSymbol];
  if (cached !== undefined) return cached;
  const direct = probeDirectState(source);
  if ((cache || direct?.subs !== undefined) && Object.isExtensible(source)) {
    (source as TaggedState<T>)[stateNodeSymbol] = direct;
  }
  return direct;
}

function notifyStateNode<T>(node: StateNode<T>): void {
  if (node.flags & Dirty) commitState(node);
  const subs = node.subs;
  if (subs !== undefined) {
    const sub = subs.sub;
    if (
      subs.nextSub === undefined &&
      sub.flags === Watching &&
      sub.subs === undefined
    ) {
      sub.flags = Dirty;
      queued[queuedLength++] = sub as EffectNode;
      if (batchDepth === 0 && !flushing) flush();
      return;
    }
    propagate(subs, runDepth > 0);
    shallowPropagate(subs);
    if (batchDepth === 0 && !flushing && notifyIndex < queuedLength) flush();
  }
}

/** Internal cold-path query for plain state cells; does not subscribe the caller. */
export function hasStateSubscribers<T>(source: State<T>): boolean {
  return resolveDirectState(source, false)?.subs !== undefined;
}

export function trigger<T>(source: State<T>): void {
  let direct = (source as TaggedState<T>)[stateNodeSymbol];
  if (direct === undefined) direct = resolveDirectState(source);
  if (direct !== null) {
    notifyStateNode(direct);
    return;
  }
  triggerFallback(source);
}

function triggerFallback<T>(source: State<T>): void {
  const sub = createWatcherNode();
  const previous = setActiveSub(sub);
  try {
    source();
  } finally {
    restoreActiveSub(previous);
    sub.flags = 0;
    let dep = sub.deps;
    while (dep !== undefined) {
      const node = dep.dep;
      dep = unlink(dep, sub);
      const subs = node.subs;
      if (subs !== undefined) {
        propagate(subs, runDepth > 0);
        shallowPropagate(subs);
      }
    }
    flushPending();
  }
}

export function untrack<T>(fn: () => T): T {
  const previous = activeSub;
  if (previous === undefined) return fn();
  activeSub = undefined;
  try {
    return fn();
  } finally {
    restoreActiveSub(previous);
  }
}
// Platform helpers can suppress tracking without importing the reactive engine.
installUntrack(untrack, () => activeSub !== undefined || inspectRequested);

/**
 * Functional read-modify-write: `update(count, n => n + 1)`. The read is **untracked** — inside an
 * effect, updating a signal does not subscribe the effect to it, so the classic `v(v() + 1)`
 * self-dependency foot-gun can't happen through this helper.
 */
export function update<T>(source: State<T>, fn: (value: T) => T): void {
  source(fn(untrack(source as Read<T>)));
}

/**
 * Watch an explicit source and react to its **changes**: `read` is tracked (its dependencies drive
 * re-evaluation), `onChange(value, previous)` runs untracked and is skipped on the initial
 * evaluation and whenever the derived value is unchanged. The write-back-binding shape without the
 * `let first = true` boilerplate — and because `onChange` is untracked, writes inside it can't
 * create accidental self-dependencies.
 */
export function watch<T>(
  read: Read<T>,
  onChange: (value: T, previous: T) => void,
  options?: EffectOptions,
): Stop {
  let first = true;
  let previous!: T;
  return effect(() => {
    const value = read();
    if (first) {
      first = false;
      previous = value;
      return;
    }
    if (value === previous) return;
    const prior = previous;
    previous = value;
    const prevSub = activeSub;
    activeSub = undefined;
    try {
      onChange(value, prior);
    } finally {
      restoreActiveSub(prevSub);
    }
  }, options);
}

export function mutate<T extends object>(
  source: State<T>,
  fn: (value: T) => void,
): void {
  let direct = (source as TaggedState<T>)[stateNodeSymbol];
  if (direct === undefined) direct = resolveDirectState(source);
  if (direct !== null) {
    if (direct.flags & Dirty) commitState(direct);
    if (activeSub !== undefined) trackRead(direct, activeSub);
    fn(direct.currentValue);
    notifyStateNode(direct);
    return;
  }
  mutateFallback(source, fn);
}

function mutateFallback<T extends object>(
  source: State<T>,
  fn: (value: T) => void,
): void {
  fn(source());
  triggerFallback(source);
}

export function props<T extends object>(
  initial: T,
  options?: NodeOptions,
): Props<T> {
  if (!isPlainObject(initial)) {
    throw new TypeError("props() expects a plain object.");
  }
  // A null-prototype result makes every string key data, including `__proto__`, `constructor`, and
  // `toString`; assigning those onto `{}` would mutate/inherit from Object.prototype instead.
  // Object.setPrototypeOf({}, null) keeps V8 fast properties instead of Object.create(null)'s
  // dictionary mode while detaching Object.prototype before any own keys are assigned.
  const out = Object.setPrototypeOf({}, null) as {
    [K in PropKey<T>]: State<T[K]>;
  };
  const keys = Object.keys(initial) as Array<PropKey<T>>;
  // One group id per call so the inspector can re-nest the signals under a single parent.
  const group = inspectHooks !== undefined ? inspectHooks.nextGroup() : 0;
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index] as PropKey<T>;
    out[key] = createState(initial[key], propOptions(options, key), group, key);
  }
  return out;
}

function trackRead(node: NodeBase, sub: NodeBase): void {
  link(node, sub, cycle);
  runtimeHooks?.read(node, sub);
}

/**
 * Configure the runtime.
 *
 * `inspect` toggles the always-off-by-default inspection layer: while it is off, node creation
 * allocates no metadata and `inspect()`/`inspectResources()` and the inspector see
 * nothing — true zero cost. Turn it on (typically once at startup, before creating the nodes you
 * want visible) when you need tooling; nodes created while it was off stay invisible.
 *
 * `onError` installs a global effect error boundary. Without one, an effect that throws propagates
 * to whatever triggered the run (a `state` write or `batch`) and aborts the rest of that flush.
 * With one, the throw is routed to the handler and the flush continues with the other effects. Pass
 * `undefined` to remove it.
 */
export interface ConfigureOptions {
  readonly inspect?: boolean;
  readonly onError?: ErrorHandler | undefined;
  /** Override the deferred-effect scheduler (e.g. synchronous in tests, no-op on the server). */
  readonly deferScheduler?: DeferScheduler | undefined;
}

export function configure(options: ConfigureOptions): ConfigureOptions {
  const previous: ConfigureOptions = {
    inspect: inspectRequested,
    onError,
    deferScheduler: deferredLane.scheduler,
  };
  if (options.inspect !== undefined) {
    inspectRequested = options.inspect;
    inspectHooks?.setEnabled(options.inspect);
  }
  if ("onError" in options) onError = options.onError;
  if ("deferScheduler" in options)
    deferredLane.scheduler = options.deferScheduler;
  return previous;
}

// Merge two option sets, letting the second (more specific) win; either may be undefined. The union
// return (not a generic) preserves EffectOptions' `target` through the merge, which the inspect registrar
// narrows with an `in` guard — the old `<T> => T | NodeOptions` signature widened that away.
export function mergeOptions(
  defaults: NodeOptions | undefined,
  own: NodeOptions | EffectOptions | undefined,
): NodeOptions | EffectOptions | undefined {
  if (defaults === undefined) return own;
  if (own === undefined) return defaults;
  return { ...defaults, ...own };
}

function propOptions(
  options: NodeOptions | undefined,
  key: string,
): NodeOptions | undefined {
  if (!options) return undefined;
  const out: NodeOptions = {
    label: options.label ? `${options.label}.${key}` : key,
  };
  return options.internal !== undefined
    ? { ...out, internal: options.internal }
    : out;
}

function createStateNode<T>(initial: T): StateNode<T> {
  return nodeShape<StateNode<T>>({
    flags: Mutable,
    subs: undefined,
    subsTail: undefined,
    currentValue: initial,
    pendingValue: initial,
  });
}

function createSourceNode<T>(
  connect: SourceConnect<T>,
  initial: T,
): SourceNode<T> {
  return nodeShape<SourceNode<T>>({
    flags: Mutable | Source,
    subs: undefined,
    subsTail: undefined,
    currentValue: initial,
    pendingValue: initial,
    connect,
    disconnect: undefined,
    active: false,
    generation: 0,
  });
}

function createComputedNode<T>(
  getter: (previousValue?: T) => T,
): ComputedNode<T> {
  return nodeShape<ComputedNode<T>>({
    flags: Computed,
    subs: undefined,
    subsTail: undefined,
    deps: undefined,
    depsTail: undefined,
    value: undefined,
    getter,
  });
}

function createEffectNode(fn: InternalEffectFn): EffectNode {
  return nodeShape<EffectNode>({
    flags: Watching | RecursedCheck,
    subs: undefined,
    subsTail: undefined,
    deps: undefined,
    depsTail: undefined,
    fn,
    cleanup: undefined,
    scope: undefined,
    scopeIndex: -1,
  });
}

function createWatcherNode(): NodeBase {
  return nodeShape<NodeBase>({
    flags: Watching,
    deps: undefined,
    depsTail: undefined,
  });
}

// Each node eagerly assigns every optional Link slot to `undefined` so all nodes
// of a kind share one V8 hidden class (a hot-path perf win). Under
// `exactOptionalPropertyTypes` those `undefined`s aren't assignable to the
// upstream `deps?: Link` fields, so this localized cast bridges the shape.
function nodeShape<TNode extends NodeBase>(node: object): TNode {
  return node as unknown as TNode;
}

function setActiveSub(sub: NodeBase | undefined): NodeBase | undefined {
  const previous = activeSub;
  activeSub = sub;
  return previous;
}
function restoreActiveSub(previous: NodeBase | undefined): void {
  activeSub =
    previous !== undefined && previous.flags !== 0 ? previous : undefined;
}

function stateOper<T>(this: StateNode<T>, value?: T): T | undefined {
  // Keep the accessor small enough for V8 to inline at read sites: observation hooks and the
  // read-side commit live out of line; only the unobserved write fast path stays here.
  // biome-ignore lint/complexity/noArguments: avoids rest-array allocation on polymorphic bound state calls.
  if (arguments.length !== 0) {
    const next = value as T;
    const previous = this.pendingValue;
    if (previous !== next) {
      this.pendingValue = next;
      if (runtimeHooks !== undefined || inspectHooks !== undefined)
        observeWrite(this, previous, next);
      // The first pending write already dirtied the complete downstream graph. Until a read
      // commits this state, later writes only replace its pending value and need no second walk.
      if (this.flags & Dirty) return undefined;
      this.flags = Mutable | Dirty;
      const subs = this.subs;
      if (subs !== undefined) {
        propagate(subs, runDepth > 0);
        // flushPending(), inlined: this accessor's size is tuned for V8 inlining.
        if (batchDepth === 0 && !flushing && notifyIndex < queuedLength)
          flush();
      }
    }
    return undefined;
  }
  if (this.flags & Dirty) commitState(this);
  const sub = activeSub;
  if (sub !== undefined) {
    link(this, sub, cycle);
    if (runtimeHooks !== undefined) runtimeHooks.read(this, sub);
  }
  return this.currentValue;
}

function observeWrite<T>(node: StateNode<T>, previous: T, next: T): void {
  const writer = activeSub;
  if (node.meta !== undefined && writer !== undefined) {
    inspectHooks?.trackedWrite?.(node, writer);
  }
  runtimeHooks?.write(node as StateNode<unknown>, previous, next, writer);
}

function commitState<T>(node: StateNode<T>): void {
  if (updateState(node)) {
    const subs = node.subs;
    if (subs !== undefined) shallowPropagate(subs);
  }
}

function sourceOper<T>(this: SourceNode<T>): T {
  if (this.flags & Dirty) commitState(this);

  const sub = activeSub;
  if (sub !== undefined) {
    trackRead(this, sub);
    if (!this.active) {
      connectSource(this);
      // A connect() that set() a value did so in the middle of this very read —
      // the notification it propagates targets the reader currently running,
      // which swallows it in its run-end flag reset. Apply the update here so
      // the connecting reader returns the fresh value (a connect that resyncs
      // current state on attach would otherwise stay stale until the next
      // external set()).
      if (this.flags & Dirty) commitState(this);
    }
  }
  return this.currentValue;
}

// A producer push. Mirrors stateOper's write path, which stays inlined in the accessor for speed.
function sourceSet<T>(node: SourceNode<T>, value: T): void {
  const previous = node.pendingValue;
  if (previous === value) return;
  node.pendingValue = value;
  // Reported as an unattributed write: a producer push isn't a tracked run's write (a connect()
  // resync runs inside the connecting reader), so the self-dependency diagnostic doesn't apply.
  runtimeHooks?.write(node as StateNode<unknown>, previous, value, undefined);
  if (node.flags & Dirty) return;
  node.flags = Mutable | Source | Dirty;
  const subs = node.subs;
  if (subs !== undefined) {
    propagate(subs, runDepth > 0);
    flushPending();
  }
}

function computedOper<T>(this: ComputedNode<T>): T {
  // Keep the accessor small enough for V8 to inline at read sites: first evaluation and
  // failure rethrow live out of line.
  const flags = this.flags;
  let shouldUpdate = (flags & Dirty) !== 0;
  if (!shouldUpdate && flags & Pending) {
    shouldUpdate = checkDirty(this.deps as Link, this);
    if (!shouldUpdate) this.flags = flags & ~Pending;
  }
  if (shouldUpdate) {
    if (updateComputed(this)) {
      const subs = this.subs;
      if (subs !== undefined) shallowPropagate(subs);
    }
  } else if (!(flags & Mutable)) {
    evaluateComputed(this);
  }
  const sub = activeSub;
  if (sub !== undefined) {
    link(this, sub, cycle);
    if (runtimeHooks !== undefined) runtimeHooks.read(this, sub);
  }
  // Subscribe before throwing so a handled failure can recover, and an
  // unhandled initial effect can release the computed's dependencies.
  if (this.failure !== undefined) throw this.failure.error;
  return this.value as T;
}

function evaluateComputed<T>(node: ComputedNode<T>): void {
  node.flags = Computed | Mutable | RecursedCheck;
  const previous = setActiveSub(node);
  try {
    node.value = node.getter();
    runtimeHooks?.compute(node as ComputedNode<unknown>);
  } catch (error) {
    node.failure = { error };
  } finally {
    restoreActiveSub(previous);
    node.flags &= ~RecursedCheck;
  }
}

function finishComputed(
  node: ComputedNode<unknown>,
  previous: NodeBase | undefined,
): void {
  restoreActiveSub(previous);
  node.flags &= ~RecursedCheck;
  const tail = node.depsTail;
  if ((tail !== undefined ? tail.nextDep : node.deps) !== undefined)
    purgeDeps(node);
}

function updateComputed<T>(node: ComputedNode<T>): boolean {
  if (node.flags & HasChildEffect) disposeDeps(node, true);
  node.depsTail = undefined;
  node.flags = Computed | Mutable | RecursedCheck;
  const previous = setActiveSub(node);
  try {
    cycle++;
    const oldValue = node.value;
    const newValue = node.getter(oldValue);
    node.value = newValue;
    const changed = node.failure !== undefined || oldValue !== newValue;
    if (node.failure !== undefined) node.failure = undefined;
    finishComputed(node as ComputedNode<unknown>, previous);
    if (changed) runtimeHooks?.compute(node as ComputedNode<unknown>);
    return changed;
  } catch (error) {
    node.failure = { error };
    // Let dependency checking finish normally. Consumers throw on read inside
    // their effect boundary; subsequent writes can invalidate this node again.
    finishComputed(node as ComputedNode<unknown>, previous);
    return true;
  }
}

function updateState<T>(node: StateNode<T>): boolean {
  node.flags &= ~Dirty;
  const oldValue = node.currentValue;
  node.currentValue = node.pendingValue;
  return oldValue !== node.currentValue;
}

function queueEffect(effect: EffectNode): void {
  let current: EffectNode | undefined = effect;
  let insertIndex = queuedLength;
  let firstInsertedIndex = insertIndex;
  while (current !== undefined) {
    queued[insertIndex++] = current;
    current.flags &= ~Watching;
    current = current.subs?.sub as EffectNode | undefined;
    if (current === undefined || !(current.flags & Watching)) break;
  }

  queuedLength = insertIndex;
  while (firstInsertedIndex < --insertIndex) {
    const left = queued[firstInsertedIndex];
    queued[firstInsertedIndex++] = queued[insertIndex];
    queued[insertIndex] = left;
  }
}

function finishRun(node: NodeBase, previous: NodeBase | undefined): void {
  runDepth--;
  restoreActiveSub(previous);
  node.flags &= ~RecursedCheck;
}

function finishAbortedRun(
  error: unknown,
  node: EffectNode,
  previous: NodeBase | undefined,
): void {
  finishRun(node, previous);
  if (node.flags === 0) disposeDeps(node);
  else purgeDeps(node);
  reportEffectError(error, node);
}

function runEffect(node: EffectNode): boolean {
  // Keep the common run path small enough for V8 to inline into flush(); cleanups, errors,
  // returned values, and observation are handled out of line.
  // Paused after this effect was already queued: leave it dirty for resume.
  const flags = node.flags;
  if (flags & Paused) return false;
  if (
    flags & Dirty ||
    (flags & Pending && checkDirty(node.deps as Link, node))
  ) {
    if (flags & HasChildEffect) disposeDeps(node, true);
    if (node.cleanup !== undefined && !cleanupBeforeRun(node)) return false;
    node.depsTail = undefined;
    node.flags =
      (flags &
        (Paused | Deferred | DeferredQueued | DirectPaused | HasRelease)) |
      Watching |
      RecursedCheck;
    const previous = activeSub;
    activeSub = node;
    let result: unknown;
    try {
      cycle++;
      runDepth++;
      result = node.fn();
    } catch (error) {
      finishAbortedRun(error, node, previous);
      return runtimeHooks === undefined && inspectHooks === undefined
        ? true
        : observeEffectRun(node);
    }
    runDepth--;
    activeSub =
      previous !== undefined && previous.flags !== 0 ? previous : undefined;
    const postFlags = node.flags & ~RecursedCheck;
    node.flags = postFlags;
    if (postFlags === 0) disposeDeps(node);
    else {
      const tail = node.depsTail as Link | undefined;
      if ((tail !== undefined ? tail.nextDep : node.deps) !== undefined)
        purgeDeps(node);
    }
    if (result !== undefined) settleEffectResult(node, result);
    if (runtimeHooks === undefined && inspectHooks === undefined) return true;
    return observeEffectRun(node);
  } else if (node.deps !== undefined) {
    node.flags = (flags & ~Pending) | Watching;
  }
  return false;
}

// Run the previous cleanup before a re-run. Returns false when the cleanup stopped its effect.
function cleanupBeforeRun(node: EffectNode): boolean {
  try {
    runCleanup(node);
  } catch (error) {
    // queueEffect cleared Watching before this run. If the cleanup escapes the boundary, keep
    // the old dependency set armed so a later write gets another chance to run the effect.
    // A cleanup that stopped its own effect remains terminal.
    if (node.flags !== 0)
      node.flags =
        (node.flags &
          (Paused | Deferred | DeferredQueued | DirectPaused | HasRelease)) |
        Watching;
    reportEffectError(error, node);
  }
  return node.flags !== 0;
}

// Classify an effect run's non-undefined return. Only a returned function is a cleanup; any other
// return (e.g. an expression-body effect like `effect(() => count())`) is ignored rather than
// crashing on the next run. A promise means an async callback, which is rejected.
function settleEffectResult(node: EffectNode, result: unknown): void {
  if (isPromiseLike(result)) {
    stopEffect.call(node);
    ignorePromiseRejection(result);
    throw new TypeError("effect() callbacks must be synchronous.");
  }
  node.cleanup = typeof result === "function" ? (result as Stop) : undefined;
  if (node.flags === 0 && node.cleanup !== undefined) {
    // A cleanup returned after self-stop belongs to already-disposed work, so run it now.
    try {
      runCleanup(node);
    } catch (error) {
      reportEffectError(error, node);
    }
  }
}

function observeEffectRun(node: EffectNode): boolean {
  const meta = node.meta;
  if (meta) meta.runs++;
  runtimeHooks?.effect(node);
  return meta === undefined || meta.internal !== true;
}

// Drain queued effects unless a batch is open or a flush is already running (it will reach them).
function flushPending(): void {
  if (batchDepth === 0 && !flushing && notifyIndex < queuedLength) flush();
}

// As flushPending(), but also leave the queue to a running effect: a resume from inside an effect
// run (e.g. a tab switch) rides the in-progress flush.
function flushPendingAtTopLevel(): void {
  if (runDepth === 0) flushPending();
}

function abortFlush(
  error: unknown,
  hooks: RuntimeHooks | undefined,
  start: number | undefined,
  appBatchSize: number,
): never {
  while (notifyIndex < queuedLength) {
    const node = queued[notifyIndex] as EffectNode;
    queued[notifyIndex++] = undefined;
    if (node.flags !== 0) node.flags |= Watching | Recursed;
  }
  notifyIndex = 0;
  queuedLength = 0;
  if (queued.length > 4096) queued.length = 0;
  flushing = false;
  if (appBatchSize > 0 && start !== undefined && hooks !== undefined) {
    hooks.endFlush(appBatchSize, start);
  }
  throw error;
}

function flushWithHooks(hooks: RuntimeHooks): void {
  const start = hooks.beginFlush();
  let appBatchSize = 0;
  try {
    while (notifyIndex < queuedLength) {
      const node = queued[notifyIndex] as EffectNode;
      queued[notifyIndex++] = undefined;
      if (runEffect(node) && start !== undefined) appBatchSize++;
    }
  } catch (error) {
    abortFlush(error, hooks, start, appBatchSize);
  }
  notifyIndex = 0;
  queuedLength = 0;
  if (queued.length > 4096) queued.length = 0;
  flushing = false;
  if (appBatchSize > 0 && start !== undefined) {
    hooks.endFlush(appBatchSize, start);
  }
}

function flush(): void {
  if (flushing) return;
  flushing = true;
  const hooks = runtimeHooks;
  if (hooks !== undefined) {
    flushWithHooks(hooks);
    return;
  }
  try {
    while (notifyIndex < queuedLength) {
      const node = queued[notifyIndex] as EffectNode;
      queued[notifyIndex++] = undefined;
      runEffect(node);
    }
  } catch (error) {
    abortFlush(error, undefined, undefined, 0);
  }
  notifyIndex = 0;
  queuedLength = 0;
  if (queued.length > 4096) queued.length = 0;
  flushing = false;
}

function stopEffectCleanup(node: EffectNode): void {
  let failed = false;
  let cleanupError: unknown;
  try {
    runCleanup(node);
  } catch (error) {
    failed = true;
    cleanupError = error;
  }
  if (inspectHooks !== undefined && node.meta !== undefined) {
    node.meta.disposed = true;
    inspectHooks.unregister(node.meta.id);
  }
  if (runtimeHooks !== undefined) runtimeHooks.dispose(node);
  if (failed) reportEffectError(cleanupError, node);
}

function stopEffect(this: EffectNode): void {
  const flags = this.flags;
  if (flags === 0) return;
  if (activeSub === this) activeSub = undefined;
  this.flags = 0;
  if (flags & HasRelease) {
    const release = this.releaseOwnership;
    this.releaseOwnership = undefined;
    release?.();
  }
  const owner = this.scope;
  if (owner !== undefined && !owner.stopped) {
    // Swap-remove from scope.effects so a long-lived scope doesn't retain dead effects. Skipped while
    // the scope itself is stopping (stopScope iterates effects then clears the array wholesale).
    swapRemove(owner.effects, this.scopeIndex, reindexScopeEffect);
    this.scope = undefined;
    this.scopeIndex = -1;
  }
  if (this.depsTail !== undefined) disposeDeps(this);
  const sub = this.subs;
  if (sub !== undefined) unlink(sub);
  if (this.cleanup !== undefined) {
    stopEffectCleanup(this);
    return;
  }
  if (inspectHooks !== undefined && this.meta !== undefined) {
    this.meta.disposed = true;
    inspectHooks.unregister(this.meta.id);
  }
  if (runtimeHooks !== undefined) runtimeHooks.dispose(this);
}

// An effect threw. With a handler installed, route it there (and let the flush continue with the
// other effects); without one, rethrow so it surfaces at whatever triggered the run.
function reportEffectError(error: unknown, node: EffectNode): void {
  if (onError === undefined) throw error;
  const meta = node.meta;
  // The boundary gets the lean NodeInfo (id/kind/label); the full InspectNode lives in loom/observe.
  onError(
    error,
    meta ? { id: meta.id, kind: meta.kind, label: meta.label } : undefined,
  );
}

function runCleanup(node: EffectNode): void {
  const cleanup = node.cleanup;
  node.cleanup = undefined;
  const previous = setActiveSub(undefined);
  try {
    cleanup?.();
  } finally {
    restoreActiveSub(previous);
  }
}

function disposeDeps(sub: NodeBase, childrenOnly = false): void {
  for (let dep = sub.depsTail; dep !== undefined; ) {
    const previous = dep.prevDep;
    if (!childrenOnly || !(dep.dep.flags & (Mutable | Computed))) {
      unlink(dep, sub);
    }
    dep = previous;
  }
}

function purgeDeps(sub: NodeBase): void {
  const depsTail = sub.depsTail;
  let dep = depsTail !== undefined ? depsTail.nextDep : sub.deps;
  while (dep !== undefined) {
    dep = unlink(dep, sub);
  }
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
