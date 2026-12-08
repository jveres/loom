// weakMemo(compute, version?) — a per-OBJECT memo: one value per key
// object, held weakly (a dropped key drops its entry), recomputed
// when `version` (any Read — a revision counter, a document version)
// moves. computed() memoizes one value; keyedStates keys by string;
// this is the shape for "the border outset of THIS element, until the
// document changes". Both computation and version reads are UNTRACKED — a
// lookup, never a subscription — so the memo is invalidated lazily and
// costs no effect.
import { untrack } from "./core/tracking.js";
import type { Read } from "./loom.js";

const undefinedSentinel = /* @__PURE__ */ Symbol();

export function weakMemo<K extends object, V>(
  compute: (key: K) => V,
  version?: Read<unknown>,
): (key: K) => V {
  let cache = new WeakMap<K, V | symbol>();
  let stamp: unknown;
  let stamped = false;
  let pendingKey!: K;
  const runCompute = (): V => compute(pendingKey);

  return (key) => {
    if (version) {
      const now = untrack(version);
      if (!stamped || now !== stamp) {
        stamped = true;
        stamp = now;
        cache = new WeakMap<K, V | symbol>();
      }
    }
    const hit = cache.get(key);
    if (hit !== undefined) {
      return (hit === undefinedSentinel ? undefined : hit) as V;
    }
    pendingKey = key;
    const value = untrack(runCompute);
    cache.set(key, value === undefined ? undefinedSentinel : value);
    return value;
  };
}
