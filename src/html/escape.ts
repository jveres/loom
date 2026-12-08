// The two escapers behind every serialized string, and the reverse used to read attributes back.
const ENTITY_FAST = /[&<>"']/;

export function escapeText(value: string): string {
  if (!ENTITY_FAST.test(value)) return value;
  const len = value.length;
  let out = "";
  let last = 0;
  for (let i = 0; i < len; i++) {
    const code = value.charCodeAt(i);
    if (code > 62) continue;
    let esc: string;
    if (code === 38) esc = "&amp;";
    else if (code === 60) esc = "&lt;";
    else if (code === 62) esc = "&gt;";
    else if (code === 34) esc = "&quot;";
    else if (code === 39) esc = "&#39;";
    else continue;
    if (last !== i) out += value.slice(last, i);
    out += esc;
    last = i + 1;
  }
  return last === 0 ? value : last < len ? out + value.slice(last) : out;
}

export function escapeAttribute(value: string): string {
  return escapeText(value);
}

const DECODE: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};
const ENTITY_PATTERN = /&(?:amp|lt|gt|quot|#39);/g;

/** @internal Reverse escapeText's entities in one pass (so `&amp;lt;` reads back as `&lt;`). */
export function unescapeAttribute(value: string): string {
  return value.includes("&")
    ? value.replace(ENTITY_PATTERN, (e) => DECODE[e] ?? e)
    : value;
}
