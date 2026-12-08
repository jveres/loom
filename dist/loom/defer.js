import { a as e, u as t } from "./loom-CauqBT8k.js";
// src/core/defer.ts
var n = () => performance.now(), r = 1, i = 2, a = 2048, o = 200, s = 1e400, c = [], l = [], u = [], d = 0, f = 0, p = 0, m = 0, h = !1, g = s, _, v = !1, y = !1, b;
function x(e, t) {
	let n = d++;
	for (; n > 0;) {
		let e = n - 1 >> 1, r = u[e];
		if (r <= t) break;
		l[n] = l[e], u[n] = r, n = e;
	}
	l[n] = e, u[n] = t;
}
function S() {
	let e = --d, t = l[e], n = u[e];
	if (l[e] = void 0, e === 0) return;
	let r = 0;
	for (;;) {
		let t = r * 2 + 1;
		if (t >= e) break;
		let i = t + 1, a = i < e && u[i] < u[t] ? i : t, o = u[a];
		if (n <= o) break;
		l[r] = l[a], u[r] = o, r = a;
	}
	l[r] = t, u[r] = n;
}
function C() {
	if (d === 0) for (; p < m;) {
		let e = c[p];
		if (e !== void 0 && (e.flags & a) !== 0) return e.deferDeadline;
		c[p++] = void 0;
	}
	else for (; d !== 0;) {
		let e = l[0], t = u[0];
		if ((e.flags & a) !== 0 && e.deferDeadline === t) return t;
		S();
	}
	return s;
}
function w() {
	let e = /* @__PURE__ */ new Set();
	for (let t = p; t < m; t++) {
		let n = c[t];
		if (n === void 0 || n.flags === 0) continue;
		let r = n.deps;
		for (; r !== void 0;) {
			if (T(r.dep, e)) return !0;
			r = r.nextDep;
		}
	}
	return !1;
}
function T(e, t) {
	if (t.has(e)) return !1;
	t.add(e);
	let n = e.subs;
	for (; n !== void 0;) {
		let e = n.sub;
		if (e.flags & i || (e.flags & r) !== 0 && T(e, t)) return !0;
		n = n.nextSub;
	}
	for (n = e.deps; n !== void 0;) {
		if (T(n.dep, t)) return !0;
		n = n.nextDep;
	}
	return !1;
}
function E() {
	b !== void 0 && (clearTimeout(b), b = void 0);
}
function D() {
	b === void 0 && (b = setTimeout(() => {
		b = void 0;
		let e = C();
		e < s ? M(e, Math.max(0, e - n())) : F();
	}, 0));
}
function O(e, t) {
	let r = globalThis;
	if (typeof r.requestIdleCallback == "function") {
		let i = r.requestIdleCallback((t) => {
			let r = n() + 5;
			e(() => t.didTimeout ? n() < r : t.timeRemaining() > 0);
		}, { timeout: t });
		return () => r.cancelIdleCallback?.(i);
	}
	let i = setTimeout(() => {
		let t = n() + 5;
		e(() => n() < t);
	}, t);
	return () => clearTimeout(i);
}
function k(e, t) {
	if (e.deferDeadline = t, d !== 0) x(e, t);
	else if (t >= f) f = t;
	else for (let e = p; e < m; e++) {
		let t = c[e];
		t && x(t, t.deferDeadline);
	}
}
function A(e) {
	let t = e.flags & -3;
	if (t & a) {
		if (e.flags = t, !h && b !== void 0) {
			let e = C();
			e < s && M(e, Math.max(0, e - n()));
		}
		return;
	}
	let r = n(), i = e.maxStale ?? o, l = r + i;
	e.flags = t | a;
	let u = e.subs?.sub;
	if (u === void 0 || (u.flags & 2306) != 258) {
		c[m++] = e, k(e, l), !v && !y && (!h || l < g) && M(l, i);
		return;
	}
	let d = m;
	c[m++] = e, k(e, l);
	let f = i, p = u;
	for (;;) {
		p.flags |= a, c[m++] = p;
		let e = p.maxStale ?? o;
		k(p, r + e), e < f && (f = e);
		let t = p.subs?.sub;
		if (t === void 0 || (t.flags & 2306) != 258) break;
		p = t;
	}
	let _ = d, x = m - 1;
	for (; _ < x;) {
		let e = c[_];
		c[_++] = c[x], c[x--] = e;
	}
	let S = r + f;
	!v && !y && (!h || S < g) && M(S, f);
}
function j(e) {
	y && w() ? (h = !1, g = s, _ = void 0, D()) : P(e);
}
function M(t, n) {
	if (!(v || y) && !(h && g <= t)) {
		_?.(), h = !0, g = t, y = !0;
		try {
			let r = (e.scheduler ?? O)(j, n);
			h && g === t && (_ = r);
		} finally {
			y = !1;
		}
		!h && p < m && D();
	}
}
function N(e) {
	try {
		I(e);
	} catch (e) {
		setTimeout(() => {
			throw e;
		}, 0);
	}
}
function P(e) {
	if (!v) {
		h = !1, g = s, _ = void 0, v = !0;
		try {
			for (; p < m && e();) {
				let e = c[p];
				c[p++] = void 0;
				let t = e.flags;
				t !== 0 && (e.flags = t & -2049, N(e));
			}
		} catch (e) {
			throw v = !1, e;
		}
		if (v = !1, p < m) {
			let e = C();
			if (e < s) {
				y ? D() : M(e, Math.max(0, e - n()));
				return;
			}
		}
		F();
	}
}
function F() {
	c.length = 0, l.length = 0, u.length = 0, d = 0, f = 0, p = 0, m = 0, E();
}
var I = t(A);
