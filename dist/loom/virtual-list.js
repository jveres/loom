import { r as e, s as t } from "./tracking-DkSte5dL.js";
import { c as n, r, t as i } from "./ownership-base-BWe2lfB1.js";
// src/dom/virtual-list.ts
function a(a) {
	let o = a.rowHeight, s = a.overscan ?? 6;
	if (!Number.isFinite(o) || o <= 0 || !Number.isInteger(s) || s < 0) throw RangeError("Virtual row height must be positive and overscan a non-negative integer.");
	let c = a.document ?? document, l = c.createElement("div"), u = c.defaultView ?? globalThis, d = a.signal?.aborted ?? !1;
	l.style.position = "relative";
	let f = c.createElement("div");
	f.style.cssText = "width:1px;pointer-events:none", l.appendChild(f);
	let p = [], m = p, h = /* @__PURE__ */ new Map(), g, _ = null, v = () => a.render(g, _), y = null, b = 0, x = 0, S = 0, C = -1, w = -1, T = -1, E = (r = !0) => {
		if (d) return;
		let i = y;
		if (!i) return;
		let c = i.clientHeight;
		if (c === 0) return;
		let u = i.getBoundingClientRect().top - l.getBoundingClientRect().top, f = p.length, b = Math.floor(u / o) - s;
		b < 0 && (b = 0);
		let E = Math.ceil((u + c) / o) + s;
		if (E > f && (E = f), !r && b === C && E === w && x === T) return;
		T = -1;
		let D = ++S, O, k = 0, A = m;
		for (let t = b; t < E; t++) {
			let r = A === null ? p.at(t) : A[t];
			if (r === void 0) continue;
			let i = a.key(r), s = h.get(i);
			if (s !== void 0 && (s.pass !== D && (s.pass = D, k++), s.revision === x && s.index === t)) continue;
			g = r, _ = s?.row ?? null;
			let c = e(v);
			if (c.style.transform = `translateY(${t * o}px)`, s === void 0) l.appendChild(c), h.set(i, {
				row: c,
				revision: x,
				index: t,
				pass: D
			}), k++;
			else {
				let e = s.row;
				if (s.revision = x, s.index = t, c !== e) {
					e.parentNode?.insertBefore(c, e), s.row = c;
					try {
						n(e);
					} catch (e) {
						O ??= [], O.push(e);
					}
				}
			}
		}
		if (k !== h.size) {
			for (let [e, t] of h) if (t.pass !== D) {
				h.delete(e);
				try {
					n(t.row);
				} catch (e) {
					O ??= [], O.push(e);
				}
			}
		}
		O !== void 0 && t(O, "Multiple virtual-list rows failed to dispose."), C = b, w = E, T = x;
	}, D = () => {
		b || d || (b = u.requestAnimationFrame(() => {
			b = 0, E(!1);
		}));
	}, O = () => {
		if (y || d) return;
		let e = l.parentElement;
		e && (y = e, e.addEventListener("scroll", D, { passive: !0 }));
	}, k = () => {}, A = () => {
		if (!d) {
			d = !0, a.signal?.removeEventListener("abort", A), k(), b && u.cancelAnimationFrame(b), y?.removeEventListener("scroll", D), y = null;
			try {
				i(l);
			} finally {
				h.clear(), l.replaceChildren();
			}
		}
	};
	return d || (k = r(l, A), a.signal?.addEventListener("abort", A, { once: !0 })), {
		el: l,
		setItems(e) {
			d || (p = e, m = Array.isArray(e) ? e : null, x++, f.style.height = `${e.length * o}px`, O(), E());
		},
		refresh() {
			O(), E();
		},
		scrollToEnd() {
			!d && y && (y.scrollTop = y.scrollHeight, E());
		},
		scrollToIndex(e) {
			!d && y && (y.scrollTop = Math.max(0, e * o - (y.clientHeight - o) / 2), E());
		},
		stop: A
	};
}
export { a as virtualList };
