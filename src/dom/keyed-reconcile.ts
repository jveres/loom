import { untrack } from "../core/tracking.js";
import type { Read } from "../loom.js";
import { removeNodes, withConstructionRollback } from "./ownership-base.js";
import { positionOrdered } from "./place.js";

/** Called untracked for a reused key whose item changed by reference/value (===). */
export type ListUpdate<T> = (node: Element, item: T, previous: T) => void;

export interface EachOptions<T> {
  readonly update?: ListUpdate<T>;
}

export interface ListOptions<T> extends EachOptions<T> {
  readonly signal?: AbortSignal;
  readonly key: (item: T) => string | number;
  readonly render: (item: T, key: string) => Element;
  readonly reorder?: Read<boolean>;
}

export type LoomKey = string | number;

interface RowEntry<T> {
  readonly key: LoomKey;
  node: Element;
  pass: number;
  item: T;
}

interface KeyedCache<T> {
  readonly entries: Map<LoomKey, RowEntry<T>>;
  list: RowEntry<T>[];
  ordered: Element[];
}

const cacheKey = /* @__PURE__ */ Symbol();

type CachedNodes<T> = Map<LoomKey, Element> & {
  [cacheKey]?: KeyedCache<T>;
};

let nextPass = 0;

function dupKey(k: LoomKey): never {
  throw new Error(`Duplicate Loom key "${k}".`);
}

