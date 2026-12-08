// The deferred effect lane — loaded by importing "loom/defer" once at startup, which installs it
// into the core's `deferredLane` seam. Apps that never use effect({ defer: true }) bundle none of
// this; creating a deferred effect without the module loaded throws. Same opt-in contract as
// loom/observe: the flag alone can't reach machinery that was never bundled.
import {
  type DeferScheduler,
  deferredLane,
  type EffectNode,
  installDeferredLane,
} from "../loom.js";
import type { Link, ReactiveNode } from "./graph.js";

const now = (): number => performance.now();
const Mutable = 1;
const Watching = 2;
const Deferred = 256;
const DeferredQueued = 2048;
const DEFAULT_MAX_STALE = 200;

const INF = Number.POSITIVE_INFINITY;
const deferredQueue: Array<EffectNode | undefined> = [];
const heapNodes: Array<EffectNode | undefined> = [];
const heapDeadlines: number[] = [];
let heapSize = 0;
let maxQueuedDeadline = 0;
let deferHead = 0;
let deferTail = 0;
let drainScheduled = false;
let drainDeadline = INF; // absolute time (now()+maxStale) the pending drain fires by
let drainCancel: (() => void) | undefined;
let drainActive = false;
let scheduling = false;
let continuationTimer: ReturnType<typeof setTimeout> | undefined;

function pushDeadline(node: EffectNode, deadline: number): void {
  let index = heapSize++;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    const parentDeadline = heapDeadlines[parent] as number;
    if (parentDeadline <= deadline) break;
    heapNodes[index] = heapNodes[parent];
    heapDeadlines[index] = parentDeadline;
    index = parent;
  }
  heapNodes[index] = node;
  heapDeadlines[index] = deadline;
}

function popDeadline(): void {
  const last = --heapSize;
  const tailNode = heapNodes[last];
  const tailDeadline = heapDeadlines[last] as number;
  heapNodes[last] = undefined;
  if (last === 0) return;
  let index = 0;
  while (true) {
    const left = index * 2 + 1;
    if (left >= last) break;
    const right = left + 1;
    const child =
      right < last &&
      (heapDeadlines[right] as number) < (heapDeadlines[left] as number)
        ? right
        : left;
    const childDeadline = heapDeadlines[child] as number;
    if (tailDeadline <= childDeadline) break;
    heapNodes[index] = heapNodes[child];
    heapDeadlines[index] = childDeadline;
    index = child;
  }
  heapNodes[index] = tailNode;
  heapDeadlines[index] = tailDeadline;
}

function soonestPendingDeadline(): number {
  if (heapSize === 0) {
    while (deferHead < deferTail) {
      const node = deferredQueue[deferHead];
      if (node !== undefined && (node.flags & DeferredQueued) !== 0)
        return node.deferDeadline as number;
      deferredQueue[deferHead++] = undefined;
    }
  } else {
    while (heapSize !== 0) {
      const node = heapNodes[0] as EffectNode;
      const deadline = heapDeadlines[0] as number;
      if (
        (node.flags & DeferredQueued) !== 0 &&
        node.deferDeadline === deadline
      )
        return deadline;
      popDeadline();
    }
  }
  return INF;
}

function propagationStillActive(): boolean {
  const seen = new Set<ReactiveNode>();
  for (let index = deferHead; index < deferTail; index++) {
    const node = deferredQueue[index];
    if (node === undefined || node.flags === 0) continue;
    let link = node.deps;
    while (link !== undefined) {
      if (hasUnvisitedSubscriber(link.dep, seen)) return true;
      link = link.nextDep;
    }
  }
  return false;
}

function hasUnvisitedSubscriber(
  node: ReactiveNode,
  seen: Set<ReactiveNode>,
): boolean {
  if (seen.has(node)) return false;
  seen.add(node);
  let link: Link | undefined = node.subs;
  while (link !== undefined) {
    const sub = link.sub;
    if (sub.flags & Watching) return true;
    if ((sub.flags & Mutable) !== 0 && hasUnvisitedSubscriber(sub, seen))
      return true;
    link = link.nextSub;
  }
  link = node.deps;
  while (link !== undefined) {
    if (hasUnvisitedSubscriber(link.dep, seen)) return true;
    link = link.nextDep;
  }
  return false;
}

function cancelContinuation(): void {
  if (continuationTimer === undefined) return;
  clearTimeout(continuationTimer);
  continuationTimer = undefined;
}

function scheduleContinuation(): void {
  if (continuationTimer !== undefined) return;
  continuationTimer = setTimeout(() => {
    continuationTimer = undefined;
    const soonest = soonestPendingDeadline();
    if (soonest < INF) {
      scheduleDrain(soonest, Math.max(0, soonest - now()));
    } else {
      clearDeferredQueue();
    }
  }, 0);
}

function defaultDeferScheduler(
  drain: (hasBudget: () => boolean) => void,
  maxStale: number,
): () => void {
  const g = globalThis as unknown as {
    requestIdleCallback?: (
      cb: (d: {
        timeRemaining(): number;
        readonly didTimeout: boolean;
      }) => void,
      opts?: { timeout?: number },
    ) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof g.requestIdleCallback === "function") {
    const id = g.requestIdleCallback(
      (dl) => {
        const end = now() + 5;
        drain(() => (dl.didTimeout ? now() < end : dl.timeRemaining() > 0));
      },
      { timeout: maxStale },
    );
    return () => g.cancelIdleCallback?.(id);
  }
  const id = setTimeout(() => {
    const end = now() + 5;
    drain(() => now() < end);
  }, maxStale);
  return () => clearTimeout(id);
}

