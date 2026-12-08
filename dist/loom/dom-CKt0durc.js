import { r as e, s as t } from "./tracking-DkSte5dL.js";
import { n, t as r } from "./jsx-props-Dxnx_0EG.js";
import { D as i, T as a, b as o, g as s, s as c } from "./loom-CauqBT8k.js";
import { n as l, t as u } from "./document-observer-YrBN2ty2.js";
import { a as d, d as f, f as p, i as m, l as h, n as g, o as _, r as v, s as y, t as b } from "./ownership-base-BWe2lfB1.js";
import { n as ee } from "./place-CYXSZVQQ.js";
import { t as x } from "./lifetime-CTV4yCYR.js";
import { t as S } from "./lifetime-LiL4J6ZT.js";
// src/dom/keyed-reconcile.ts
var te = /* @__PURE__ */ Symbol(), ne = 0;
function C(e) {
	throw Error(`Duplicate Loom key "${e}".`);
}
function w(e, t) {
	return e === t || Number.isNaN(e) && Number.isNaN(t);
}
function T(t, n, r, i, a, o, s = !0, c) {
	let l = i[te];
	if (!l || i.size === 0 && l.list.length !== 0) {
		let e = /* @__PURE__ */ new Map(), t = [], n = [];
		if (i.size > 0) for (let [r, a] of i) {
			let i = {
				key: r,
				node: a,
				pass: 0,
				item: void 0
			};
			e.set(r, i), t.push(i), n.push(a);
		}
		l = {
			entries: e,
			list: t,
			ordered: n
		}, i[te] = l;
	}
	let u = l.entries, d = l.list, f = l.ordered, m = d.length, g = r.length, _ = ++ne, v = m - g, y = g === m, b, x, S, T = 0, E, D = !1, O;
	for (let e = 0; e < g; e++) {
		let t = a(r[e]);
		if (y) {
			if (w(t, d[e].key)) continue;
			y = !1;
		}
		if (!b) {
			b = Array(g), x = Array(g);
			for (let t = 0; t < e; t++) {
				let e = d[t];
				e.pass = _, b[t] = e, x[t] = e.node;
			}
			T = e;
		}
		let n;
		if (m > 0) {
			let r = e < m ? d[e] : void 0;
			if (r !== void 0 && w(r.key, t)) n = r;
			else {
				let r = e + v, i = r >= 0 && r < m ? d[r] : void 0;
				if (i !== void 0 && w(i.key, t)) n = i;
				else {
					let r = m - 1 - e, i = r >= 0 && r < m ? d[r] : void 0;
					n = i !== void 0 && w(i.key, t) ? i : u.get(t);
				}
			}
		}
		n === void 0 ? (S ??= Array(g), S[e] = t, D ? O === void 0 ? (w(t, E) && C(t), O = /* @__PURE__ */ new Set([E, t])) : (O.has(t) && C(t), O.add(t)) : (E = t, D = !0)) : (n.pass === _ && C(t), n.pass = _, b[e] = n, x[e] = n.node, T++);
	}
	let k = (e) => {
		if (s) ee(t, e, n);
		else for (let n = 0; n < e.length; n++) {
			let r = e[n];
			r.parentNode || t.appendChild(r);
		}
	};
	if (y) {
		if (g !== 0) {
			if (c) {
				p(() => {
					e(() => {
						for (let e = 0; e < g; e++) {
							let t = d[e], n = r[e];
							n !== t.item && c(t.node, n, t.item);
						}
					}), k(f);
				});
				for (let e = 0; e < g; e++) d[e].item = r[e];
			} else k(f);
		}
		return;
	}
	let A = b ?? [], j = x ?? [];
	if (T === g && c === void 0) g !== 0 && k(j);
	else {
		let a;
		if (p(() => {
			try {
				if (e(() => {
					for (let e = 0; e < g; e++) {
						let t = A[e], n = r[e];
						if (t === void 0) {
							let t = S[e], r = typeof t == "string" ? t : `${t}`, i = o(n, r), s = {
								key: t,
								node: i,
								pass: _,
								item: n
							};
							a ??= [], a.push(s), i.setAttribute("data-loom-key", r), A[e] = s, j[e] = i;
						} else c && n !== t.item && c(t.node, n, t.item);
					}
				}), m === 0 && g !== 0) {
					let e = (t.ownerDocument ?? document).createDocumentFragment();
					for (let t = 0; t < g; t++) e.appendChild(j[t]);
					t.insertBefore(e, n);
				} else k(j);
			} catch (e) {
				h(a ? a.map((e) => e.node) : [], [e]);
			}
		}), a) for (let e = 0; e < a.length; e++) {
			let t = a[e];
			u.set(t.key, t), i.set(t.key, t.node);
		}
		if (c) for (let e = 0; e < g; e++) A[e].item = r[e];
	}
	if (l.list = A, l.ordered = j, T !== m) {
		let e = [];
		for (let t = 0; t < m; t++) {
			let n = d[t];
			n.pass !== _ && (u.delete(n.key), i.delete(n.key), e.push(n.node));
		}
		h(e);
	}
}
// src/dom/on-mount.ts
var E = /* @__PURE__ */ new WeakMap();
function D(e) {
	e.pending.size === 0 && (e.observer?.disconnect(), e.observer = null);
}
function O(e) {
	for (let [t, n] of e.pending) if (t.isConnected) {
		e.pending.delete(t);
		for (let e of n) e(t);
	}
	D(e);
}
function k(e, t) {
	let n = u(e);
	if (!n) return;
	let r = E.get(n);
	r || (r = {
		pending: /* @__PURE__ */ new Map(),
		observer: null
	}, E.set(n, r));
	let i = r.pending.get(e);
	i || (i = /* @__PURE__ */ new Set(), r.pending.set(e, i)), i.add(t);
	let a = r;
	return r.observer ??= l(n, () => O(a)), r;
}
function A(t, n, r) {
	if (r?.signal?.aborted) return () => {};
	let i = !1, a, o = () => {}, s = (t) => {
		if (!i) {
			i = !0;
			try {
				e(() => n(t));
			} finally {
				o();
			}
		}
	};
	return queueMicrotask(() => {
		i || (t.isConnected ? s(t) : a = k(t, s));
	}), o = v(t, () => {
		i = !0, r?.signal?.removeEventListener("abort", o);
		let e = a?.pending.get(t);
		e && a && (e.delete(s), e.size === 0 && (a.pending.delete(t), D(a)));
	}), r?.signal?.addEventListener("abort", o, { once: !0 }), o;
}
// src/dom/ownership.ts
var j = 4096;
g({
	onStop: (e, t) => {
		let n = e;
		if (!n.flags) t();
		else {
			n.flags |= j;
			let e = n.releaseOwnership;
			n.releaseOwnership = e ? () => {
				e(), t();
			} : t;
		}
	},
	stop: a,
	pause: s,
	resume: o,
	requiresOrderedStop: (e) => !!e.cleanup
});
function re(e) {
	y(e);
}
function ie(e) {
	f(e);
}
// src/dom/bind-value.ts
var M = /* @__PURE__ */ Symbol();
function ae(t, n, r = {}) {
	let i = x(t, r.signal);
	if (!i.active) return i.stop;
	let a = r.property ?? "value", o = t, s = o[a], l = M, u = !1, d = !1, f = !1, p = () => {
		i.active && o[a] !== s && (o[a] = s);
	}, m = [
		["blur", p],
		[a === "checked" ? "change" : "input", (t) => {
			if (i.active) {
				t.isComposing && (d = !0), f = !1, s = o[a], u = !0;
				try {
					e(() => {
						n(s), l = n();
					});
				} finally {
					u = !1;
				}
			}
		}],
		["compositionstart", () => {
			d = !0;
		}],
		["compositionend", () => {
			d = !1, f && (f = !1, p());
		}]
	];
	for (let [e, n] of m) t.addEventListener(e, n);
	i.add(() => {
		for (let [e, n] of m) t.removeEventListener(e, n);
	});
	try {
		i.add(_(t, c(() => {
			s = n(), u || s === l || (l = M, d ? f = !0 : p());
		}, "dom.bindValue", t)));
	} catch (e) {
		S(i, e);
	}
	return i.stop;
}
// src/dom/keyed-child.ts
function oe(t) {
	let n, r = !0;
	return v(t, () => {
		r = !1;
	}), (i, a) => {
		if (!r || n === i) return;
		let o = [...t.childNodes];
		p(() => t.replaceChildren(e(a))), n = i, h(o.filter((e) => e.parentNode !== t));
	};
}
// src/dom/morph.ts
var N = {};
function P(e, t) {
	return t === void 0 ? !1 : typeof t == "string" ? e.matches(t) : t(e);
}
function se(e, t) {
	for (let n = e.firstElementChild; n; n = n.nextElementSibling) if (P(n, t)) return !0;
	return !1;
}
function F(e, t, n = N) {
	if (e === t || P(e, n.skip)) return e;
	let r = e.tagName;
	return r === t.tagName ? (I(e, t, r, n), e) : (e.replaceWith(t), t);
}
function I(e, t, n, r) {
	ue(e, t), de(e, t, n);
	let i = r.skip;
	r.key === void 0 && (i === void 0 || !se(e, i) && !se(t, i)) ? le(e, t, r) : B(e, t.childNodes, r);
}
function L(e, t, n = N) {
	if (e.nodeType === 1) F(e, t, n);
	else {
		let n = t.nodeValue;
		e.nodeValue !== n && (e.nodeValue = n);
	}
}
function ce(e, t) {
	return e.nodeType === t.nodeType && (e.nodeType !== 1 || e.tagName === t.tagName);
}
function le(e, t, n) {
	let r = e.firstChild;
	for (let i = t.firstChild, a; i; i = a) {
		if (a = i.nextSibling, r) {
			let e = r.nodeType;
			if (e === i.nodeType) {
				if (e === 1) {
					let e = r.tagName;
					if (e === i.tagName) {
						I(r, i, e, n), r = r.nextSibling;
						continue;
					}
				} else {
					let e = i.nodeValue;
					r.nodeValue !== e && (r.nodeValue = e), r = r.nextSibling;
					continue;
				}
			}
		}
		e.insertBefore(i, r);
	}
	for (; r;) {
		let t = r.nextSibling;
		e.removeChild(r), r = t;
	}
}
function ue(e, t) {
	let n = e.hasAttributes(), r = t.hasAttributes();
	if (!n && !r) return;
	if (!r) {
		let t = e.attributes;
		for (let n = t.length - 1; n >= 0; n--) e.removeAttribute(t[n].name);
		return;
	}
	let i = t.attributes;
	if (!n) {
		for (let t = 0; t < i.length; t++) {
			let n = i[t];
			e.setAttribute(n.name, n.value);
		}
		return;
	}
	let a = 0;
	for (let t = 0; t < i.length; t++) {
		let { name: n, value: r } = i[t], o = e.getAttribute(n);
		o !== null && a++, o !== r && e.setAttribute(n, r);
	}
	let o = e.attributes;
	if (a !== o.length) for (let n = o.length - 1; n >= 0; n--) {
		let { name: r } = o[n];
		t.hasAttribute(r) || e.removeAttribute(r);
	}
}
function de(e, t, n) {
	if (n !== "INPUT" && n !== "TEXTAREA" && n !== "OPTION" || e.ownerDocument.activeElement === e) return;
	if (n === "OPTION") {
		let n = e, r = t, i = n.closest("select");
		(i === null || i.ownerDocument.activeElement !== i) && n.selected !== r.selected && (n.selected = r.selected);
		return;
	}
	let r = e, i = t;
	r.value !== i.value && (r.value = i.value), n === "INPUT" && r.checked !== i.checked && !fe(r) && (r.checked = i.checked);
}
function fe(e) {
	if (e.type !== "radio" || e.name === "") return !1;
	let t = e.ownerDocument.activeElement;
	if (t === null || t === e || t.nodeName !== "INPUT") return !1;
	let n = t;
	return n.type === "radio" && n.name === e.name && n.form === e.form;
}
var R = (e, t) => t.key && e.nodeType === 1 ? t.key(e) : null;
function pe(e, t, n = N) {
	let r;
	for (let n = 0; n < t.length; n++) {
		let i = t[n];
		if (i.parentNode === e) {
			if (r ??= /* @__PURE__ */ new Set(), r.has(i)) throw Error("Duplicate retained morph child.");
			r.add(i);
		}
	}
	return B(e, t, n, r);
}
function z(e) {
	throw Error(`Duplicate morph key "${e}".`);
}
function B(e, t, n, r) {
	let i = e.firstChild;
	if (!i && !t.length) return [];
	if (i && !i.nextSibling && t.length === 1 && i.nodeType !== 1 && i.nodeType === t[0].nodeType) return L(i, t[0]), [i];
	let a = Array.from(e.childNodes), o = n.key && /* @__PURE__ */ new Map(), s = new Set(r), c = null, l = [], u = n.skip;
	if (o || u !== void 0) for (let e of a) {
		if (o) {
			let t = R(e, n);
			t !== null && (o.has(t) && z(t), o.set(t, e), s.add(e));
		}
		u !== void 0 && e.nodeType === 1 && P(e, u) && (c ??= /* @__PURE__ */ new Set(), c.add(e), s.has(e) || l.push(e), s.add(e));
	}
	let d = /* @__PURE__ */ new Set(), f = o && /* @__PURE__ */ new Set(), p = [], m = 0, h = 0;
	for (let r = 0; r < t.length; r++) {
		let i = t[r], c, g = R(i, n), _ = g === null && u !== void 0 && i.nodeType === 1 && P(i, u), v = _ ? l[h++] : void 0;
		if (g !== null && o && f) {
			f.has(g) && z(g), f.add(g);
			let e = o.get(g);
			e && !d.has(e) && e.tagName === i.tagName && (c = e);
		} else if (i.parentNode === e && !d.has(i)) c = i;
		else if (_) v?.tagName === i.tagName && !d.has(v) && (c = v);
		else {
			for (; m < a.length;) {
				let e = a[m];
				if (!d.has(e) && !s.has(e)) break;
				m++;
			}
			let e = a[m];
			e && ce(e, i) && (c = e, m++);
		}
		c && (d.add(c), c !== i && L(c, i, n)), p.push(c ?? i);
	}
	for (let t of a) !d.has(t) && !c?.has(t) && t.parentNode === e && e.removeChild(t);
	let g = p;
	if (c !== null) {
		let e = /* @__PURE__ */ new Map(), t = null;
		for (let n = a.length - 1; n >= 0; n--) {
			let r = a[n];
			if (d.has(r)) t = r;
			else if (c.has(r)) {
				let n = e.get(t);
				n ? n.push(r) : e.set(t, [r]);
			}
		}
		if (e.size > 0) {
			g = [];
			for (let t of p) {
				let n = e.get(t);
				n && g.push(...n.reverse()), g.push(t);
			}
			let t = e.get(null);
			t && g.push(...t.reverse());
		}
	}
	return ee(e, g, null), p;
}
// src/dom/index.ts
var V = (e) => e, me = "http://www.w3.org/2000/svg", H, he = (e) => {
	let t = e.length;
	return t <= 3 ? t === 1 ? e === "g" : t === 3 && (e === "svg" || e === "use") : e === "span" || e === "button" ? !1 : (H ??= new Set("defs symbol switch foreignObject image path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern marker filter feGaussianBlur feOffset feBlend feColorMatrix feComposite feFlood feMerge feMergeNode feMorphology feDropShadow feImage feTile feTurbulence feDisplacementMap".split(" ")), H.has(e));
};
function ge(e) {
	return (t, ...n) => {
		if (n.length !== 0 || t.length !== 1) throw TypeError("template() accepts static markup only; bind dynamic values after cloning.");
		let r = document.createElement("template");
		r.innerHTML = t[0] ?? "";
		let i = r.content.firstElementChild, a = !i;
		for (let e = r.content.firstChild; e && !a; e = e.nextSibling) a = e !== i && (e.nodeType === 1 || e.nodeType === 3 && !!e.nodeValue?.trim());
		if (a || !i) throw TypeError("template() requires exactly one root element.");
		if (i.localName !== e) throw TypeError(`template(${JSON.stringify(e)}) requires a <${e}> root.`);
		return () => i.cloneNode(!0);
	};
}
function _e(e, t = null, n) {
	return he(e) ? W(e, t, n) : U(document.createElement(e), t, n, !0);
}
function U(e, t, n, r) {
	return n !== void 0 && (typeof n == "string" ? e.textContent = n : Y(e, n)), t && De(e, t, r), e;
}
function ve(e, ...n) {
	let r = (u(e) ?? document).createDocumentFragment(), i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Map(), o = (e) => {
		if (Array.isArray(e)) {
			for (let t of e) o(t);
			return;
		}
		if (typeof e != "object" || !e || !Oe(e) || i.has(e)) return;
		i.add(e);
		let t = e.parentNode;
		if (t && !a.has(t) && a.set(t, [...t.childNodes]), e.nodeType === 11) for (let t = e.firstChild; t; t = t.nextSibling) o(t);
	};
	o(n);
	let s = [];
	try {
		Y(r, n), s = [...e.childNodes], e.replaceChildren(r);
	} catch (e) {
		let n = [e];
		for (let [e, t] of a) {
			let r = null;
			for (let a = t.length - 1; a >= 0; a--) {
				let o = t[a];
				if (i.has(o)) try {
					e.insertBefore(o, r), r = o;
				} catch (e) {
					n.push(e);
				}
				else o.parentNode === e && (r = o);
			}
		}
		for (let e of i) {
			let t = e.parentNode;
			for (; t && t !== r && !i.has(t);) t = t.parentNode;
			t === r && r.removeChild(e);
		}
		try {
			b(r);
		} catch (e) {
			n.push(e);
		}
		t(n, "Loom DOM child replacement and staging cleanup failed.");
	}
	h(s);
}
function W(e, t = null, n) {
	return U(document.createElementNS(me, e), t, n, !1);
}
function G(e, t) {
	let n = document.createTextNode(""), r = "";
	return d(n, c(() => {
		let t = e(), i = t == null || t === !1 ? "" : String(t);
		i !== r && (r = i, n.data = i);
	}, "dom.text", n, t)), n;
}
function K(e, t, n, r) {
	return r?.signal?.aborted ? () => {} : _(e, c(t, n, e, r), r?.signal);
}
function ye(e, t, n, r) {
	return K(e, Pe(e, t, n), `dom.attr.${t}`, r);
}
function be(e, t, n, r) {
	return K(e, X(e, t, n), `dom.class.${t}`, r);
}
function xe(e, t, n, i) {
	let a = r(t);
	return K(e, Re(e, a, n), `dom.style.${a}`, i);
}
function Se(e, t, n) {
	let r = x(e, n.signal);
	if (!r.active) return r.stop;
	let i = /* @__PURE__ */ new Map(), a = _(e, c(() => T(e, null, t(), i, n.key, n.render, n.reorder?.() !== !1, n.update), "dom.list", e));
	return r.add(() => {
		let e = [...i.values()];
		i.clear();
		let t = [];
		try {
			a();
		} catch (e) {
			t.push(e);
		}
		h(e, t);
	}), r.stop;
}
function q(e, t) {
	return V({
		__loomDynamic: !0,
		mount(n) {
			let r = document.createComment("");
			n.parentNode?.insertBefore(r, n);
			let a;
			return c(() => {
				let o = e(), s = n.parentNode;
				if (o === a || !s) return;
				r.parentNode !== s && s.insertBefore(r, n);
				let c = [];
				for (let e = r.nextSibling; e && e !== n; e = e.nextSibling) c.push(e);
				let l = p(() => {
					let e = (s.ownerDocument ?? document).createDocumentFragment();
					try {
						i(() => Y(e, t(o)));
						let r = new Set(e.childNodes);
						return s.insertBefore(e, n), r;
					} catch (t) {
						throw h([...e.childNodes], [t]), t;
					}
				});
				a = o, h(c.filter((e) => !l.has(e)));
			}, "dom.dynamic", je(n));
		}
	});
}
function Ce(e, t, n) {
	return q(() => e() ? "1" : "0", (e) => e === "1" ? t() : n?.());
}
function we(e, t, n) {
	return q(() => String(e()), (e) => ((Object.hasOwn(t, e) ? t[e] : void 0) ?? n)?.());
}
function Te(e, t, n, r = {}) {
	return V({
		__loomDynamic: !0,
		mount(i) {
			let a = /* @__PURE__ */ new Map();
			return c(() => {
				let o = e(), s = i.parentNode;
				s && T(s, i, o, a, n, t, !0, r.update);
			}, "dom.each", je(i));
		}
	});
}
function Ee(e, t, n) {
	return K(e, t, "dom.bind", n);
}
function J(e, t, n) {
	d(e, c(t, n, e));
}
function De(e, t, r) {
	let a = !1;
	for (let o in t) {
		if (!Object.hasOwn(t, o) || o === "children") continue;
		let s = t[o];
		if (o === "key") s != null && e.setAttribute("data-loom-key", String(s));
		else if (o === "class" || o === "className") {
			if (!a && typeof s == "string") {
				let t = s.trim();
				t && (r ? e.className = t : e.setAttribute("class", t));
			} else Me(e, s);
			a = !0;
		} else if (o === "style") Ne(e, s);
		else {
			if (o.length >= 2 && (o.charCodeAt(0) | 32) == 111 && (o.charCodeAt(1) | 32) == 110) {
				let t = o.toLowerCase();
				if (t === "ontap" || t === "ondoublepress") throw TypeError("Install tap behavior from loom/events.");
				if (o.charCodeAt(0) === 111 && o.charCodeAt(1) === 110 && typeof s == "function") {
					if (t === "onmount") A(e, s);
					else if (t === "onunmount") m(e, s);
					else {
						let n = t === "ondoubleclick" ? "dblclick" : t.slice(2), r = (e) => i(() => s(e));
						e.addEventListener(n, r), m(e, () => e.removeEventListener(n, r));
					}
					continue;
				}
			}
			(o === "value" || o === "checked" || o === "selected") && Ie(e, o) ? typeof s == "function" ? J(e, Z(s, (t) => Le(e, o, t), Fe), `dom.prop.${o}`) : Le(e, o, s) : s == null || s === !1 && !n(o) || (typeof s == "function" ? J(e, Pe(e, o, s), `dom.attr.${o}`) : Q(e, o, $(o, s)));
		}
	}
}
function Y(e, t) {
	if (Array.isArray(t)) for (let n of t) Y(e, n);
	else if (t != null && typeof t != "boolean") {
		if (typeof t == "function") e.appendChild(G(t));
		else {
			if (typeof t == "object") {
				if (ke(t)) {
					Ae(e, t);
					return;
				}
				if (Oe(t)) {
					e.appendChild(t);
					return;
				}
				if (Symbol.for("loom.html") in t) throw Error("loom/html Html value used as a loom/dom child — wrong jsxImportSource? Mount SSR strings via morph()/innerHTML.");
			}
			e.appendChild(document.createTextNode(String(t)));
		}
	}
}
function Oe(e) {
	let t = globalThis.Node;
	if (t && e instanceof t) return !0;
	let n = e, r = (n.ownerDocument?.defaultView ?? n.defaultView)?.Node;
	return !!(r && e instanceof r);
}
function ke(e) {
	return e.__loomDynamic === !0;
}
function Ae(e, t) {
	let n = document.createComment("");
	e.appendChild(n), d(n, V(t).mount(n));
}
function je(e) {
	let t = e.parentNode;
	return t instanceof Element ? t : e;
}
function Me(e, t) {
	if (Array.isArray(t)) for (let n of t) Me(e, n);
	else if (typeof t == "string") {
		let n = t.trim();
		if (n) {
			let t = e.getAttribute("class");
			e.setAttribute("class", t ? `${t} ${n}` : n);
		}
	} else if (t && typeof t == "object") for (let n in t) {
		if (!Object.hasOwn(t, n)) continue;
		let r = t[n];
		typeof r == "function" ? J(e, X(e, n, r), `dom.class.${n}`) : r && e.classList.add(n);
	}
}
function Ne(e, t) {
	if (Array.isArray(t)) for (let n of t) Ne(e, n);
	else if (typeof t == "string") t && e.setAttribute("style", t);
	else if (t && typeof t == "object") {
		let n = e.style;
		for (let i in t) {
			if (!Object.hasOwn(t, i)) continue;
			let a = t[i], o = r(i);
			typeof a == "function" ? J(e, Re(e, o, a), `dom.style.${o}`) : a != null && n.setProperty(o, String(a));
		}
	}
}
function X(e, t, n) {
	let r = e.classList.contains(t);
	return () => {
		let i = !!n();
		i !== r && (e.classList.toggle(t, i), r = i);
	};
}
function Pe(e, t, n) {
	return Z(() => $(t, n()), (n) => Q(e, t, n));
}
var Fe = /* @__PURE__ */ Symbol();
function Ie(e, t) {
	if (e.namespaceURI !== "http://www.w3.org/1999/xhtml") return !1;
	let n = e.localName;
	return t === "checked" ? n === "input" : t === "selected" ? n === "option" : n === "input" || n === "option" || n === "select" || n === "textarea" || n === "button";
}
function Le(e, t, n) {
	Q(e, t, $(t, n));
	let r = e;
	if (t === "value") {
		let t = n == null ? "" : String(n);
		t && e.localName === "input" && e.type === "file" || (r.value = t);
	} else r[t] = !!n;
}
function Re(e, t, n) {
	let r = e.style;
	return Z(() => $(t, n()), (e) => {
		e === null ? r.removeProperty(t) : r.setProperty(t, e);
	});
}
function Z(e, t, n) {
	let r = n;
	return () => {
		let n = e();
		n !== r && (t(n), r = n);
	};
}
function Q(e, t, n) {
	n === null ? e.removeAttribute(t) : e.setAttribute(t, n);
}
function $(e, t) {
	return n(e) && typeof t == "boolean" ? String(t) : t == null || t === !1 ? null : t === !0 ? "" : String(t);
}
export { ae as _, Te as a, A as b, we as c, ge as d, G as f, oe as g, pe as h, xe as i, ve as l, F as m, ye as n, _e as o, Ce as p, be as r, Se as s, Ee as t, W as u, re as v, ie as y };
