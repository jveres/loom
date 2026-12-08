import { A as e, D as t, O as n, l as r, n as i, w as a } from "./loom-CauqBT8k.js";
import { n as o, r as s } from "./tracking-DkSte5dL.js";
// src/keyed-states.ts
function c(...e) {
	let n = e[0], r = /* @__PURE__ */ new Map();
	return {
		factory: (e, n) => {
			let i = r.get(e);
			if (!i) {
				let a = t(n);
				if (typeof a != "function") throw TypeError("Keyed state factory must return a state.");
				i = a, r.set(e, i);
			}
			return i;
		},
		value(e, i) {
			let o = r.get(e);
			return o || (o = t(() => a(i, n?.label ? {
				...n,
				label: `${n.label}.${e}`
			} : n)), r.set(e, o)), o;
		},
		prune(e) {
			if (r.size === 0) return 0;
			if (typeof e == "string") {
				let t = 0;
				for (let n of r.keys()) n.includes(e) && (r.delete(n), t++);
				return t;
			}
			return t(() => {
				let t = 0;
				for (let n of r.keys()) e(n) && (r.delete(n), t++);
				return t;
			});
		},
		has: (e) => r.has(e)
	};
}
// src/lens.ts
function l(n, r) {
	return e(() => n()[r], (e) => {
		let i = t(n);
		if (Object.is(i[r], e)) return;
		let a = Array.isArray(i) ? i.slice() : { ...i };
		a[r] = e, n(a);
	});
}
// src/revisions.ts
var u = (e) => e + 1;
function d(e = {}) {
	let s = e.separator ?? ".";
	if (s.length === 0) throw RangeError("Revision separator must not be empty.");
	let c = e.label, l = e.internal ? { internal: !0 } : void 0, d = /* @__PURE__ */ new Map(), f = 0, p = (e, t) => {
		let n = a(t, c === void 0 ? l : {
			label: `${c}.${e || "root"}`,
			...l ?? {}
		});
		return f++, n;
	};
	return {
		get size() {
			return d.size;
		},
		prune(e) {
			let n = d.size;
			if (n === 0) return 0;
			if (e === void 0) {
				if (f === 0) return d.clear(), n;
				let e = 0;
				return d.forEach((t, n) => {
					typeof t == "number" ? (d.delete(n), e++) : r(t) || (d.delete(n), f--, e++);
				}), e;
			}
			if (typeof e == "string") {
				let t = 0;
				return d.forEach((n, i) => {
					i.includes(e) && (typeof n == "number" ? (d.delete(i), t++) : r(n) || (d.delete(i), f--, t++));
				}), t;
			}
			return t(() => {
				let t = 0;
				return d.forEach((n, i) => {
					e(i) && (typeof n == "number" ? (d.delete(i), t++) : r(n) || (d.delete(i), f--, t++));
				}), t;
			});
		},
		read(e) {
			let t = d.get(e);
			if (typeof t == "function") return t();
			if (!o()) return t === void 0 ? (d.set(e, 0), 0) : t;
			let n = p(e, t ?? 0);
			return d.set(e, n), n();
		},
		invalidate(...e) {
			if (d.size === 0 || e.length === 0) return;
			let t = e.length > 1 ? /* @__PURE__ */ new Set() : void 0;
			if (f === 0) {
				for (let n = 0; n < e.length; n++) {
					let r = e[n];
					for (;;) {
						if (t !== void 0) {
							if (t.has(r)) break;
							t.add(r);
						}
						let e = d.get(r);
						if (e !== void 0 && d.set(r, e + 1), !r) break;
						let n = r.lastIndexOf(s);
						r = n < 0 ? "" : r.slice(0, n);
					}
				}
				return;
			}
			let r, a;
			for (let n = 0; n < e.length; n++) {
				let i = e[n];
				for (;;) {
					if (t !== void 0) {
						if (t.has(i)) break;
						t.add(i);
					}
					let e = d.get(i);
					if (typeof e == "number" ? d.set(i, e + 1) : e !== void 0 && (a === void 0 ? a = e : r === void 0 ? r = [a, e] : r.push(e)), !i) break;
					let n = i.lastIndexOf(s);
					i = n < 0 ? "" : i.slice(0, n);
				}
			}
			r === void 0 ? a !== void 0 && n(a, u) : i(() => {
				for (let e = 0; e < r.length; e++) n(r[e], u);
			});
		}
	};
}
// src/weak-memo.ts
var f = /* @__PURE__ */ Symbol();
function p(e, t) {
	let n = /* @__PURE__ */ new WeakMap(), r, i = !1, a, o = () => e(a);
	return (e) => {
		if (t) {
			let e = s(t);
			i && e === r || (i = !0, r = e, n = /* @__PURE__ */ new WeakMap());
		}
		let c = n.get(e);
		if (c !== void 0) return c === f ? void 0 : c;
		a = e;
		let l = s(o);
		return n.set(e, l === void 0 ? f : l), l;
	};
}
export { c as keyedStates, l as lens, d as revisions, p as weakMemo };
