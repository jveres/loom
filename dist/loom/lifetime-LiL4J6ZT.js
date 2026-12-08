import { o as e, s as t } from "./tracking-DkSte5dL.js";
// src/core/lifetime.ts
function n(e) {
	let n = !e?.aborted, r = [], i = () => {
		if (!n) return;
		n = !1, e?.removeEventListener("abort", i);
		let a, o = r.length;
		for (let e = 0; e < o; e++) try {
			r[e]();
		} catch (e) {
			a ??= [], a.push(e);
		}
		r.length = 0, t(a, "Multiple Loom resource cleanups failed.");
	};
	return n && e?.addEventListener("abort", i, { once: !0 }), {
		get active() {
			return n;
		},
		stop: i,
		add(e) {
			n ? r.push(e) : e();
		}
	};
}
function r(t, n) {
	return e(t.stop, n, "Loom setup and cleanup both failed.");
}
export { n, r as t };