function sameKey(a: LoomKey, b: LoomKey): boolean {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

// Validate identities before rendering, stage new resources, then commit placement
// before retiring old rows. Both keyed APIs share these failure guarantees.
export function reconcileKeyed<T>(
  parent: Node,
  before: Node | null,
  items: readonly T[],
  nodes: Map<LoomKey, Element>,
  key: (item: T) => LoomKey,
  render: (item: T, key: string) => Element,
  reorder = true,
  update?: ListUpdate<T>,
): void {
  let cache = (nodes as CachedNodes<T>)[cacheKey];
  if (!cache || (nodes.size === 0 && cache.list.length !== 0)) {
    const entries = new Map<LoomKey, RowEntry<T>>();
    const list: RowEntry<T>[] = [];
    const ordered: Element[] = [];
    if (nodes.size > 0) {
      for (const [k, node] of nodes) {
        const entry: RowEntry<T> = {
          key: k,
          node,
          pass: 0,
          item: undefined as T,
        };
        entries.set(k, entry);
        list.push(entry);
        ordered.push(node);
      }
    }
    cache = { entries, list, ordered };
    (nodes as CachedNodes<T>)[cacheKey] = cache;
  }

  const entries = cache.entries;
  const prevList = cache.list;
  const prevOrdered = cache.ordered;
  const prevLen = prevList.length;
  const length = items.length;
  const pass = ++nextPass;
  const delta = prevLen - length;

  let same = length === prevLen;
  let nextList: Array<RowEntry<T> | undefined> | undefined;
  let nextOrdered: Array<Element | undefined> | undefined;
  let nextKeys: LoomKey[] | undefined;
  let reused = 0;
  let firstNewKey: LoomKey | undefined;
  let hasFirstNewKey = false;
  let newKeys: Set<LoomKey> | undefined;

  for (let index = 0; index < length; index++) {
    const k = key(items[index] as T);
    if (same) {
      if (sameKey(k, (prevList[index] as RowEntry<T>).key)) continue;
      same = false;
    }
    if (!nextList) {
      nextList = new Array<RowEntry<T> | undefined>(length);
      nextOrdered = new Array<Element | undefined>(length);
      for (let i = 0; i < index; i++) {
        const prev = prevList[i] as RowEntry<T>;
        prev.pass = pass;
        nextList[i] = prev;
        nextOrdered[i] = prev.node;
      }
      reused = index;
    }
    let existing: RowEntry<T> | undefined;
    if (prevLen > 0) {
      const sameSlot = index < prevLen ? prevList[index] : undefined;
      if (sameSlot !== undefined && sameKey(sameSlot.key, k)) {
        existing = sameSlot;
      } else {
        const shifted = index + delta;
        const shiftedSlot =
          shifted >= 0 && shifted < prevLen ? prevList[shifted] : undefined;
        if (shiftedSlot !== undefined && sameKey(shiftedSlot.key, k)) {
          existing = shiftedSlot;
        } else {
          const rev = prevLen - 1 - index;
          const revSlot = rev >= 0 && rev < prevLen ? prevList[rev] : undefined;
          if (revSlot !== undefined && sameKey(revSlot.key, k)) {
            existing = revSlot;
          } else {
            existing = entries.get(k);
          }
        }
      }
    }
    if (existing !== undefined) {
      if (existing.pass === pass) dupKey(k);
      existing.pass = pass;
      nextList[index] = existing;
      (nextOrdered as Array<Element | undefined>)[index] = existing.node;
      reused++;
    } else {
      nextKeys ??= new Array<LoomKey>(length);
      nextKeys[index] = k;
      if (!hasFirstNewKey) {
        firstNewKey = k;
        hasFirstNewKey = true;
      } else if (newKeys === undefined) {
        if (sameKey(k, firstNewKey as LoomKey)) dupKey(k);
        newKeys = new Set([firstNewKey as LoomKey, k]);
      } else {
        if (newKeys.has(k)) dupKey(k);
        newKeys.add(k);
      }
    }
  }

  const place = (list: readonly Element[]): void => {
    if (reorder) positionOrdered(parent, list, before);
    else {
      for (let i = 0; i < list.length; i++) {
        const node = list[i] as Element;
        if (!node.parentNode) parent.appendChild(node);
      }
    }
  };

  if (same) {
    if (length !== 0) {
      if (update) {
        withConstructionRollback(() => {
          untrack(() => {
            for (let i = 0; i < length; i++) {
              const entry = prevList[i] as RowEntry<T>;
              const item = items[i] as T;
              if (item !== entry.item) update(entry.node, item, entry.item);
            }
          });
          place(prevOrdered);
        });
        for (let i = 0; i < length; i++) {
          (prevList[i] as RowEntry<T>).item = items[i] as T;
        }
      } else {
        place(prevOrdered);
      }
    }
    return;
  }

  const committedList = (nextList ?? []) as RowEntry<T>[];
  const committedOrdered = (nextOrdered ?? []) as Element[];

  if (reused === length && update === undefined) {
    if (length !== 0) place(committedOrdered);
  } else {
    let created: RowEntry<T>[] | undefined;
    withConstructionRollback(() => {
      try {
        untrack(() => {
          for (let index = 0; index < length; index++) {
            const entry = committedList[index];
            const item = items[index] as T;
            if (entry === undefined) {
              const k = (nextKeys as LoomKey[])[index] as LoomKey;
              const keyText = typeof k === "string" ? k : `${k}`;
              const node = render(item, keyText);
              const fresh: RowEntry<T> = { key: k, node, pass, item };
              created ??= [];
              created.push(fresh);
              node.setAttribute("data-loom-key", keyText);
              committedList[index] = fresh;
              committedOrdered[index] = node;
            } else if (update && item !== entry.item) {
              update(entry.node, item, entry.item);
            }
          }
        });
        if (prevLen === 0 && length !== 0) {
          const fragment = (
            parent.ownerDocument ?? document
          ).createDocumentFragment();
          for (let i = 0; i < length; i++) {
            fragment.appendChild(committedOrdered[i] as Element);
          }
          parent.insertBefore(fragment, before);
        } else {
          place(committedOrdered);
        }
      } catch (error) {
        removeNodes(created ? created.map((entry) => entry.node) : [], [error]);
      }
    });
    if (created) {
      for (let i = 0; i < created.length; i++) {
        const entry = created[i] as RowEntry<T>;
        entries.set(entry.key, entry);
        nodes.set(entry.key, entry.node);
      }
    }
    if (update) {
      for (let index = 0; index < length; index++) {
        (committedList[index] as RowEntry<T>).item = items[index] as T;
      }
    }
  }

  cache.list = committedList;
  cache.ordered = committedOrdered;
  if (reused !== prevLen) {
    const outgoing: Element[] = [];
    for (let i = 0; i < prevLen; i++) {
      const entry = prevList[i] as RowEntry<T>;
      if (entry.pass === pass) continue;
      entries.delete(entry.key);
      nodes.delete(entry.key);
      outgoing.push(entry.node);
    }
    removeNodes(outgoing);
  }
}
