// Imperative helpers remain standalone until a reactive runtime is loaded.
type Untrack = <T>(run: () => T) => T;
let runUntracked: Untrack = (run) => run();
export let isTracking: () => boolean = () => false;
export function installUntrack(
  run: Untrack,
  hasAmbientTracking: () => boolean = () => false,
): void {
  runUntracked = run;
  isTracking = hasAmbientTracking;
}
export function untrack<T>(run: () => T): T {
  return runUntracked(run);
}
