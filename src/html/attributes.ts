// The attribute serializer — one rule for what an attribute NAME may be,
// which VALUES render (nullish and false drop, `true` is bare, aria-*
// keeps "false"), which drop by design (`key`, `on*` handlers SSR cannot
// attach, prototype keys), and which URL schemes are refused. The JSX
// runtime renders through it; `serializeAttributes` is the same rule for
// hand-built markup (a highlighter's token spans, a static tag builder),
// so a second copy of the name pattern never drifts.
import { cssPropName, isAriaAttr } from "../jsx-props.js";
import { escapeText } from "./escape.js";

const safeAttrNamePattern = /^[A-Za-z_:][A-Za-z0-9:._-]*$/;
const safeCssPropPattern = /^(?:--|-?)[A-Za-z][A-Za-z0-9-]*$/;
const styleStripFast = /["<>{};]/;
const styleStripAll = /["<>{};]/g;

const unsafeUrlPattern =
  /^(?:(?:java|vb)script:|data:(?:text\/(?:html|xml)|application\/xhtml\+xml|image\/svg))/i;

// Browsers strip ASCII tab/newline/CR from anywhere in a URL and trim leading C0 controls/spaces
// before resolving the scheme, so `jav\tascript:` or `\x01javascript:` parse as `javascript:`.
// biome-ignore lint/suspicious/noControlCharactersInRegex: intentional C0/space strip for URL scheme check.
const urlControlFast = /[\u0000-\u0020]/;
// biome-ignore lint/suspicious/noControlCharactersInRegex: intentional C0/space strip for URL scheme check.
const urlControlChars = /[\u0000-\u0020]/g;

const urlAttrPattern =
  /^(?:[^:]+:)?(?:href|src|action|formaction|cite|data|poster)$/;

const ATTR_INVALID = 0;
const ATTR_DROP = 1;
const ATTR_VALID = 2;
const ATTR_ARIA = 4;
const ATTR_CLASS = 8;
const ATTR_STYLE = 16;
const ATTR_URL = 32;

interface AttrMeta {
  readonly flags: number;
  readonly bare: string;
  readonly open: string;
}

const attrMetaCache = /* @__PURE__ */ new Map<string, AttrMeta>();
const cssPropCache = /* @__PURE__ */ new Map<string, string | null>();

function resolveAttrMeta(name: string): AttrMeta {
  let meta = attrMetaCache.get(name);
  if (meta !== undefined) return meta;
  let flags: number;
  let attrName = name;
  if (
    name === "key" ||
    name === "__proto__" ||
    name === "constructor" ||
    name === "prototype" ||
    name.startsWith("on")
  ) {
    flags = ATTR_DROP;
  } else {
    if (name === "className") attrName = "class";
    else if (name === "htmlFor") attrName = "for";
    if (!safeAttrNamePattern.test(attrName)) {
      flags = ATTR_INVALID;
    } else {
      flags = ATTR_VALID;
      if (isAriaAttr(attrName)) flags |= ATTR_ARIA;
      if (attrName === "class") flags |= ATTR_CLASS;
      else if (attrName === "style") flags |= ATTR_STYLE;
      else if (urlAttrPattern.test(attrName)) flags |= ATTR_URL;
    }
  }
  meta = {
    flags,
    bare: ` ${attrName}`,
    open: ` ${attrName}="`,
  };
  if (attrMetaCache.size < 2048) attrMetaCache.set(name, meta);
  return meta;
}

function resolveCssProp(name: string): string | null {
  let prop = cssPropCache.get(name);
  if (prop !== undefined) return prop;
  prop = safeCssPropPattern.test(name) ? cssPropName(name) : null;
  if (cssPropCache.size < 2048) cssPropCache.set(name, prop);
  return prop;
}

function warnDropped(tag: string, name: string, reason: string): void {
  console.warn(`[loom/html] dropped <${tag}> attribute "${name}": ${reason}`);
}

export function renderAttribute(
  tag: string,
  name: string,
  value: unknown,
  dev: boolean,
): string {
  if (value == null) return "";
  const meta = resolveAttrMeta(name);
  const flags = meta.flags;
  if (flags === ATTR_DROP) return "";

  let attrValue = typeof value === "function" ? value() : value;
  if (attrValue == null || (attrValue === false && !(flags & ATTR_ARIA))) {
    return "";
  }
  if (flags === ATTR_INVALID) {
    if (dev) warnDropped(tag, name, "not a valid HTML attribute name");
    return "";
  }

  if (flags & ATTR_CLASS) {
    if (typeof attrValue !== "string") attrValue = normalizeClass(attrValue);
  } else if (flags & ATTR_STYLE && attrValue && typeof attrValue === "object") {
    attrValue = serializeStyle(attrValue);
  }

  if (attrValue === true) return meta.bare;

  const stringValue =
    typeof attrValue === "string" ? attrValue : `${attrValue}`;
  if (flags & ATTR_URL && stringValue.includes(":")) {
    const cleaned = urlControlFast.test(stringValue)
      ? stringValue.replace(urlControlChars, "")
      : stringValue;
    if (unsafeUrlPattern.test(cleaned)) {
      if (dev) warnDropped(tag, name, "unsafe URL scheme");
      return "";
    }
  }

  return `${meta.open}${escapeText(stringValue)}"`;
}

function normalizeClass(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "function") return normalizeClass(value());
  let out = "";
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      const normalized = item && normalizeClass(item);
      if (normalized) out = out ? `${out} ${normalized}` : normalized;
    }
    return out;
  }
  if (value && typeof value === "object") {
    for (const key in value) {
      const raw =
        Object.hasOwn(value, key) && (value as Record<string, unknown>)[key];
      if (typeof raw === "function" ? raw() : raw) {
        out = out ? `${out} ${key}` : key;
      }
    }
    return out;
  }
  return `${value}`;
}

