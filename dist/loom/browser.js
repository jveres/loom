import { S as e, r as t } from "./loom-CauqBT8k.js";
import { n, t as r } from "./document-observer-YrBN2ty2.js";
import { n as i, r as a, t as o } from "./scroll-extent-lmEDC8SB.js";
import { t as s } from "./lifetime-LiL4J6ZT.js";
import { t as c } from "./lifetime-CTV4yCYR.js";
import { r as l } from "./tracking-DkSte5dL.js";
import { t as u } from "./press-track-T3YJiPs5.js";
// src/dom/connected.ts
var d = /* @__PURE__ */ new WeakMap(), f = /* @__PURE__ */ new WeakMap();
function p(e) {
	let t = f.get(e);
	if (t) return t;
	let n = {
		document: e,
		watched: /* @__PURE__ */ new Map(),
		observer: null
	};
	return f.set(e, n), n;
}
function m(e) {
	return e.observer ??= n(e.document, () => {
		e.watched.forEach((e, t) => {
			e(t.isConnected);
		});
	}), e.observer;
}
function h(t) {
	let n = d.get(t);
	if (n) return n;
	let i = e((e) => {
		e(t.isConnected);
		let n = r(t);
		if (!n) return () => void 0;
		let i = p(n);
		return i.watched.set(t, e), m(i), () => {
			i.watched.delete(t), i.watched.size === 0 && (i.observer?.disconnect(), i.observer = null);
		};
	}, t.isConnected);
	return d.set(t, i), i;
}
// src/dom/element-reads.ts
var g = /* @__PURE__ */ new WeakMap(), _ = /* @__PURE__ */ new Map(), v = null, y = !1;
function b(e) {
	for (let t = 0; t < e.length; t++) {
		let n = e[t], r = n.attributeName;
		if (r === null) continue;
		let i = n.target;
		_.get(i)?.get(r)?.(i.getAttribute(r));
	}
}
function x(e) {
	v ??= new MutationObserver(b), v.observe(e, { attributes: !0 });
}
function S() {
	y || (y = !0, queueMicrotask(() => {
		y = !1;
		let e = v;
		if (e !== null) {
			if (b(e.takeRecords()), e.disconnect(), _.size === 0) v = null;
			else for (let e of _.keys()) x(e);
		}
	}));
}
function C(e, t, n) {
	let r = _.get(e);
	r || (r = /* @__PURE__ */ new Map(), _.set(e, r), x(e)), r.set(t, n);
}
function w(e, t) {
	let n = _.get(e);
	n && (n.delete(t), n.size === 0 && (_.delete(e), S()));
}
function T(e, t, n) {
	return C(e, t, n), () => w(e, t);
}
function E(e, t) {
	return O(g, e, t, () => D(e, t));
}
function D(t, n) {
	return e((e) => (e(t.getAttribute(n)), T(t, n, e)), t.getAttribute(n));
}
function O(e, t, n, r) {
	let i = e.get(t);
	i || (i = /* @__PURE__ */ new Map(), e.set(t, i));
	let a = i.get(n);
	return a === void 0 && (a = r(), i.set(n, a)), a;
}
var k = /* @__PURE__ */ new WeakMap(), A = /* @__PURE__ */ new WeakMap();
function j(e, n) {
	return O(k, e, n, () => {
		let r = E(e, "class");
		return t(() => (r(), e.classList.contains(n)));
	});
}
function M(e, n) {
	return O(A, e, n, () => {
		let r = E(e, "style");
		return t(() => (r(), e.style.getPropertyValue(n)));
	});
}
// src/dom/hovered.ts
var N = /* @__PURE__ */ new WeakMap(), P = /* @__PURE__ */ new WeakMap();
function F(t) {
	let n = N.get(t);
	if (n) return n;
	let r = e((e) => {
		let n = (t) => {
			t.pointerType !== "touch" && e(!0);
		}, r = () => e(!1);
		return t.addEventListener("pointerenter", n), t.addEventListener("pointerleave", r), t.addEventListener("pointercancel", r), () => {
			t.removeEventListener("pointerenter", n), t.removeEventListener("pointerleave", r), t.removeEventListener("pointercancel", r), e(!1);
		};
	}, !1);
	return N.set(t, r), r;
}
function I(t) {
	let n = P.get(t);
	if (n) return n;
	let r = e((e) => {
		let n = () => {
			let n = t.ownerDocument.activeElement;
			e(n !== null && t.contains(n));
		}, r = () => e(!0), i = (r) => {
			let i = r.relatedTarget;
			i instanceof Node ? e(t.contains(i)) : n();
		};
		return t.addEventListener("focusin", r), t.addEventListener("focusout", i), n(), () => {
			t.removeEventListener("focusin", r), t.removeEventListener("focusout", i), e(!1);
		};
	}, !1);
	return P.set(t, r), r;
}
// src/dom/observer-pool.ts
function L(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i = !1, a = !1, o = () => {
		a || r.size !== 0 || (a = !0, s.disconnect(), n());
	}, s = e((e) => {
		l(() => {
			for (let t = 0; t < e.length; t++) {
				let n = e[t], i = r.get(n.target);
				if (typeof i == "function") i(n);
				else if (i) for (let e of [...i]) i.has(e) && e(n);
			}
		});
	});
	return { add(e, n) {
		let a = n, c = r.get(e);
		if (c) {
			let t = typeof c == "function" ? /* @__PURE__ */ new Set([c]) : c;
			t.has(a) && (a = (e) => n(e)), t.add(a), t !== c && r.set(e, t);
		} else {
			try {
				t(s, e);
			} catch (e) {
				throw o(), e;
			}
			r.set(e, a);
		}
		let l = !0;
		return () => {
			if (!l) return;
			l = !1;
			let t = r.get(e);
			t !== a && (!(t instanceof Set) || (t.delete(a), t.size !== 0)) || (r.delete(e), s.unobserve(e), r.size === 0 && !i && (i = !0, queueMicrotask(() => {
				i = !1, o();
			})));
		};
	} };
}
// src/dom/observe-intersection.ts
var R = /* @__PURE__ */ new WeakMap(), z = /* @__PURE__ */ new Map(), B = /^[+-]?0(?:\.0+)?(?:[a-z%]+)?$/i;
function V(e = "0px") {
	if (e === "0px") return "0px 0px 0px 0px";
	let t = z.get(e);
	if (t !== void 0) return t;
	let [n = "0px", r = n, i = n, a = r] = e.trim().split(/\s+/).filter(Boolean).map((e) => B.test(e) ? "0px" : e), o = `${n} ${r} ${i} ${a}`;
	return z.size > 127 && z.clear(), z.set(e, o), o;
}
function H(e, t, n) {
	let r = c(e, n?.signal);
	if (!r.active) return r.stop;
	let i = n?.root ?? null, a = e.ownerDocument.defaultView ?? globalThis, o = i ?? a, l = V(n?.rootMargin), u = n?.threshold, d;
	if (u === void 0 || typeof u == "number") d = u ?? 0;
	else {
		let e = [...u].sort((e, t) => e - t).filter((e, t, n) => e !== n[t - 1]);
		d = e.length <= 1 ? e[0] ?? 0 : e;
	}
	let f = `${l}|${d}`, p = R.get(o);
	p || (p = /* @__PURE__ */ new Map(), R.set(o, p));
	let m = p.get(f);
	if (!m) {
		let e = a.IntersectionObserver, t = p;
		m = L((t) => new e(t, {
			root: i,
			rootMargin: l,
			threshold: d
		}), (e, t) => e.observe(t), () => {
			t.delete(f), t.size === 0 && R.delete(o);
		}), p.set(f, m);
	}
	try {
		r.add(m.add(e, t));
	} catch (e) {
		s(r, e);
	}
	return r.stop;
}
// src/dom/observe-mutation.ts
function U(e, t, n) {
	let i = r(e)?.defaultView ?? globalThis, a = !0, o = new i.MutationObserver((e) => {
		a && l(() => t(e));
	});
	return o.observe(e, n), () => {
		a = !1, o.disconnect();
	};
}
function W(e, t, n) {
	let r = c(e, n.signal);
	if (r.active) try {
		r.add(U(e, t, n));
	} catch (e) {
		s(r, e);
	}
	return r.stop;
}
// src/dom/observe-size.ts
var G = /* @__PURE__ */ new WeakMap();
function K(e, t, n) {
	let r = e.ownerDocument.defaultView ?? globalThis, i = n?.box ?? "content-box", a = G.get(r);
	a || (a = /* @__PURE__ */ new Map(), G.set(r, a));
	let o = a.get(i);
	if (!o) {
		let e = r.ResizeObserver;
		o = L((t) => new e(t), (e, t) => e.observe(t, { box: i }), () => {
			a.delete(i), a.size === 0 && G.delete(r);
		}), a.set(i, o);
	}
	return o.add(e, t);
}
function q(e, t, n) {
	let r = c(e, n?.signal);
	if (r.active) try {
		r.add(K(e, t, n));
	} catch (e) {
		s(r, e);
	}
	return r.stop;
}
// src/dom/pointer-kind.ts
var J = /* @__PURE__ */ new WeakMap(), Y = {
	capture: !0,
	passive: !0
};
function X(t = document) {
	let n = J.get(t);
	if (n) return n;
	let r = e((e) => {
		let n = (t) => {
			let n = t.pointerType;
			(n === "mouse" || n === "pen" || n === "touch") && e(n);
		};
		return t.addEventListener("pointerover", n, Y), t.addEventListener("pointerdown", n, Y), () => {
			t.removeEventListener("pointerover", n, Y), t.removeEventListener("pointerdown", n, Y);
		};
	}, "");
	return J.set(t, r), r;
}
// src/dom/pressed.ts
var Z = /* @__PURE__ */ new WeakMap();
function Q(t) {
	let n = Z.get(t);
	if (n) return n;
	let r = e((e) => {
		let n = u(t, e);
		return () => {
			n(), e(!1);
		};
	}, !1);
	return Z.set(t, r), r;
}
// src/dom/scroll-edges.ts
var $ = {
	start: !1,
	end: !1
};
function ee(t, n = {}) {
	let r = n.axis === "x", a = n.epsilon ?? 4;
	return e((e) => {
		let n = $, s = () => {
			let i = o(t, r, a);
			(i.start !== n.start || i.end !== n.end) && (n = i, e(i));
		}, c = i(t, s, !0);
		return s(), c;
	}, $);
}
export { E as attrRead, j as classRead, h as connected, I as focusWithin, F as hovered, a as mediaRead, H as observeIntersection, W as observeMutation, q as observeSize, X as pointerKind, Q as pressed, ee as scrollEdges, M as styleRead };
