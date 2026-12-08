import { throwCollected } from "../core/errors.js";
import { untrack } from "../core/tracking.js";
import { dispose, onUnmount, remove } from "./ownership-base.js";

export interface ListSource<T> {
  readonly length: number;
  at(index: number): T | undefined;
}

export interface VirtualList<T> {
  /** The holder element to mount inside a scroll container. */
  readonly el: HTMLElement;
  /** Replace the backing source and re-window. */
  setItems(source: ListSource<T>): void;
  /** Recompute the window against the current scroll position. */
  refresh(): void;
  /** Scroll the parent container to the end of the list. */
  scrollToEnd(): void;
  /** Scroll so the row at `index` is centered in the viewport. */
  scrollToIndex(index: number): void;
  /** Detach listeners and clear mounted rows. */
  stop(): void;
}

export interface VirtualListOptions<T> {
  readonly signal?: AbortSignal;
  readonly document?: Document;
  /** Uniform row height in pixels. */
  readonly rowHeight: number;
  /** Stable identity for an item, so a row can be reused across windows. */
  readonly key: (item: T) => string | number;
  /** Build a row when `reuse` is null, else update `reuse` in place and return it. */
  readonly render: (item: T, reuse: HTMLElement | null) => HTMLElement;
  /** Extra rows rendered above and below the viewport (default 6). */
  readonly overscan?: number;
}

export function virtualList<T>(options: VirtualListOptions<T>): VirtualList<T> {
  const h = options.rowHeight;
  const overscan = options.overscan ?? 6;
  if (
    !Number.isFinite(h) ||
    h <= 0 ||
    !Number.isInteger(overscan) ||
    overscan < 0
  )
    throw new RangeError(
      "Virtual row height must be positive and overscan a non-negative integer.",
    );
  const doc = options.document ?? document;
  const el = doc.createElement("div");
  const view = doc.defaultView ?? globalThis;
  let stopped = options.signal?.aborted ?? false;
  el.style.position = "relative";
  const sizer = doc.createElement("div");
  sizer.style.cssText = "width:1px;pointer-events:none";
  el.appendChild(sizer);
  let items: ListSource<T> = [];
  let itemsArray: readonly T[] | null = items as readonly T[];

  interface MountedRow {
    row: HTMLElement;
    /** Source revision/index last rendered; unchanged stationary rows need no render call. */
    revision: number;
    index: number;
    pass: number;
  }

  const mounted = new Map<string | number, MountedRow>();
  let pendingItem!: T;
  let pendingReuse: HTMLElement | null = null;
  const callRender = (): HTMLElement =>
    options.render(pendingItem, pendingReuse);

  let scroller: HTMLElement | null = null;
  let raf = 0;
  let revision = 0;
  let pass = 0;
  let windowStart = -1;
  let windowEnd = -1;
  let windowRevision = -1;

  const reconcile = (force = true): void => {
    if (stopped) return;
    const sp = scroller;
    if (!sp) return;
    const vh = sp.clientHeight;
    if (vh === 0) return; // hidden (e.g. inactive tab); reconciles again when shown
    const offset =
      sp.getBoundingClientRect().top - el.getBoundingClientRect().top;
    const total = items.length;
    let start = Math.floor(offset / h) - overscan;
    if (start < 0) start = 0;
    let end = Math.ceil((offset + vh) / h) + overscan;
    if (end > total) end = total;
    if (
      !force &&
      start === windowStart &&
      end === windowEnd &&
      revision === windowRevision
    )
      return;
    // Only a completed pass can be skipped. Failed rendering must remain retryable.
    windowRevision = -1;
    const currentPass = ++pass;
    let disposalErrors: unknown[] | undefined;
    let kept = 0;
    const arr = itemsArray;

    for (let i = start; i < end; i++) {
      const item = arr !== null ? arr[i] : items.at(i);
      if (item === undefined) continue;
      const k = options.key(item);
      const existing = mounted.get(k);
      if (existing !== undefined) {
        if (existing.pass !== currentPass) {
          existing.pass = currentPass;
          kept++;
        }
        if (existing.revision === revision && existing.index === i) {
          continue;
        }
      }
      pendingItem = item;
      pendingReuse = existing?.row ?? null;
      const row = untrack(callRender);
      row.style.transform = `translateY(${i * h}px)`;
      if (existing === undefined) {
        el.appendChild(row);
        mounted.set(k, { row, revision, index: i, pass: currentPass });
        kept++;
      } else {
        const prev = existing.row;
        existing.revision = revision;
        existing.index = i;
        if (row !== prev) {
          prev.parentNode?.insertBefore(row, prev);
          existing.row = row;
          try {
            remove(prev);
          } catch (error) {
            disposalErrors ??= [];
            disposalErrors.push(error);
          }
        }
      }
    }

    if (kept !== mounted.size) {
      for (const [k, entry] of mounted) {
        if (entry.pass !== currentPass) {
          mounted.delete(k);
          try {
            remove(entry.row);
          } catch (error) {
            disposalErrors ??= [];
            disposalErrors.push(error);
          }
        }
      }
    }

    if (disposalErrors !== undefined) {
      throwCollected(
        disposalErrors,
        "Multiple virtual-list rows failed to dispose.",
      );
    }
    windowStart = start;
    windowEnd = end;
    windowRevision = revision;
  };

  const schedule = (): void => {
    if (raf || stopped) return;
    raf = view.requestAnimationFrame(() => {
      raf = 0;
      reconcile(false);
    });
  };

  const ensureScroller = (): void => {
    if (scroller || stopped) return;
    const sp = el.parentElement;
    if (!sp) return;
    scroller = sp;
    sp.addEventListener("scroll", schedule, { passive: true });
  };

  let release = (): void => {};
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    options.signal?.removeEventListener("abort", stop);
    release();
    if (raf) view.cancelAnimationFrame(raf);
    scroller?.removeEventListener("scroll", schedule);
    scroller = null;
    try {
      dispose(el);
    } finally {
      mounted.clear();
      el.replaceChildren();
    }
  };

  if (!stopped) {
    release = onUnmount(el, stop);
    options.signal?.addEventListener("abort", stop, { once: true });
  }

  return {
    el,
    setItems(next) {
      if (stopped) return;
      items = next;
      itemsArray = Array.isArray(next) ? (next as readonly T[]) : null;
      revision++;
      sizer.style.height = `${next.length * h}px`;
      ensureScroller();
      reconcile();
    },
    refresh() {
      ensureScroller();
      reconcile();
    },
    scrollToEnd() {
      if (stopped || !scroller) return;
      scroller.scrollTop = scroller.scrollHeight;
      reconcile();
    },
    scrollToIndex(index) {
      if (stopped || !scroller) return;
      scroller.scrollTop = Math.max(
        0,
        index * h - (scroller.clientHeight - h) / 2,
      );
      reconcile();
    },
    stop,
  };
}
