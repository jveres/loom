import { n as e, t } from "./jsx-props-Dxnx_0EG.js";
// src/html/escape.ts
var n = /[&<>"']/;
function r(e) {
	if (!n.test(e)) return e;
	let t = e.length, r = "", i = 0;
	for (let n = 0; n < t; n++) {
		let t = e.charCodeAt(n);
		if (t > 62) continue;
		let a;
		if (t === 38) a = "&amp;";
		else if (t === 60) a = "&lt;";
		else if (t === 62) a = "&gt;";
		else if (t === 34) a = "&quot;";
		else if (t === 39) a = "&#39;";
		else continue;
		i !== n && (r += e.slice(i, n)), r += a, i = n + 1;
	}
	return i === 0 ? e : i < t ? r + e.slice(i) : r;
}
function i(e) {
	return r(e);
}
var a = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": "\"",
	"&#39;": "'"
}, o = /&(?:amp|lt|gt|quot|#39);/g;
function s(e) {
	return e.includes("&") ? e.replace(o, (e) => a[e] ?? e) : e;
}
// src/html/attributes.ts
var c = /^[A-Za-z_:][A-Za-z0-9:._-]*$/, l = /^(?:--|-?)[A-Za-z][A-Za-z0-9-]*$/, u = /["<>{};]/, d = /["<>{};]/g, f = /^(?:(?:java|vb)script:|data:(?:text\/(?:html|xml)|application\/xhtml\+xml|image\/svg))/i, p = /[\u0000-\u0020]/, m = /[\u0000-\u0020]/g, h = /^(?:[^:]+:)?(?:href|src|action|formaction|cite|data|poster)$/, g = 0, _ = 1, v = 2, y = 4, b = 8, x = 16, S = 32, C = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map();
function T(t) {
	let n = C.get(t);
	if (n !== void 0) return n;
	let r, i = t;
	return t === "key" || t === "__proto__" || t === "constructor" || t === "prototype" || t.startsWith("on") ? r = _ : (t === "className" ? i = "class" : t === "htmlFor" && (i = "for"), c.test(i) ? (r = v, e(i) && (r |= y), i === "class" ? r |= b : i === "style" ? r |= x : h.test(i) && (r |= S)) : r = g), n = {
		flags: r,
		bare: ` ${i}`,
		open: ` ${i}="`
	}, C.size < 2048 && C.set(t, n), n;
}
function E(e) {
	let n = w.get(e);
	return n === void 0 && (n = l.test(e) ? t(e) : null, w.size < 2048 && w.set(e, n)), n;
}
function D(e, t, n) {
	console.warn(`[loom/html] dropped <${e}> attribute "${t}": ${n}`);
}
function O(e, t, n, i) {
	if (n == null) return "";
	let a = T(t), o = a.flags;
	if (o === _) return "";
	let s = typeof n == "function" ? n() : n;
	if (s == null || s === !1 && !(o & y)) return "";
	if (o === g) return i && D(e, t, "not a valid HTML attribute name"), "";
	if (o & b ? typeof s != "string" && (s = k(s)) : o & x && s && typeof s == "object" && (s = A(s)), s === !0) return a.bare;
	let c = typeof s == "string" ? s : `${s}`;
	if (o & S && c.includes(":")) {
		let n = p.test(c) ? c.replace(m, "") : c;
		if (f.test(n)) return i && D(e, t, "unsafe URL scheme"), "";
	}
	return `${a.open}${r(c)}"`;
}
function k(e) {
	if (typeof e == "string") return e;
	if (typeof e == "function") return k(e());
	let t = "";
	if (Array.isArray(e)) {
		for (let n = 0; n < e.length; n++) {
			let r = e[n], i = r && k(r);
			i && (t = t ? `${t} ${i}` : i);
		}
		return t;
	}
	if (e && typeof e == "object") {
		for (let n in e) {
			let r = Object.hasOwn(e, n) && e[n];
			(typeof r == "function" ? r() : r) && (t = t ? `${t} ${n}` : n);
		}
		return t;
	}
	return `${e}`;
}
function A(e, t = "") {
	if (Array.isArray(e)) {
		for (let n = 0; n < e.length; n++) t = A(e[n], t);
		return t;
	}
	if (!e) return t;
	if (typeof e == "string") return e;
	if (typeof e == "object") for (let n in e) {
		if (!Object.hasOwn(e, n)) continue;
		let r = e[n];
		if (typeof r == "function" && (r = r()), r == null) continue;
		let i = E(n);
		if (i === null) continue;
		let a;
		if (typeof r == "number") a = `${r}`;
		else {
			let e = typeof r == "string" ? r : `${r}`;
			if (a = u.test(e) ? e.replace(d, "") : e, /[xj]/i.test(a) && (a.includes("(") || a.includes(":"))) {
				let e = p.test(a) ? a.replace(m, "") : a;
				if (/expression\(|^\s*javascript:/i.test(e)) continue;
			}
		}
		t = t ? `${t};${i}:${a}` : `${i}:${a}`;
	}
	return t;
}
function j(e, t) {
	let n = "", r = t?.tag ?? "element", i = t?.dev === !0;
	for (let t in e) {
		if (!Object.hasOwn(e, t)) continue;
		let a = O(r, t, e[t], i);
		a && (n += a);
	}
	return n;
}
// src/html/index.ts
var M = Symbol.for("loom.html");
function N(e) {
	this.value = e;
}
var P = {
	[M]: !0,
	toString() {
		return this.value;
	}
};
N.prototype = P;
function F(e) {
	return new N(e);
}
function I(e, ...t) {
	let n = e[0] ?? "";
	for (let r = 0; r < t.length; r++) n += L(t[r]) + (e[r + 1] ?? "");
	return F(n);
}
function L(e) {
	if (typeof e == "string") return r(e);
	if (typeof e == "number") return `${e}`;
	if (e == null || typeof e == "boolean") return "";
	if (typeof e == "object") {
		if (Object.getPrototypeOf(e) === P && typeof e.value == "string") return e.value;
		if (Array.isArray(e)) {
			let t = "";
			for (let n = 0; n < e.length; n++) t += L(e[n]);
			return t;
		}
	}
	return r(`${e}`);
}
function R(e) {
	return typeof e == "object" && !!e && Object.getPrototypeOf(e) === P && typeof e.value == "string";
}
var z = (e, t) => RegExp(`\\s${e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${t}`, "i");
function B(e, t) {
	let n = V(typeof e == "string" ? e : e.value);
	if (!n) return;
	let r = z(t, "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))").exec(n);
	return r ? s(r[1] ?? r[2] ?? r[3] ?? "") : z(t, "(?=\\s|$)").test(n) ? "" : void 0;
}
function V(e) {
	let t = /^\s*<[a-zA-Z]/.test(e) ? e.indexOf(">") : -1;
	return t < 0 ? void 0 : e.slice(0, t);
}
function H(e, t, n = {}) {
	let r = V(e.value);
	if (!r) throw Error("withRootAttributes: the value has no root element tag.");
	let i = e.value.slice(r.length), a = {};
	for (let [e, i] of Object.entries(t)) {
		let t = n.merge?.[e];
		if (t != null && i != null && i !== !1) {
			let n = z(e, "=\"([^\"]*)\"").exec(r);
			if (n) {
				let a = `${s(n[1] ?? "")}${t}${i === !0 ? "" : i}`;
				r = r.replace(n[0], () => j({ [e]: a }));
				continue;
			}
		}
		a[e] = i;
	}
	return F(`${r}${j(a, n)}${i}`);
}
export { F as a, j as c, L as i, i as l, I as n, H as o, R as r, O as s, B as t, r as u };
