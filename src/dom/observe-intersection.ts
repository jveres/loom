// observeIntersection(el, cb, options?) — viewport/root intersection with node lifetime: the
// callback runs on the IntersectionObserver clock (including the spec's initial delivery on
// attach) and detaches when the node is torn down. Returns a Stop for early manual detach.
//
// Pooling: observers with the same root/rootMargin/threshold are shared and routed per target.
// Both viewport pools (keyed by realm) and custom root pools use WeakMaps so pooling never extends
// realm or root lifetime.
import { failSetup } from "../core/lifetime.js";
import type { Stop } from "../loom.js";
import { nodeLifetime } from "./lifetime.js";
import { type ObserverPool, observerPool } from "./observer-pool.js";

export type IntersectionCallback = (entry: IntersectionObserverEntry) => void;

export interface ObserveIntersectionOptions {
  readonly signal?: AbortSignal;
  readonly root?: Element | Document | null;
  readonly rootMargin?: string;
  readonly threshold?: number | readonly number[];
}

type Pool = ObserverPool<IntersectionObserverEntry>;

const poolsByHost = new WeakMap<object, Map<string, Pool>>();

interface NormalizedOptions {
  readonly rootMargin: string;
  readonly threshold: number | number[];
}

const marginCache = new Map<string, string>();
const ZERO_PART = /^[+-]?0(?:\.0+)?(?:[a-z%]+)?$/i;

function normalizeMargin(value = "0px"): string {
  const hit = marginCache.get(value);
  if (hit !== undefined) return hit;
  const [top = "0px", right = top, bottom = top, left = right] = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => (ZERO_PART.test(part) ? "0px" : part));
  const normalized = `${top} ${right} ${bottom} ${left}`;
  if (marginCache.size > 127) marginCache.clear();
  marginCache.set(value, normalized);
  return normalized;
}

function normalizeOptions(
  options?: ObserveIntersectionOptions,
): NormalizedOptions {
  const rootMargin = normalizeMargin(options?.rootMargin);
  const raw = options?.threshold;
  if (raw === undefined || typeof raw === "number")
    return { rootMargin, threshold: raw ?? 0 };
  const unique = [...raw]
    .sort((a, b) => a - b)
    .filter((value, index, list) => value !== list[index - 1]);
  return {
    rootMargin,
    threshold: unique.length <= 1 ? (unique[0] ?? 0) : unique,
  };
}

export function observeIntersection(
  el: Element,
  cb: IntersectionCallback,
  options?: ObserveIntersectionOptions,
): Stop {
  const life = nodeLifetime(el, options?.signal);
  if (!life.active) return life.stop;
  const root = options?.root ?? null;
  const realm = el.ownerDocument.defaultView ?? globalThis;
  const host = root ?? realm;
  const { rootMargin, threshold } = normalizeOptions(options);
  const key = `${rootMargin}|${Array.isArray(threshold) ? threshold.join() : threshold}`;
  let pools = poolsByHost.get(host);
  if (!pools) {
    pools = new Map();
    poolsByHost.set(host, pools);
  }
  let pool = pools.get(key);
  if (!pool) {
    const IO = (realm as typeof globalThis).IntersectionObserver;
    const ownerPools = pools;
    pool = observerPool(
      (dispatch) => new IO(dispatch, { root, rootMargin, threshold }),
      (observer, target) => observer.observe(target),
      () => {
        ownerPools.delete(key);
        if (ownerPools.size === 0) poolsByHost.delete(host);
      },
    );
    pools.set(key, pool);
  }
  try {
    life.add(pool.add(el, cb));
  } catch (error) {
    failSetup(life, error);
  }
  return life.stop;
}
