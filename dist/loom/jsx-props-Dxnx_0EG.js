// src/jsx-props.ts
function e(e) {
	if (!e) return {};
	if (!Object.hasOwn(e, "key")) return e;
	let { key: t, ...n } = e;
	return n;
}
var t = /* @__PURE__ */ new Map(), n = /[A-Z]/, r = /[A-Z]/g;
function i(e) {
	let i = t.get(e);
	return i === void 0 && (i = e.startsWith("--") || !n.test(e) ? e : e.replace(r, (e) => `-${e.toLowerCase()}`), t.size < 2048 && t.set(e, i)), i;
}
function a(e) {
	return e.startsWith("aria-");
}
export { a as n, e as r, i as t };
