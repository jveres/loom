import { r as e } from "./tracking-DkSte5dL.js";
// src/dom/press-track.ts
function t(t, n, r) {
	let i = -1, a, o = () => {
		a &&= (a.removeEventListener("pointerup", s), a.removeEventListener("pointercancel", s), t.removeEventListener("pointerleave", s), void 0), i = -1;
	}, s = (e) => {
		e.pointerId === i && (o(), n(!1));
	}, c = (o) => {
		let c = o;
		c.button === 0 && i === -1 && (!r || e(r)) && (i = c.pointerId, a = t.ownerDocument.defaultView ?? globalThis, a.addEventListener("pointerup", s), a.addEventListener("pointercancel", s), t.addEventListener("pointerleave", s), n(!0));
	};
	return t.addEventListener("pointerdown", c), () => {
		t.removeEventListener("pointerdown", c), o();
	};
}
export { t };
