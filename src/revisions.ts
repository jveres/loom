// revisions(options?) — a keyed revision bus with ANCESTOR-PATH
// semantics: `read(path)` is a tracked read of the path's revision
// (a lazily created counter per path), `invalidate(...paths)` bumps
// each path AND its dotted ancestors up to the root (""), batched and
// de-duplicated so every dependent runs once. A dependent that reads
// "a.b" re-runs for writes at "a.b" or "a.b.c", never for "a.x"; a
// root reader ("") re-runs for everything. The one-key form (a single
// "document version") is `read("")`/`invalidate("")`.
//
// Paths with no cell cost nothing to invalidate (no reader, no work).
import { isTracking } from "./core/tracking.js";
import {
  batch,
  hasStateSubscribers,
  type NodeOptions,
  type State,
  state,
  untrack,
  update,
} from "./loom.js";

export interface Revisions {
  /** Tracked read of `path`'s revision — subscribes the caller. */
  read(path: string): number;
  /** Bump `paths` and their ancestors; one batch, each cell once. */
  invalidate(...paths: readonly string[]): void;
  /** Retained path cells, including cells without subscribers. */
  readonly size: number;
  /** Drop matching unsubscribed paths (all by default). Recreated counters start at zero. */
  prune(match?: string | ((path: string) => boolean)): number;
}

export interface RevisionsOptions extends NodeOptions {
  /** The path separator (default "."). */
  readonly separator?: string;
}

const incrementRevision = (n: number): number => n + 1;

export function revisions(options: RevisionsOptions = {}): Revisions {
  const separator = options.separator ?? ".";
  if (separator.length === 0)
    throw new RangeError("Revision separator must not be empty.");
  const labelPrefix = options.label;
  const baseOptions: NodeOptions | undefined = options.internal
    ? { internal: true }
    : undefined;
  const cells = new Map<string, State<number> | number>();
  let stateCount = 0;

  const makeState = (path: string, initial: number): State<number> => {
    const created = state(
      initial,
      labelPrefix !== undefined
        ? {
            label: `${labelPrefix}.${path || "root"}`,
            ...(baseOptions ?? {}),
          }
        : baseOptions,
    );
    stateCount++;
    return created;
  };

  return {
    get size() {
      return cells.size;
    },
    prune(match) {
      const total = cells.size;
      if (total === 0) return 0;
      if (match === undefined) {
        if (stateCount === 0) {
          cells.clear();
          return total;
        }
        let dropped = 0;
        cells.forEach((found, path) => {
          if (typeof found === "number") {
            cells.delete(path);
            dropped++;
          } else if (!hasStateSubscribers(found)) {
            cells.delete(path);
            stateCount--;
            dropped++;
          }
        });
        return dropped;
      }
      if (typeof match === "string") {
        let dropped = 0;
        cells.forEach((found, path) => {
          if (!path.includes(match)) return;
          if (typeof found === "number") {
            cells.delete(path);
            dropped++;
          } else if (!hasStateSubscribers(found)) {
            cells.delete(path);
            stateCount--;
            dropped++;
          }
        });
        return dropped;
      }
      return untrack(() => {
        let dropped = 0;
        cells.forEach((found, path) => {
          if (!match(path)) return;
          if (typeof found === "number") {
            cells.delete(path);
            dropped++;
          } else if (!hasStateSubscribers(found)) {
            cells.delete(path);
            stateCount--;
            dropped++;
          }
        });
        return dropped;
      });
    },
    read(path) {
      const found = cells.get(path);
      if (typeof found === "function") return found();
      if (!isTracking()) {
        if (found === undefined) {
          cells.set(path, 0);
          return 0;
        }
        return found;
      }
      const cell = makeState(path, found ?? 0);
      cells.set(path, cell);
      return cell();
    },
    invalidate(...paths) {
      if (cells.size === 0 || paths.length === 0) return;
      const seen = paths.length > 1 ? new Set<string>() : undefined;
      if (stateCount === 0) {
        for (let i = 0; i < paths.length; i++) {
          let current = paths[i] as string;
          for (;;) {
            if (seen !== undefined) {
              if (seen.has(current)) break;
              seen.add(current);
            }
            const found = cells.get(current);
            if (found !== undefined) cells.set(current, (found as number) + 1);
            if (!current) break;
            const split = current.lastIndexOf(separator);
            current = split < 0 ? "" : current.slice(0, split);
          }
        }
        return;
      }
      let toUpdate: Array<State<number>> | undefined;
      let firstState: State<number> | undefined;
      for (let i = 0; i < paths.length; i++) {
        let current = paths[i] as string;
        for (;;) {
          if (seen !== undefined) {
            if (seen.has(current)) break;
            seen.add(current);
          }
          const found = cells.get(current);
          if (typeof found === "number") {
            cells.set(current, found + 1);
          } else if (found !== undefined) {
            if (firstState === undefined) firstState = found;
            else if (toUpdate === undefined) toUpdate = [firstState, found];
            else toUpdate.push(found);
          }
          if (!current) break;
          const split = current.lastIndexOf(separator);
          current = split < 0 ? "" : current.slice(0, split);
        }
      }
      if (toUpdate !== undefined) {
        batch(() => {
          for (let i = 0; i < toUpdate.length; i++) {
            update(toUpdate[i] as State<number>, incrementRevision);
          }
        });
      } else if (firstState !== undefined) {
        update(firstState, incrementRevision);
      }
    },
  };
}
