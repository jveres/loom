import { a as e, i as t, o as n, r, s as i } from "./tracking-DkSte5dL.js";
// src/dom/ownership-base.ts
var a, o, s;
function c(e) {
	a = e;
}
var l = /* @__PURE__ */ Symbol();
function u(e) {
	let t = e.slot;
	if (t < 0) return;
	e.slot = -1, e.owner = void 0, e.resource = void 0;
	let n = e.group;
	if (n.stopping) return;
	let r = n.entries.pop();
	r !== e && (n.entries[t] = r, r.slot = t);
}
function d(e, t, n) {
	let r = e.lastChild;
	if (r === null || r.previousSibling === null && r.lastChild === null && r[l] === void 0) {
		let r = e, a = r[l];
		if (!a) return;
		if (n && (r[l] = void 0), !Array.isArray(a)) {
			t(a);
			return;
		}
		let o = n ? a : a.slice(), s;
		for (let e = 0; e < o.length; e++) try {
			t(o[e]);
		} catch (e) {
			s ??= [], s.push(e);
		}
		i(s, "Multiple Loom DOM disposers failed.");
		return;
	}
	let a = [e];
	for (let e = 0; e < a.length; e++) for (let t = a[e].lastChild; t; t = t.previousSibling) a.push(t);
	let o, s = (e) => {
		try {
			t(e);
		} catch (e) {
			o ??= [], o.push(e);
		}
	};
	for (let e = a.length - 1; e >= 0; e--) {
		let t = a[e], r = t[l];
		if (r) {
			if (n && (t[l] = void 0), Array.isArray(r)) {
				let e = n ? r : r.slice();
				for (let t = 0; t < e.length; t++) s(e[t]);
			} else s(r);
		}
	}
	i(o, "Multiple Loom DOM disposers failed.");
}
function f(e, t) {
	let n = e, r = n[l];
	r ? Array.isArray(r) ? r.push(t) : n[l] = [r, t] : n[l] = t;
}
function p(e, t, n = !1) {
	f(e, t);
	let r, i = o;
	if (i !== void 0 && (r = {
		group: i,
		owner: e,
		resource: t,
		index: i.nextIndex++,
		slot: i.entries.length
	}, i.entries.push(r), !n && typeof t != "function")) {
		let e = r;
		a?.onStop(t, () => u(e));
	}
	let c = s;
	return c !== void 0 && c.push({
		owner: e,
		resource: t,
		index: c.length
	}), r;
}
function m(e, t) {
	let n = e, r = n[l];
	if (!r) return;
	if (!Array.isArray(r)) {
		r === t && (n[l] = void 0);
		return;
	}
	let i = r.indexOf(t);
	if (i < 0) return;
	let a = r.pop();
	i < r.length && (r[i] = a), r.length === 1 ? n[l] = r[0] : r.length === 0 && (n[l] = void 0);
}
function h(e, t) {
	o !== void 0 || s !== void 0 ? w(e, t) : f(e, t);
}
function g(e, t) {
	p(e, t);
}
function _() {
	if (a === void 0) throw Error("No Loom DOM resource driver is installed.");
	return a;
}
function v(e, t, n) {
	let r = _(), i = e, a = t, o = p(e, t, !0);
	if (o === void 0 && n === void 0) return () => {
		let e = a;
		if (e === void 0) return;
		let t = i;
		a = i = void 0, t[l] !== void 0 && m(t, e), r.stop(e);
	};
	let s = () => {
		a !== void 0 && r.stop(a);
	};
	return r.onStop(t, () => {
		n?.removeEventListener("abort", s), o !== void 0 && u(o), i !== void 0 && a !== void 0 && i[l] !== void 0 && m(i, a), i = a = o = void 0;
	}), n !== void 0 && (n.aborted ? s() : a !== void 0 && n.addEventListener("abort", s, { once: !0 })), s;
}
function y(e) {
	let t = s, r = t ?? [], i = r.length;
	s = r;
	try {
		return e();
	} catch (e) {
		return s = t, n(() => C(r.splice(i)), e, "Loom DOM construction and cleanup both failed.");
	} finally {
		s = t;
	}
}
function b(e, t = []) {
	for (let n of e) try {
		A(n);
	} catch (e) {
		t.push(e);
	}
	i(t, "Multiple Loom DOM operations failed.");
}
function x(r) {
	if (o !== void 0) throw TypeError("resourceGroup() cannot be nested; use one flat group per replaceable region.");
	let i = () => /* @__PURE__ */ TypeError("resourceGroup() callbacks must be synchronous.");
	if (Object.prototype.toString.call(r) === "[object AsyncFunction]") throw i();
	let a = {
		entries: [],
		nextIndex: 0,
		stopping: !1
	}, s = () => {
		a.stopping = !0, C(a.entries);
	};
	o = a;
	let c;
	try {
		if (c = r(), e(c)) throw t(c), i();
	} catch (e) {
		return o = void 0, n(s, e, "Loom resource group creation and cleanup both failed.");
	} finally {
		o = void 0;
	}
	let l = !0;
	return {
		value: c,
		dispose: () => {
			l && (l = !1, s());
		}
	};
}
function S(e, t) {
	let n = e.owner, r = t.owner;
	if (n === r || !n || !r) return e.index - t.index;
	let i = n.compareDocumentPosition(r);
	return i & 1 ? e.index - t.index : i & 16 ? 1 : i & 12 ? -1 : 1;
}
function C(e) {
	if (e.length === 0) return;
	let t, n, r = (e) => {
		try {
			typeof e == "function" ? e() : _().stop(e);
		} catch (e) {
			t ??= [], t.push(e);
		}
	};
	for (let t = 0; t < e.length; t++) {
		let i = e[t], o = i.resource;
		o !== void 0 && (typeof o == "function" || a?.requiresOrderedStop(o) === !0 ? (n ??= [], n.push(i)) : r(o));
	}
	if (n !== void 0) {
		n.length > 1 && n.sort(S);
		for (let e = 0; e < n.length; e++) {
			let t = n[e].resource;
			t !== void 0 && r(t);
		}
	}
	e.length = 0, i(t, "Multiple Loom DOM resources failed.");
}
function w(e, t) {
	let n = e, i = t, a, o = () => {
		let e = i;
		if (!e) return;
		let t = n, s = a;
		n = i = a = void 0, s !== void 0 && u(s), t !== void 0 && t[l] !== void 0 && m(t, o), r(e);
	};
	return a = p(e, o, !0), o;
}
function T(e, t) {
	d(e, (e) => {
		typeof e != "function" && t(_(), e);
	}, !1);
}
function E(e) {
	T(e, (e, t) => e.pause(t));
}
function D(e) {
	T(e, (e, t) => e.resume(t));
}
function O(e) {
	typeof e == "function" ? r(e) : _().stop(e);
}
function k(e) {
	d(e, O, !0);
}
function A(e) {
	if (!e.parentNode) k(e);
	else {
		try {
			k(e);
		} catch (t) {
			try {
				e.parentNode?.removeChild(e);
			} catch (e) {
				i([t, e], "Loom DOM disposal and removal both failed.");
			}
			throw t;
		}
		e.parentNode?.removeChild(e);
	}
}
export { g as a, A as c, D as d, y as f, h as i, b as l, c as n, v as o, w as r, E as s, k as t, x as u };
