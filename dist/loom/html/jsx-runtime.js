import { r as e } from "../jsx-props-Dxnx_0EG.js";
import { a as t, i as n, s as r } from "../html-ovwEQpsy.js";
// src/html/jsx-runtime.ts
var i = /^[A-Za-z][A-Za-z0-9:._-]*$/, a = /* @__PURE__ */ new Set("area base br col embed hr img input link meta param source track wbr".split(" ")), o = /* @__PURE__ */ new Map();
function s(e) {
	let t = o.get(e);
	if (t === void 0 && (t = i.test(e) ? {
		open: `<${e}`,
		close: a.has(e) ? null : `</${e}>`
	} : null, o.size < 512 && o.set(e, t)), t === null) throw Error(`Invalid HTML tag name "${e}".`);
	return t;
}
function c(e, t, n) {
	return f(e, t, !1);
}
var l = c;
function u(e) {
	return e?.children ?? [];
}
function d(e, t, n, r, i, a) {
	return f(e, t, !0);
}
function f(r, i, a) {
	return typeof r == "function" ? t(n(r(e(i)))) : p(r, i, a);
}
function p(e, i, a) {
	let o = s(e), c = o.open, l;
	if (i) for (let t in i) {
		if (!Object.hasOwn(i, t)) continue;
		if (t === "children") {
			l = i[t];
			continue;
		}
		let n = r(e, t, i[t], a);
		n && (c += n);
	}
	c += ">";
	let u = o.close;
	return u !== null && (l !== void 0 && (c += n(l)), c += u), t(c);
}
export { u as Fragment, c as jsx, d as jsxDEV, l as jsxs };
