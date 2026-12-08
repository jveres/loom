// One platform observer shared by many (element, callback) registrations, routed per target.
// Shared by the pooled ResizeObserver (observe-size) and IntersectionObserver (observe-intersection).
import { untrack } from "../core/tracking.js";
import type { Stop } from "../loom.js";

interface TargetObserver {
  unobserve(target: Element): void;
  disconnect(): void;
}

export interface ObserverPool<Entry> {
  /** Route `callback` the entries for `el`. The returned stop is idempotent; the last stop for a
   *  target unobserves it synchronously, and when the pool stays empty through the microtask
   *  checkpoint it disconnects the observer and calls `onEmpty`. */
  readonly add: (el: Element, callback: (entry: Entry) => void) => Stop;
}

export function observerPool<
  Entry extends { readonly target: Element },
  Observer extends TargetObserver,
>(
  create: (dispatch: (entries: readonly Entry[]) => void) => Observer,
  observe: (observer: Observer, el: Element) => void,
  onEmpty: () => void,
): ObserverPool<Entry> {
  type Callback = (entry: Entry) => void;
  const watched = new Map<Element, Callback | Set<Callback>>();
  let evicting = false;
  let dead = false;
  const evict = (): void => {
    if (dead || watched.size !== 0) return;
    dead = true;
    observer.disconnect();
    onEmpty();
  };
  const observer = create((entries) => {
    untrack(() => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i] as Entry;
        const reg = watched.get(entry.target);
        if (typeof reg === "function") reg(entry);
        else if (reg) for (const fn of [...reg]) if (reg.has(fn)) fn(entry);
      }
    });
  });
  return {
    add(el, callback) {
      let token: Callback = callback;
      const prev = watched.get(el);
      if (!prev) {
        try {
          observe(observer, el);
        } catch (error) {
          evict();
          throw error;
        }
        watched.set(el, token);
      } else {
        const set = typeof prev === "function" ? new Set([prev]) : prev;
        if (set.has(token)) token = (entry) => callback(entry);
        set.add(token);
        if (set !== prev) watched.set(el, set);
      }
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        const cur = watched.get(el);
        if (cur !== token) {
          if (!(cur instanceof Set)) return;
          cur.delete(token);
          if (cur.size !== 0) return;
        }
        watched.delete(el);
        observer.unobserve(el);
        if (watched.size === 0 && !evicting) {
          evicting = true;
          queueMicrotask(() => {
            evicting = false;
            evict();
          });
        }
      };
    },
  };
}