function recordDeadline(node: EffectNode, deadline: number): void {
  node.deferDeadline = deadline;
  if (heapSize !== 0) {
    pushDeadline(node, deadline);
  } else if (deadline >= maxQueuedDeadline) {
    maxQueuedDeadline = deadline;
  } else {
    for (let i = deferHead; i < deferTail; i++) {
      const prev = deferredQueue[i];
      if (prev) pushDeadline(prev, prev.deferDeadline as number);
    }
  }
}

function deferEffect(node: EffectNode): void {
  const initialFlags = node.flags & ~Watching;
  if (initialFlags & DeferredQueued) {
    node.flags = initialFlags;
    if (!drainScheduled && continuationTimer !== undefined) {
      const deadline = soonestPendingDeadline();
      if (deadline < INF)
        scheduleDrain(deadline, Math.max(0, deadline - now()));
    }
    return;
  }

  const enqueuedAt = now();
  const firstMaxStale = node.maxStale ?? DEFAULT_MAX_STALE;
  const firstDeadline = enqueuedAt + firstMaxStale;
  node.flags = initialFlags | DeferredQueued;

  const firstParent = node.subs?.sub as EffectNode | undefined;
  if (
    firstParent === undefined ||
    (firstParent.flags & (Deferred | Watching | DeferredQueued)) !==
      (Deferred | Watching)
  ) {
    deferredQueue[deferTail++] = node;
    recordDeadline(node, firstDeadline);
    if (
      !drainActive &&
      !scheduling &&
      (!drainScheduled || firstDeadline < drainDeadline)
    ) {
      scheduleDrain(firstDeadline, firstMaxStale);
    }
    return;
  }

  const firstInsertedIndex = deferTail;
  deferredQueue[deferTail++] = node;
  recordDeadline(node, firstDeadline);
  let timeout = firstMaxStale;
  let current: EffectNode = firstParent;

  while (true) {
    current.flags |= DeferredQueued;
    deferredQueue[deferTail++] = current;
    const maxStale = current.maxStale ?? DEFAULT_MAX_STALE;
    recordDeadline(current, enqueuedAt + maxStale);
    if (maxStale < timeout) timeout = maxStale;

    const parent = current.subs?.sub as EffectNode | undefined;
    if (
      parent === undefined ||
      (parent.flags & (Deferred | Watching | DeferredQueued)) !==
        (Deferred | Watching)
    )
      break;
    current = parent;
  }

  let left = firstInsertedIndex;
  let right = deferTail - 1;
  while (left < right) {
    const first = deferredQueue[left] as EffectNode;
    deferredQueue[left++] = deferredQueue[right];
    deferredQueue[right--] = first;
  }

  const minDeadline = enqueuedAt + timeout;
  if (
    !drainActive &&
    !scheduling &&
    (!drainScheduled || minDeadline < drainDeadline)
  ) {
    scheduleDrain(minDeadline, timeout);
  }
}

function onScheduledDrain(hasBudget: () => boolean): void {
  if (scheduling && propagationStillActive()) {
    drainScheduled = false;
    drainDeadline = INF;
    drainCancel = undefined;
    scheduleContinuation();
    return;
  }
  drainDeferred(hasBudget);
}

function scheduleDrain(deadline: number, timeout: number): void {
  if (drainActive || scheduling) return;
  if (drainScheduled && drainDeadline <= deadline) return;
  drainCancel?.();
  drainScheduled = true;
  drainDeadline = deadline;
  scheduling = true;
  try {
    const scheduler: DeferScheduler =
      deferredLane.scheduler ?? defaultDeferScheduler;
    const cancel = scheduler(onScheduledDrain, timeout);
    if (drainScheduled && drainDeadline === deadline) drainCancel = cancel;
  } finally {
    scheduling = false;
  }
  if (!drainScheduled && deferHead < deferTail) {
    scheduleContinuation();
  }
}

function runDeferredNode(node: EffectNode): void {
  try {
    runEffect(node);
  } catch (error) {
    setTimeout(() => {
      throw error;
    }, 0);
  }
}

function drainDeferred(hasBudget: () => boolean): void {
  if (drainActive) return;
  drainScheduled = false;
  drainDeadline = INF;
  drainCancel = undefined;
  drainActive = true;
  try {
    while (deferHead < deferTail && hasBudget()) {
      const node = deferredQueue[deferHead] as EffectNode;
      deferredQueue[deferHead++] = undefined;
      const flags = node.flags;
      if (flags !== 0) {
        node.flags = flags & ~DeferredQueued;
        runDeferredNode(node);
      }
    }
  } catch (error) {
    drainActive = false;
    throw error;
  }
  drainActive = false;
  if (deferHead < deferTail) {
    const soonest = soonestPendingDeadline();
    if (soonest < INF) {
      if (scheduling) scheduleContinuation();
      else scheduleDrain(soonest, Math.max(0, soonest - now()));
      return;
    }
  }
  clearDeferredQueue();
}

function clearDeferredQueue(): void {
  deferredQueue.length = 0;
  heapNodes.length = 0;
  heapDeadlines.length = 0;
  heapSize = 0;
  maxQueuedDeadline = 0;
  deferHead = 0;
  deferTail = 0;
  cancelContinuation();
}

const runEffect = installDeferredLane(deferEffect);
