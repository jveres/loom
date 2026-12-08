// Own enumerable props without the `key` the JSX transform passes separately. Keyless props (the
// common case) pass through as-is — components treat props as read-only, so no defensive copy.
export function propsWithoutKey(
  props: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!props) return {};
  if (!Object.hasOwn(props, "key")) return props;
  const { key: _, ...next } = props;
  return next;
}

const cssNameCache = /* @__PURE__ */ new Map<string, string>();
const upperPattern = /[A-Z]/;
const upperReplacePattern = /[A-Z]/g;

// camelCase → kebab-case CSS property name; custom properties (`--x`) pass through untouched.
// Shared by both surfaces (loom/dom style bindings, loom/html style serialization) so the JSX
// style-prop naming convention can't drift between them.
export function cssPropName(name: string): string {
  let cached = cssNameCache.get(name);
  if (cached !== undefined) return cached;
  cached =
    name.startsWith("--") || !upperPattern.test(name)
      ? name
      : name.replace(upperReplacePattern, (char) => `-${char.toLowerCase()}`);
  if (cssNameCache.size < 2048) cssNameCache.set(name, cached);
  return cached;
}

export function isAriaAttr(name: string): boolean {
  return name.startsWith("aria-");
}
