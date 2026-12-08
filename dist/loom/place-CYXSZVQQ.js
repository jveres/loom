// src/dom/place.ts
function e(e, t, n, r = e.moveBefore) {
	r !== void 0 && t.parentNode === e ? r.call(e, t, n) : e.insertBefore(t, n);
}
function t(e, t, n, r) {
	r === void 0 ? e.insertBefore(t, n) : r.call(e, t, n);
}
function n(e, n, a) {
	let o = n.length;
	if (o === 0) return;
	let s, c = !0, l = !1;
	for (let t = 0; t < o; t++) {
		let r = n[t];
		if (s !== void 0 && s.nextSibling === r) s = r;
		else if (r.parentNode !== e) l = !0;
		else {
			if (s !== void 0) {
				c = !1;
				break;
			}
			s = r;
		}
	}
	let u = e.moveBefore;
	if (c) {
		l && r(e, n, 0, o - 1, a, void 0, u);
		return;
	}
	let d = 0, f = o - 1, p = a, m = a ? a.previousSibling : e.lastChild, h = m ? e.firstChild : null;
	for (; d <= f && h && m;) if (n[d] === h) d++, h = h === m ? null : h.nextSibling;
	else if (n[f] === m) p = m, f--, m = m === h ? null : m.previousSibling;
	else if (d < f && n[d] === m && n[f] === h && (d + 1 === f || h.nextSibling !== m && n[d + 1].parentNode === e)) {
		if (d + 1 === f) {
			t(e, h, p, u);
			return;
		}
		let n = h.nextSibling, r = m.previousSibling;
		t(e, m, h, u), t(e, h, p, u), p = h, h = n, m = r, d++, f--;
	} else break;
	if (d > f) return;
	let g = f - d + 1, _ = /* @__PURE__ */ new Map();
	for (let e = 0; e < g; e++) _.set(n[d + e], e);
	let v = new Int32Array(g), y = 0, b = !0;
	for (let e = h; e !== null && e !== p; e = e.nextSibling) {
		let t = _.get(e);
		t !== void 0 && (y > 0 && t < v[y - 1] && (b = !1), v[y++] = t);
	}
	(!b || y < g) && r(e, n, d, f, p, b ? void 0 : i(v, y, g), u);
}
function r(t, n, r, i, a, o, s) {
	let c = a;
	for (let a = i; a >= r; a--) {
		let i = n[a];
		(o ? o[a - r] === 0 : i.parentNode !== t) && e(t, i, c, s), c = i;
	}
}
function i(e, t, n) {
	let r = new Int32Array(t), i = new Int32Array(t), a = 0;
	for (let n = 0; n < t; n++) {
		let t = e[n], o = 0, s = a;
		for (; o < s;) {
			let n = o + s >> 1;
			e[r[n]] < t ? o = n + 1 : s = n;
		}
		i[n] = o > 0 ? r[o - 1] : -1, r[o] = n, o === a && a++;
	}
	let o = new Uint8Array(n);
	for (let t = a > 0 ? r[a - 1] : -1; t >= 0; t = i[t]) o[e[t]] = 1;
	return o;
}
function a(t, n) {
	let r = t.parentNode;
	r && (n.parentNode !== r || t.nextSibling !== n) && e(r, n, t.nextSibling);
}
export { n, a as t };
