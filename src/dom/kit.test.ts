// @vitest-environment happy-dom
import { batch, scope, state } from "loom";
import {
  observeIntersection,
  observeMutation,
  observeSize,
} from "loom/browser";
import {
  bind,
  h,
  onMount,
  onUnmount,
  pause,
  remove,
  resume,
  when,
} from "loom/dom";
// @vitest-environment happy-dom
// Kit helpers: bind / observeSize / observeIntersection / observeMutation / onMount.
import { afterEach, describe, expect, it, vi } from "vitest";

describe("bind", () => {
  it("is effect + node lifetime + attribution in one call", () => {
    const label = state("a");
    const el = h("div");
    bind(el, () => {
      el.textContent = label();
    });
    expect(el.textContent).toBe("a");
    label("b");
    expect(el.textContent).toBe("b");
    remove(el); // node teardown disposes the binding
    label("c");
    expect(el.textContent).toBe("b");
  });
  it("offers an explicit manual binding for early disposal", () => {
    const value = state(0);
    const el = h("div");
    let runs = 0;
    const stop = bind(el, () => {
      value();
      runs++;
    });
    stop();
    value(1);
    expect(runs).toBe(1);
    remove(el); // second disposal via teardown must be harmless
  });
  it("runs the effect cleanup on re-run and teardown", () => {
    const value = state(0);
    const el = h("div");
    const cleanups: number[] = [];
    bind(el, () => {
      const v = value();
      return () => cleanups.push(v);
    });
    value(1);
    expect(cleanups).toEqual([0]);
    remove(el);
    expect(cleanups).toEqual([0, 1]);
  });
});
describe("observeSize", () => {
  // happy-dom does no layout, so drive the shared observer through a stub.
  let instances: Array<{
    observed: Element[];
    cb: ResizeObserverCallback;
    disconnected: boolean;
  }> = [];
  function stubRO(): void {
    instances = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        record = {
          observed: [] as Element[],
          cb: (() => {}) as ResizeObserverCallback,
          disconnected: false,
        };
        constructor(cb: ResizeObserverCallback) {
          this.record.cb = cb;
          instances.push(this.record);
        }
        observe(el: Element): void {
          this.record.observed.push(el);
        }
        unobserve(el: Element): void {
          this.record.observed = this.record.observed.filter((e) => e !== el);
        }
        disconnect(): void {
          this.record.disconnected = true;
        }
      },
    );
  }
  function fire(el: Element): void {
    const inst = instances.at(-1);
    inst?.cb(
      [{ target: el } as ResizeObserverEntry],
      inst as unknown as ResizeObserver,
    );
  }
  afterEach(() => vi.unstubAllGlobals());
  it("shares one observer, routes entries, and tears down with the node", async () => {
    stubRO();
    const a = h("div");
    const b = h("div");
    const seen: string[] = [];
    observeSize(a, () => seen.push("a"));
    observeSize(a, () => seen.push("a2")); // second cb, same element
    observeSize(b, () => seen.push("b"));
    expect(instances.length).toBe(1); // ONE observer app-wide
    fire(a);
    fire(b);
    expect(seen).toEqual(["a", "a2", "b"]);
    remove(a); // node teardown detaches both of a's callbacks
    fire(a);
    expect(seen).toEqual(["a", "a2", "b"]);
    remove(b); // last watcher gone -> observer disconnected on microtask
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(true);
  });
  it("manual stop detaches just that callback", () => {
    stubRO();
    const el = h("div");
    const seen: string[] = [];
    const stop = observeSize(el, () => seen.push("one"));
    observeSize(el, () => seen.push("two"));
    stop();
    fire(el);
    expect(seen).toEqual(["two"]);
    remove(el);
  });
  it("reuses the pooled observer across synchronous stop and re-add, then disconnects on microtask when empty", async () => {
    stubRO();
    const a = h("div");
    const b = h("div");
    const seen: string[] = [];
    const stop1 = observeSize(a, () => seen.push("a"));
    expect(instances.length).toBe(1);
    stop1();
    const stop2 = observeSize(b, () => seen.push("b"));
    expect(instances.length).toBe(1);
    expect(instances[0]?.disconnected).toBe(false);
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(false);
    fire(b);
    expect(seen).toEqual(["b"]);
    stop2();
    expect(instances[0]?.disconnected).toBe(false);
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(true);
  });
});
describe("onMount", () => {
  it("fires once on a microtask when inserted in the same task", async () => {
    const el = h("div");
    const calls: Node[] = [];
    onMount(el, (n) => calls.push(n));
    document.body.append(el); // same-task insertion — the documented contract
    expect(calls).toEqual([]); // not synchronous
    await Promise.resolve();
    expect(calls).toEqual([el]);
    el.remove();
  });
  it("fires for an already-connected element", async () => {
    const el = h("div");
    document.body.append(el);
    let fired = 0;
    onMount(el, () => fired++);
    await Promise.resolve();
    expect(fired).toBe(1);
    el.remove();
  });
  it("falls back to observation for late insertion, still fires once", async () => {
    const el = h("div");
    let fired = 0;
    onMount(el, () => fired++);
    await Promise.resolve(); // microtask passes disconnected -> pending
    expect(fired).toBe(0);
    document.body.append(el);
    await vi.waitFor(() => expect(fired).toBe(1));
    el.remove();
  });
  it("cancel and loom teardown both drop a pending hook", async () => {
    const a = h("div");
    const b = h("div");
    let fired = 0;
    const cancel = onMount(a, () => fired++);
    onMount(b, () => fired++);
    cancel();
    remove(b); // never mounted: teardown must clear the pending entry
    await Promise.resolve();
    document.body.append(a, b);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fired).toBe(0);
    a.remove();
    b.remove();
  });
  it("works as the JSX prop in both spellings", async () => {
    const calls: string[] = [];
    const el = h("div", { onmount: () => calls.push("lower") });
    const el2 = h("div", { onMount: () => calls.push("camel") });
    document.body.append(el, el2);
    await Promise.resolve();
    expect(calls).toEqual(["lower", "camel"]);
    el.remove();
    el2.remove();
  });
  it("observes late insertion in the node's ownerDocument", async () => {
    const iframe = document.createElement("iframe");
    document.body.append(iframe);
    const foreignDocument = iframe.contentDocument;
    expect(foreignDocument).not.toBeNull();
    if (!foreignDocument) return;
    const el = foreignDocument.createElement("div");
    const mounted = vi.fn();
    onMount(el, mounted);
    await Promise.resolve();
    foreignDocument.body.append(el);
    await vi.waitFor(() => expect(mounted).toHaveBeenCalledWith(el));
    remove(el);
    iframe.remove();
  });
});
describe("observeMutation", () => {
  it("delivers records and detaches with the node", async () => {
    const el = h("div");
    const seen: string[] = [];
    observeMutation(
      el,
      (records) => {
        for (const r of records) seen.push(r.type);
      },
      { attributes: true },
    );
    el.setAttribute("data-x", "1");
    await vi.waitFor(() => expect(seen).toEqual(["attributes"]));
    remove(el); // node teardown disconnects
    el.setAttribute("data-x", "2");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(seen).toEqual(["attributes"]);
  });
  it("manual stop is idempotent with teardown", () => {
    const el = h("div");
    const stop = observeMutation(el, () => {}, { childList: true });
    stop();
    remove(el); // second detach must be harmless
  });
});
describe("observeIntersection", () => {
  let instances: Array<{
    observed: Element[];
    cb: IntersectionObserverCallback;
    disconnected: boolean;
  }> = [];
  function stubIO(): void {
    instances = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        record = {
          observed: [] as Element[],
          cb: (() => {}) as IntersectionObserverCallback,
          disconnected: false,
        };
        constructor(cb: IntersectionObserverCallback) {
          this.record.cb = cb;
          instances.push(this.record);
        }
        observe(el: Element): void {
          this.record.observed.push(el);
        }
        unobserve(el: Element): void {
          this.record.observed = this.record.observed.filter((e) => e !== el);
        }
        disconnect(): void {
          this.record.disconnected = true;
        }
      },
    );
  }
  afterEach(() => vi.unstubAllGlobals());
  it("pools same-options observers and routes by target", async () => {
    stubIO();
    const a = h("div");
    const b = h("div");
    const seen: string[] = [];
    observeIntersection(a, () => seen.push("a"));
    observeIntersection(b, () => seen.push("b"));
    expect(instances.length).toBe(1); // shared default pool
    observeIntersection(a, () => seen.push("a-margin"), {
      rootMargin: "10px",
    });
    expect(instances.length).toBe(2); // distinct options -> distinct pool
    const inst = instances[0];
    inst?.cb(
      [{ target: a } as unknown as IntersectionObserverEntry],
      inst as unknown as IntersectionObserver,
    );
    expect(seen).toEqual(["a"]);
    remove(a);
    remove(b);
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(true);
    expect(instances[1]?.disconnected).toBe(true);
  });
  it("pools equivalent options for viewport and custom roots", async () => {
    stubIO();
    const a = h("div");
    const b = h("div");
    const root = h("div");
    observeIntersection(a, () => {});
    observeIntersection(b, () => {}, { rootMargin: "0" });
    expect(instances.length).toBe(1);
    observeIntersection(a, () => {}, { root, threshold: [0.5, 0] });
    observeIntersection(b, () => {}, { root, threshold: [0, 0.5] });
    expect(instances.length).toBe(2);
    remove(a);
    remove(b);
    await Promise.resolve();
    expect(instances.every((i) => i.disconnected)).toBe(true);
  });
  it("reuses the pooled observer across synchronous stop and re-observe of same or new targets", async () => {
    stubIO();
    const root = h("div");
    const a = h("div");
    const b = h("div");
    const seen: string[] = [];
    const stop1 = observeIntersection(a, () => seen.push("a1"), {
      root,
      rootMargin: "100px 0px 0px 0px",
    });
    expect(instances.length).toBe(1);
    stop1();
    expect(instances[0]?.observed).toEqual([]);
    // Re-observing the same element or a different element in the same tick reuses the observer.
    const stop2 = observeIntersection(a, () => seen.push("a2"), {
      root,
      rootMargin: "100px 0px 0px 0px",
    });
    expect(instances.length).toBe(1);
    expect(instances[0]?.observed).toEqual([a]);
    stop2();
    const stop3 = observeIntersection(b, () => seen.push("b"), {
      root,
      rootMargin: "100px 0px 0px 0px",
    });
    expect(instances.length).toBe(1);
    expect(instances[0]?.observed).toEqual([b]);
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(false);
    const inst = instances[0];
    inst?.cb(
      [{ target: b } as unknown as IntersectionObserverEntry],
      inst as unknown as IntersectionObserver,
    );
    expect(seen).toEqual(["b"]);
    stop3();
    await Promise.resolve();
    expect(instances[0]?.disconnected).toBe(true);
    // A later observe after eviction creates a fresh observer cleanly.
    const stop4 = observeIntersection(a, () => seen.push("a3"), {
      root,
      rootMargin: "100px 0px 0px 0px",
    });
    expect(instances.length).toBe(2);
    stop4();
    await Promise.resolve();
    expect(instances[1]?.disconnected).toBe(true);
  });

  it("handles duplicate identical callbacks and sibling teardown cleanly under single-callback pooling", async () => {
    stubIO();
    const root = h("div");
    const a = h("div");
    let hits = 0;
    const cb = () => {
      hits += 1;
    };
    const stop1 = observeIntersection(a, cb, { root, rootMargin: "10px 0px" });
    const stop2 = observeIntersection(a, cb, {
      root,
      rootMargin: "10px 0 10px 0px",
    });
    expect(instances.length).toBe(1);
    const inst = instances[0];
    inst?.cb(
      [{ target: a } as unknown as IntersectionObserverEntry],
      inst as unknown as IntersectionObserver,
    );
    expect(hits).toBe(2);
    stop1();
    expect(inst?.observed).toEqual([a]);
    inst?.cb(
      [{ target: a } as unknown as IntersectionObserverEntry],
      inst as unknown as IntersectionObserver,
    );
    expect(hits).toBe(3);
    stop2();
    expect(inst?.observed).toEqual([]);
    await Promise.resolve();
    expect(inst?.disconnected).toBe(true);
  });
});
describe("pause/resume (subtree)", () => {
  it("suspends bindings, delivers one catch-up on resume, nests", () => {
    const label = state("a");
    const root = h("section");
    const child = h("div");
    root.append(child);
    let runs = 0;
    bind(child, () => {
      label();
      runs++;
    });
    expect(runs).toBe(1);
    pause(root);
    label("b");
    label("c");
    expect(runs).toBe(1); // suspended, stays subscribed
    pause(root); // nested pause
    resume(root);
    label("d");
    expect(runs).toBe(1); // still one level deep
    resume(root);
    expect(runs).toBe(2); // one coalesced catch-up at the latest value
    expect(child.textContent).toBe("");
    label("e");
    expect(runs).toBe(3);
    remove(root);
  });
  it("suspends dynamic slot effects without inspection metadata", () => {
    const visible = state(true);
    const root = h(
      "section",
      null,
      when(visible, () => "shown"),
    );
    pause(root);
    visible(false);
    expect(root.textContent).toBe("shown");
    resume(root);
    expect(root.textContent).toBe("");
    remove(root);
  });
  it("leaves manual disposers and unrelated subtrees alone", () => {
    const value = state(0);
    const inside = h("div");
    const outside = h("div");
    let insideRuns = 0;
    let outsideRuns = 0;
    const manual = vi.fn();
    bind(inside, () => {
      value();
      insideRuns++;
    });
    onUnmount(inside, manual); // non-effect disposer: not pausable, not called
    bind(outside, () => {
      value();
      outsideRuns++;
    });
    pause(inside);
    value(1);
    expect(insideRuns).toBe(1);
    expect(outsideRuns).toBe(2);
    expect(manual).not.toHaveBeenCalled();
    resume(inside);
    expect(insideRuns).toBe(2);
    remove(inside);
    remove(outside);
    expect(manual).toHaveBeenCalledTimes(1);
  });
});
describe("pause edge cases (audit round)", () => {
  it("an effect queued before pause stays suspended until resume", () => {
    const value = state(0);
    const el = h("div");
    let runs = 0;
    bind(el, () => {
      value();
      runs++;
    });
    batch(() => {
      value(1); // queued...
      pause(el); // ...then paused before the flush
    });
    expect(runs).toBe(1); // did not run at flush
    resume(el);
    expect(runs).toBe(2); // catch-up delivers it
    remove(el);
  });
  it("scope resume does not wake a subtree-paused effect", () => {
    const value = state(0);
    const el = h("div");
    let runs = 0;
    const s = scope(() => {
      bind(el, () => {
        value();
        runs++;
      });
    });
    pause(el);
    s.pause();
    value(1);
    s.resume(); // scope side wakes; the direct pause must still hold
    expect(runs).toBe(1);
    resume(el);
    expect(runs).toBe(2);
    s.stop();
    remove(el);
  });
  it("remove() of a paused subtree disposes cleanly; stray resume is a no-op", () => {
    const value = state(0);
    const el = h("div");
    let runs = 0;
    bind(el, () => {
      value();
      runs++;
    });
    pause(el);
    value(1);
    remove(el); // dispose while paused
    resume(el); // nothing owned anymore — must not throw or run
    value(2);
    expect(runs).toBe(1);
    const fresh = h("div");
    resume(fresh); // resume without any prior pause: no-op
  });
});
it("dom pause suspends a deferred effect already in the lane", async () => {
  await import("../core/defer.js");
  const { configure } = await import("../loom.js");
  // Synchronous scheduler: drain immediately when scheduled.
  configure({
    deferScheduler: (drain) => {
      queueMicrotask(() => drain(() => true));
      return () => {};
    },
  });
  const value = state(0);
  const el = h("div");
  let runs = 0;
  bind(
    el,
    () => {
      value();
      runs++;
    },
    { defer: true },
  );
  value(1); // enqueued in the lane...
  pause(el); // ...paused before the drain fires
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(runs).toBe(1); // drain skipped it
  resume(el);
  // A deferred effect resumes on its own lane, not synchronously.
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(runs).toBe(2);
  remove(el);
});
