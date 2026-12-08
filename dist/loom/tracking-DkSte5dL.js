// src/core/errors.ts
function e(e) {
	return e != null && typeof e.then == "function";
}
function t(e) {
	e.then(void 0, () => void 0);
}
function n(e, t) {
	if (e?.length === 1) throw e[0];
	if (e && e.length > 1) throw AggregateError(e, t);
}
function r(e, t, n) {
	try {
		e();
	} catch (e) {
		throw AggregateError([t, e], n);
	}
	throw t;
}
// src/core/tracking.ts
var i = (e) => e(), a = () => !1;
function o(e, t = () => !1) {
	i = e, a = t;
}
function s(e) {
	return i(e);
}
export { e as a, t as i, a as n, r as o, s as r, n as s, o as t };