// Mirrors the DOM runtime's style prop: arrays apply in order, a string replaces the whole inline
// style so far, and a map adds declarations.
function serializeStyle(value: unknown, out = ""): string {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) out = serializeStyle(value[i], out);
    return out;
  }
  if (!value) return out;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    for (const name in value) {
      if (!Object.hasOwn(value, name)) continue;
      let resolved = (value as Record<string, unknown>)[name];
      if (typeof resolved === "function") resolved = resolved();
      if (resolved == null) continue;
      const prop = resolveCssProp(name);
      if (prop === null) continue;
      let cssValue: string;
      if (typeof resolved === "number") {
        cssValue = `${resolved}`;
      } else {
        const raw = typeof resolved === "string" ? resolved : `${resolved}`;
        cssValue = styleStripFast.test(raw)
          ? raw.replace(styleStripAll, "")
          : raw;
        if (
          /[xj]/i.test(cssValue) &&
          (cssValue.includes("(") || cssValue.includes(":"))
        ) {
          const cleaned = urlControlFast.test(cssValue)
            ? cssValue.replace(urlControlChars, "")
            : cssValue;
          if (/expression\(|^\s*javascript:/i.test(cleaned)) continue;
        }
      }
      out = out ? `${out};${prop}:${cssValue}` : `${prop}:${cssValue}`;
    }
  }
  return out;
}

export interface SerializeAttributesOptions {
  /** Warn (console) for the two drops that almost always mean a bug —
   *  a malformed name, an unsafe URL scheme. */
  readonly dev?: boolean;
  /** The tag named in those warnings. */
  readonly tag?: string;
}

/** Serialize an attribute bag with the JSX runtime's rule: each rendered
 *  attribute joins with a LEADING space (` a="1" b`) so the result drops
 *  straight after a tag name; an all-dropped bag is "". */
export function serializeAttributes(
  attrs: Record<string, unknown>,
  options?: SerializeAttributesOptions,
): string {
  let out = "";
  const tag = options?.tag ?? "element";
  const dev = options?.dev === true;
  for (const name in attrs) {
    if (!Object.hasOwn(attrs, name)) continue;
    const rendered = renderAttribute(tag, name, attrs[name], dev);
    if (rendered) out += rendered;
  }
  return out;
}
