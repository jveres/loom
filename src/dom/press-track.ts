import { untrack } from "../core/tracking.js";
import type { Stop } from "../loom.js";

/** Track one primary-button press at a time on `el`: `onChange(true)` at pointerdown, then
 *  `onChange(false)` when that pointer is released, cancelled, or leaves `el`. A second pointer
 *  landing mid-press neither restarts nor steals the sequence. Window listeners exist only during
 *  a press. `when` is read untracked at contact; returning false ignores the press. The returned
 *  stop removes every listener without reporting a final `false`. Shared by pressed() and
 *  pressClass(). */
export function trackPress(
  el: Element,
  onChange: (pressed: boolean) => void,
  when?: () => boolean,
): Stop {
  let active = -1;
  let view: (Window & typeof globalThis) | typeof globalThis | undefined;
  const release = (): void => {
    if (view) {
      view.removeEventListener("pointerup", end);
      view.removeEventListener("pointercancel", end);
      el.removeEventListener("pointerleave", end);
      view = undefined;
    }
    active = -1;
  };
  const end = (event: Event): void => {
    if ((event as PointerEvent).pointerId !== active) return;
    release();
    onChange(false);
  };
  const down = (event: Event): void => {
    const pointer = event as PointerEvent;
    if (pointer.button !== 0 || active !== -1) return;
    if (when && !untrack(when)) return;
    active = pointer.pointerId;
    view = el.ownerDocument.defaultView ?? globalThis;
    view.addEventListener("pointerup", end);
    view.addEventListener("pointercancel", end);
    el.addEventListener("pointerleave", end);
    onChange(true);
  };
  el.addEventListener("pointerdown", down);
  return () => {
    el.removeEventListener("pointerdown", down);
    release();
  };
}
