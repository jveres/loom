import { a as e, i as t, s as n, t as r } from "./tracking-DkSte5dL.js";
// src/core/graph.ts
function i({ update: e, notify: t, unwatched: n }) {
	return {
		link: r,
		unlink: i,
		propagate: a,
		checkDirty: o,
		shallowPropagate: s
	};
	function r(e, t, n) {
		let r = t.depsTail;
		if (r !== void 0 && r.dep === e) return;
		let i = r === void 0 ? t.deps : r.nextDep;
		if (i !== void 0 && i.dep === e) {
			i.version = n, t.depsTail = i;
			return;
		}
		let a = e.subsTail;
		if (a !== void 0 && a.version === n && a.sub === t) return;
		let o = t.depsTail = e.subsTail = {
			version: n,
			dep: e,
			sub: t,
			prevDep: r,
			nextDep: i,
			prevSub: a,
			nextSub: void 0
		};
		i !== void 0 && (i.prevDep = o), r === void 0 ? t.deps = o : r.nextDep = o, a === void 0 ? e.subs = o : a.nextSub = o;
	}
	function i(e, t = e.sub) {
		let { dep: r, prevDep: i, nextDep: a, nextSub: o, prevSub: s } = e;
		return a === void 0 ? t.depsTail = i : a.prevDep = i, i === void 0 ? t.deps = a : i.nextDep = a, o === void 0 ? r.subsTail = s : o.prevSub = s, s === void 0 ? (r.subs = o) === void 0 && n(r) : s.nextSub = o, a;
	}
	function a(e, n) {
		let r = e.nextSub, i;
		e: do {
			let a = e.sub, o = a.flags;
			if (o & 60 ? o & 12 ? o & 4 ? !(o & 48) && c(e, a) ? (a.flags = o | 40, o &= 1) : o = 0 : a.flags = o & -9 | 32 : o = 0 : (a.flags = o | 32, n && (a.flags |= 8)), o & 2 && t(a), o & 1) {
				let t = a.subs;
				if (t !== void 0) {
					let n = (e = t).nextSub;
					n !== void 0 && (i = {
						value: r,
						prev: i
					}, r = n);
					continue;
				}
			}
			if ((e = r) !== void 0) r = e.nextSub;
			else {
				for (; i !== void 0;) if (e = i.value, i = i.prev, e !== void 0) {
					r = e.nextSub;
					continue e;
				}
				break;
			}
		} while (1);
	}
	function o(t, n) {
		let r, i = 0, a = !1;
		e: do {
			let o = t.dep, c = o.flags;
			if (n.flags & 16) a = !0;
			else if ((c & 17) == 17) {
				let t = o.subs;
				e(o) && (t.nextSub !== void 0 && s(t), a = !0);
			} else if ((c & 33) == 33) {
				r = {
					value: t,
					prev: r
				}, t = o.deps, n = o, ++i;
				continue;
			}
			if (!a) {
				let e = t.nextDep;
				if (e !== void 0) {
					t = e;
					continue;
				}
			}
			for (; i--;) {
				if (t = r.value, r = r.prev, a) {
					let r = n.subs;
					if (e(n)) {
						r.nextSub !== void 0 && s(r), n = t.sub;
						continue;
					}
					a = !1;
				} else n.flags &= -33;
				n = t.sub;
				let i = t.nextDep;
				if (i !== void 0) {
					t = i;
					continue e;
				}
			}
			return a && !!n.flags;
		} while (1);
	}
	function s(e) {
		do {
			let n = e.sub, r = n.flags;
			(r & 48) == 32 && (n.flags = r | 16, (r & 6) == 2 && t(n));
		} while ((e = e.nextSub) !== void 0);
	}
	function c(e, t) {
		let n = t.depsTail;
		for (; n !== void 0;) {
			if (n === e) return !0;
			n = n.prevDep;
		}
		return !1;
	}
}
// src/core/scope-ownership.ts
var a = 128, o = 8192;
function s(e, t) {
	let n = e.pausedCount, r = n + t;
	if (e.pausedCount = r, n === 0 || r === 0) {
		let t = e.effects;
		for (let e = 0; e < t.length; e++) {
			let n = t[e], i = n.flags;
			i !== 0 && (n.flags = r > 0 || i & o ? i | a : i & -129);
		}
	}
	let i = e.children;
	for (let e = 0; e < i.length; e++) s(i[e], t);
}
var c = (e, t) => {
	e.ownerIndex = t;
};
function ee(e) {
	if (e.stopped) return;
	e.stopped = !0;
	let t = e.owner;
	t !== void 0 && !t.stopped && te(t.resources, e.ownerIndex, c), e.owner = void 0, e.ownerIndex = -1, e.stop();
}
function te(e, t, n) {
	let r = e.length - 1;
	if (t < 0 || t > r) return;
	let i = e[r];
	e[t] = i, n(i, t), e.pop();
}
function ne(e, t) {
	let r = re(e, void 0);
	if (r === void 0) return;
	let i;
	for (let e = 0; e < r.length; e++) {
		let n = r[e];
		if (!n.stopped) try {
			t(n);
		} catch (e) {
			i ??= [], i.push(e);
		}
	}
	n(i, "Multiple Loom scope resources failed.");
}
function re(e, t) {
	let n = t, r = e.resources;
	if (r.length > 0) {
		if (n === void 0) n = r.slice();
		else for (let e = 0; e < r.length; e++) n.push(r[e]);
	}
	let i = e.children;
	for (let e = 0; e < i.length; e++) {
		let t = i[e];
		t.paused || (n = re(t, n));
	}
	return n;
}
// src/loom.ts
var l = 1, u = 2, d = 16, ie = 32, ae = 64, f = 128, oe = 256, p = 512, se = 1024, ce = 4096, le = 8192, m = {
	enqueue: void 0,
	scheduler: void 0
}, h = 0, g = 0, _ = 0, v = 0, y = 0, b = !1, x, S, C = [], ue = 200, w = 0, T = 0, E, D, O;
function de(e) {
	O = e;
}
var k = !1;
function fe(e) {
	D = e, k && e.setEnabled(!0);
}
function pe() {
	return S?.options;
}
function me() {
	return w;
}
var { link: A, unlink: j, propagate: M, checkDirty: he, shallowPropagate: N } = i({
	update(e) {
		return e.flags & p ? gt(e) : _t(e);
	},
	notify(e) {
		let t = e.flags;
		t & 384 ? t & f || m.enqueue(e) : e.subs === void 0 ? (C[y++] = e, e.flags = t & -3) : vt(e);
	},
	unwatched(e) {
		let t = e.flags;
		t !== l && (t & p ? e.depsTail !== void 0 && (e.flags = 529, Q(e)) : t & se ? P(e) : t & l || X.call(e));
	}
});
function ge(e, t) {
	return _e(e, t);
}
function _e(e, t, n, r) {
	let i = it(e), a = lt.bind(i), o = D?.register(i, "state", t);
	return o !== void 0 && (i.source = a, n && (o.group = n, o.key = r)), O?.create(o), a;
}
function ve(e, t) {
	return function(n) {
		if (arguments.length === 0) return e();
		t(n);
	};
}
function ye(e, t, n) {
	let r = at(e, t), i = dt.bind(r), a = D?.register(r, "state", n), o = r;
	return S !== void 0 && (r.scope = S, I({
		pause: () => P(o),
		resume: () => we(o),
		stop: () => {
			r.stopped = !0, r.scope = void 0, P(o);
		}
	})), O?.create(a), i;
}
function be(e) {
	return xe(() => H(e));
}
function xe(e) {
	let t = S;
	S = void 0;
	try {
		return e();
	} finally {
		S = t;
	}
}
function Se(e, t, n) {
	return xe(() => ye(e, t, n));
}
function Ce(e) {
	if (e.active || e.stopped || e.scope?.stopped || e.scope?.pausedCount) return;
	let t = ++e.generation;
	e.active = !0;
	let n;
	try {
		n = e.connect((n) => {
			e.generation === t && ft(e, n);
		});
	} catch (n) {
		throw e.generation === t && (e.active = !1, e.generation++), n;
	}
	e.active && e.generation === t ? e.disconnect = n : n();
}
function P(e) {
	if (!e.active) return;
	e.active = !1;
	let t = e.generation, n = e.disconnect;
	e.disconnect = void 0;
	try {
		n?.();
	} finally {
		e.generation === t && e.generation++;
	}
}
function we(e) {
	e.active || e.subs === void 0 || Ce(e);
}
function Te(e, t) {
	let n = ot(e), r = pt.bind(n), i = D?.register(n, "computed", t);
	return O?.create(i), r;
}
function Ee(e, t) {
	return X.bind(F(e, t));
}
function F(e, t, n = !1) {
	let r = st(e);
	if (!n && S !== void 0 && (r.scope = S, r.scopeIndex = S.effects.length, S.pausedCount > 0 && (r.flags |= f), S.effects.push(r)), t?.defer === !0) {
		if (m.enqueue === void 0) throw Error("effect({ defer: true }) requires the deferred lane — import \"loom/defer\" once at startup.");
		r.flags |= oe, t.maxStale !== void 0 && t.maxStale !== ue && (r.maxStale = t.maxStale);
	}
	let i = D?.register(r, "effect", t);
	O?.create(i);
	let a = G(r);
	!n && a !== void 0 && (A(r, a, 0), a.flags |= ae);
	let o;
	try {
		g++, o = r.fn(), yt(r, a);
	} catch (e) {
		De(e, r, a);
	}
	return o !== void 0 && Ct(r, o), i && i.runs++, O?.effect(r), r;
}
function De(e, t, n) {
	if (yt(t, n), E === void 0) throw X.call(t), e;
	Z(e, t);
}
function Oe(e, t, n, r) {
	let i = r === void 0 ? D && {
		label: t,
		target: n
	} : {
		label: t,
		target: n,
		...r
	};
	if (S === void 0) return F(e, i, !0);
	let a = S, o = i && U(a.options, i);
	S = void 0;
	try {
		return F(e, o, !0);
	} finally {
		S = a;
	}
}
function ke(e) {
	X.call(e);
}
function Ae(e) {
	_++;
	try {
		return e();
	} finally {
		_--, J();
	}
}
function je(n, r) {
	let i = {
		effects: [],
		resources: [],
		children: [],
		parent: S,
		childIndex: S === void 0 ? -1 : S.children.length,
		options: U(S?.options, r),
		paused: !1,
		pausedCount: S?.pausedCount ?? 0,
		stopped: !1
	};
	i.options?.internal !== !0 && w++, S?.children.push(i);
	let a = S;
	S = i;
	try {
		let r = n();
		if (e(r)) throw t(r), TypeError("scope() callbacks must be synchronous.");
	} catch (e) {
		throw L(i), e;
	} finally {
		S = a;
	}
	return {
		stop: () => L(i),
		pause: () => Be(i),
		resume: () => He(i)
	};
}
function Me(e) {
	return m.enqueue = e, xt;
}
function Ne(e) {
	e.flags !== 0 && (e.directPausedCount = (e.directPausedCount ?? 0) + 1, e.flags |= 8320);
}
function Pe(e) {
	if (e.flags === 0) return;
	let t = e.directPausedCount ?? 0;
	t > 0 && (e.directPausedCount = t - 1, t === 1 && (e.flags &= e.scope?.pausedCount ? -8193 : -8321)), !(e.flags & f) && e.flags & 48 && (R(e), Tt());
}
function Fe(e) {
	!e.stopped && e.owner !== void 0 && T--, ee(e);
}
function I(e) {
	let t = S, n = e;
	return n.owner = t, n.ownerIndex = t?.resources.length ?? -1, n.stopped = !1, t !== void 0 && (T++, t.resources.push(n)), () => Fe(n);
}
var Ie = (e, t) => {
	e.childIndex = t;
}, Le = (e, t) => {
	e.scopeIndex = t;
};
function L(e) {
	if (e.stopped) return;
	e.stopped = !0, e.options?.internal !== !0 && w--;
	let t, r = e.children;
	for (let e = 0; e < r.length; e++) try {
		L(r[e]);
	} catch (e) {
		t ??= [], t.push(e);
	}
	r.length = 0;
	let i = e.effects;
	for (let e = 0; e < i.length; e++) {
		let n = i[e];
		if (n.flags !== 0) try {
			X.call(n);
		} catch (e) {
			t ??= [], t.push(e);
		}
	}
	i.length = 0;
	let a = e.resources;
	for (let e = 0; e < a.length; e++) try {
		Fe(a[e]);
	} catch (e) {
		t ??= [], t.push(e);
	}
	a.length = 0;
	let o = e.parent;
	o !== void 0 && !o.stopped && (te(o.children, e.childIndex, Ie), e.childIndex = -1), n(t, "Multiple Loom scope cleanups failed.");
}
var Re = (e) => e.pause(), ze = (e) => e.resume();
function Be(e) {
	if (e.paused || e.stopped) return;
	let t = e.pausedCount === 0;
	e.paused = !0, s(e, 1), t && T > 0 && ne(e, Re);
}
function Ve(e) {
	if (--e.pausedCount === 0) {
		let t = e.effects;
		for (let e = 0; e < t.length; e++) {
			let n = t[e], r = n.flags;
			r === 0 || r & le || (r &= -129, n.flags = r, r & 48 && R(n));
		}
	}
	let t = e.children;
	for (let e = 0; e < t.length; e++) Ve(t[e]);
}
function He(e) {
	if (!e.paused || e.stopped) return;
	if (e.paused = !1, e.pausedCount === 1 && T === 0 && m.scheduler === void 0) {
		Ve(e), Tt();
		return;
	}
	if (s(e, -1), e.pausedCount > 0) return;
	let t;
	if (T > 0) try {
		ne(e, ze);
	} catch (e) {
		t = [e];
	}
	try {
		Ue(e), Tt();
	} catch (e) {
		t ??= [], t.push(e);
	}
	n(t, "Multiple Loom scope resumes failed.");
}
function Ue(e) {
	if (!(e.pausedCount > 0)) {
		for (let t of m.scheduler ? e.effects.slice() : e.effects) {
			let e = t.flags;
			!(e & f) && e & 48 && R(t);
		}
		for (let t of e.children) Ue(t);
	}
}
function R(e) {
	e.flags & oe ? m.enqueue(e) : vt(e);
}
function We(e, t, n) {
	let r = ge(e(), n), i, a = () => {
		i = setInterval(() => r(e()), t);
	}, o = () => {
		i !== void 0 && (clearInterval(i), i = void 0);
	};
	a();
	let s = I({
		pause: o,
		resume: () => {
			i === void 0 && (r(e()), a());
		},
		stop: o
	});
	return Object.assign(() => r(), { stop: s });
}
var z = /* @__PURE__ */ Symbol(), B;
function Ge(e) {
	let t = B;
	t === void 0 ? t = ct() : B = void 0, t.flags = u;
	let n = G(t), r = null;
	try {
		e();
		let n = t.deps;
		n !== void 0 && n === t.depsTail && !(n.dep.flags & 1536) && (r = n.dep);
	} finally {
		K(n), t.flags = 0, Q(t), B = t;
	}
	return r;
}
function V(e, t = !0) {
	let n = e[z];
	if (n !== void 0) return n;
	let r = Ge(e);
	return (t || r?.subs !== void 0) && Object.isExtensible(e) && (e[z] = r), r;
}
function Ke(e) {
	e.flags & d && q(e);
	let t = e.subs;
	if (t !== void 0) {
		let e = t.sub;
		if (t.nextSub === void 0 && e.flags === u && e.subs === void 0) {
			e.flags = d, C[y++] = e, _ === 0 && !b && Y();
			return;
		}
		M(t, g > 0), N(t), _ === 0 && !b && v < y && Y();
	}
}
function qe(e) {
	return V(e, !1)?.subs !== void 0;
}
function Je(e) {
	let t = e[z];
	t === void 0 && (t = V(e)), t === null ? Ye(e) : Ke(t);
}
function Ye(e) {
	let t = ct(), n = G(t);
	try {
		e();
	} finally {
		K(n), t.flags = 0;
		let e = t.deps;
		for (; e !== void 0;) {
			let n = e.dep;
			e = j(e, t);
			let r = n.subs;
			r !== void 0 && (M(r, g > 0), N(r));
		}
		J();
	}
}
function H(e) {
	let t = x;
	if (t === void 0) return e();
	x = void 0;
	try {
		return e();
	} finally {
		K(t);
	}
}
r(H, () => x !== void 0 || k);
function Xe(e, t) {
	e(t(H(e)));
}
function Ze(e, t, n) {
	let r = !0, i;
	return Ee(() => {
		let n = e();
		if (r) {
			r = !1, i = n;
			return;
		}
		if (n === i) return;
		let a = i;
		i = n;
		let o = x;
		x = void 0;
		try {
			t(n, a);
		} finally {
			K(o);
		}
	}, n);
}
function Qe(e, t) {
	let n = e[z];
	n === void 0 && (n = V(e)), n === null ? $e(e, t) : (n.flags & d && q(n), x !== void 0 && tt(n, x), t(n.currentValue), Ke(n));
}
function $e(e, t) {
	t(e()), Ye(e);
}
function et(e, t) {
	if (!At(e)) throw TypeError("props() expects a plain object.");
	let n = Object.setPrototypeOf({}, null), r = Object.keys(e), i = D === void 0 ? 0 : D.nextGroup();
	for (let a = 0; a < r.length; a++) {
		let o = r[a];
		n[o] = _e(e[o], rt(t, o), i, o);
	}
	return n;
}
function tt(e, t) {
	A(e, t, h), O?.read(e, t);
}
function nt(e) {
	let t = {
		inspect: k,
		onError: E,
		deferScheduler: m.scheduler
	};
	return e.inspect !== void 0 && (k = e.inspect, D?.setEnabled(e.inspect)), "onError" in e && (E = e.onError), "deferScheduler" in e && (m.scheduler = e.deferScheduler), t;
}
function U(e, t) {
	return e === void 0 ? t : t === void 0 ? e : {
		...e,
		...t
	};
}
function rt(e, t) {
	if (!e) return;
	let n = { label: e.label ? `${e.label}.${t}` : t };
	return e.internal === void 0 ? n : {
		...n,
		internal: e.internal
	};
}
function it(e) {
	return W({
		flags: l,
		subs: void 0,
		subsTail: void 0,
		currentValue: e,
		pendingValue: e
	});
}
function at(e, t) {
	return W({
		flags: 1025,
		subs: void 0,
		subsTail: void 0,
		currentValue: t,
		pendingValue: t,
		connect: e,
		disconnect: void 0,
		active: !1,
		generation: 0
	});
}
function ot(e) {
	return W({
		flags: p,
		subs: void 0,
		subsTail: void 0,
		deps: void 0,
		depsTail: void 0,
		value: void 0,
		getter: e
	});
}
function st(e) {
	return W({
		flags: 6,
		subs: void 0,
		subsTail: void 0,
		deps: void 0,
		depsTail: void 0,
		fn: e,
		cleanup: void 0,
		scope: void 0,
		scopeIndex: -1
	});
}
function ct() {
	return W({
		flags: u,
		deps: void 0,
		depsTail: void 0
	});
}
function W(e) {
	return e;
}
function G(e) {
	let t = x;
	return x = e, t;
}
function K(e) {
	x = e !== void 0 && e.flags !== 0 ? e : void 0;
}
function lt(e) {
	if (arguments.length !== 0) {
		let t = e, n = this.pendingValue;
		if (n !== t) {
			if (this.pendingValue = t, (O !== void 0 || D !== void 0) && ut(this, n, t), this.flags & d) return;
			this.flags = 17;
			let e = this.subs;
			e !== void 0 && (M(e, g > 0), _ === 0 && !b && v < y && Y());
		}
		return;
	}
	this.flags & d && q(this);
	let t = x;
	return t !== void 0 && (A(this, t, h), O !== void 0 && O.read(this, t)), this.currentValue;
}
function ut(e, t, n) {
	let r = x;
	e.meta !== void 0 && r !== void 0 && D?.trackedWrite?.(e, r), O?.write(e, t, n, r);
}
function q(e) {
	if (_t(e)) {
		let t = e.subs;
		t !== void 0 && N(t);
	}
}
function dt() {
	this.flags & d && q(this);
	let e = x;
	return e !== void 0 && (tt(this, e), this.active || (Ce(this), this.flags & d && q(this))), this.currentValue;
}
function ft(e, t) {
	let n = e.pendingValue;
	if (n === t || (e.pendingValue = t, O?.write(e, n, t, void 0), e.flags & d)) return;
	e.flags = 1041;
	let r = e.subs;
	r !== void 0 && (M(r, g > 0), J());
}
function pt() {
	let e = this.flags, t = (e & d) !== 0;
	if (!t && e & ie && (t = he(this.deps, this), t || (this.flags = e & -33)), t) {
		if (gt(this)) {
			let e = this.subs;
			e !== void 0 && N(e);
		}
	} else e & l || mt(this);
	let n = x;
	if (n !== void 0 && (A(this, n, h), O !== void 0 && O.read(this, n)), this.failure !== void 0) throw this.failure.error;
	return this.value;
}
function mt(e) {
	e.flags = 517;
	let t = G(e);
	try {
		e.value = e.getter(), O?.compute(e);
	} catch (t) {
		e.failure = { error: t };
	} finally {
		K(t), e.flags &= -5;
	}
}
function ht(e, t) {
	K(t), e.flags &= -5;
	let n = e.depsTail;
	(n === void 0 ? e.deps : n.nextDep) !== void 0 && $(e);
}
function gt(e) {
	e.flags & ae && Q(e, !0), e.depsTail = void 0, e.flags = 517;
	let t = G(e);
	try {
		h++;
		let n = e.value, r = e.getter(n);
		e.value = r;
		let i = e.failure !== void 0 || n !== r;
		return e.failure !== void 0 && (e.failure = void 0), ht(e, t), i && O?.compute(e), i;
	} catch (n) {
		return e.failure = { error: n }, ht(e, t), !0;
	}
}
function _t(e) {
	e.flags &= -17;
	let t = e.currentValue;
	return e.currentValue = e.pendingValue, t !== e.currentValue;
}
function vt(e) {
	let t = e, n = y, r = n;
	for (; t !== void 0 && (C[n++] = t, t.flags &= -3, t = t.subs?.sub, t !== void 0 && t.flags & u););
	for (y = n; r < --n;) {
		let e = C[r];
		C[r++] = C[n], C[n] = e;
	}
}
function yt(e, t) {
	g--, K(t), e.flags &= -5;
}
function bt(e, t, n) {
	yt(t, n), t.flags === 0 ? Q(t) : $(t), Z(e, t);
}
function xt(e) {
	let t = e.flags;
	if (t & f) return !1;
	if (t & d || t & ie && he(e.deps, e)) {
		if (t & ae && Q(e, !0), e.cleanup !== void 0 && !St(e)) return !1;
		e.depsTail = void 0, e.flags = t & 14720 | 6;
		let n = x;
		x = e;
		let r;
		try {
			h++, g++, r = e.fn();
		} catch (t) {
			return bt(t, e, n), O === void 0 && D === void 0 || wt(e);
		}
		g--, x = n !== void 0 && n.flags !== 0 ? n : void 0;
		let i = e.flags & -5;
		if (e.flags = i, i === 0) Q(e);
		else {
			let t = e.depsTail;
			(t === void 0 ? e.deps : t.nextDep) !== void 0 && $(e);
		}
		return r !== void 0 && Ct(e, r), O === void 0 && D === void 0 || wt(e);
	}
	return e.deps !== void 0 && (e.flags = t & -33 | u), !1;
}
function St(e) {
	try {
		kt(e);
	} catch (t) {
		e.flags !== 0 && (e.flags = e.flags & 14720 | u), Z(t, e);
	}
	return e.flags !== 0;
}
function Ct(n, r) {
	if (e(r)) throw X.call(n), t(r), TypeError("effect() callbacks must be synchronous.");
	if (n.cleanup = typeof r == "function" ? r : void 0, n.flags === 0 && n.cleanup !== void 0) try {
		kt(n);
	} catch (e) {
		Z(e, n);
	}
}
function wt(e) {
	let t = e.meta;
	return t && t.runs++, O?.effect(e), t === void 0 || t.internal !== !0;
}
function J() {
	_ === 0 && !b && v < y && Y();
}
function Tt() {
	g === 0 && J();
}
function Et(e, t, n, r) {
	for (; v < y;) {
		let e = C[v];
		C[v++] = void 0, e.flags !== 0 && (e.flags |= 10);
	}
	throw v = 0, y = 0, C.length > 4096 && (C.length = 0), b = !1, r > 0 && n !== void 0 && t !== void 0 && t.endFlush(r, n), e;
}
function Dt(e) {
	let t = e.beginFlush(), n = 0;
	try {
		for (; v < y;) {
			let e = C[v];
			C[v++] = void 0, xt(e) && t !== void 0 && n++;
		}
	} catch (r) {
		Et(r, e, t, n);
	}
	v = 0, y = 0, C.length > 4096 && (C.length = 0), b = !1, n > 0 && t !== void 0 && e.endFlush(n, t);
}
function Y() {
	if (b) return;
	b = !0;
	let e = O;
	if (e !== void 0) Dt(e);
	else {
		try {
			for (; v < y;) {
				let e = C[v];
				C[v++] = void 0, xt(e);
			}
		} catch (e) {
			Et(e, void 0, void 0, 0);
		}
		v = 0, y = 0, C.length > 4096 && (C.length = 0), b = !1;
	}
}
function Ot(e) {
	let t = !1, n;
	try {
		kt(e);
	} catch (e) {
		t = !0, n = e;
	}
	D !== void 0 && e.meta !== void 0 && (e.meta.disposed = !0, D.unregister(e.meta.id)), O !== void 0 && O.dispose(e), t && Z(n, e);
}
function X() {
	let e = this.flags;
	if (e === 0) return;
	if (x === this && (x = void 0), this.flags = 0, e & ce) {
		let e = this.releaseOwnership;
		this.releaseOwnership = void 0, e?.();
	}
	let t = this.scope;
	t !== void 0 && !t.stopped && (te(t.effects, this.scopeIndex, Le), this.scope = void 0, this.scopeIndex = -1), this.depsTail !== void 0 && Q(this);
	let n = this.subs;
	n !== void 0 && j(n), this.cleanup === void 0 ? (D !== void 0 && this.meta !== void 0 && (this.meta.disposed = !0, D.unregister(this.meta.id)), O !== void 0 && O.dispose(this)) : Ot(this);
}
function Z(e, t) {
	if (E === void 0) throw e;
	let n = t.meta;
	E(e, n ? {
		id: n.id,
		kind: n.kind,
		label: n.label
	} : void 0);
}
function kt(e) {
	let t = e.cleanup;
	e.cleanup = void 0;
	let n = G(void 0);
	try {
		t?.();
	} finally {
		K(n);
	}
}
function Q(e, t = !1) {
	for (let n = e.depsTail; n !== void 0;) {
		let r = n.prevDep;
		t && n.dep.flags & 513 || j(n, e), n = r;
	}
}
function $(e) {
	let t = e.depsTail, n = t === void 0 ? e.deps : t.nextDep;
	for (; n !== void 0;) n = j(n, e);
}
function At(e) {
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}
export { ve as A, ye as C, H as D, Je as E, Xe as O, Se as S, ke as T, We as _, m as a, Pe as b, Ee as c, fe as d, de as f, Ne as g, Qe as h, nt as i, Ze as k, qe as l, U as m, Ae as n, be as o, me as p, Te as r, Oe as s, pe as t, Me as u, et as v, ge as w, je as x, I as y };
