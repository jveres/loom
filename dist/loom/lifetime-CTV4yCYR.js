import { n as e } from "./lifetime-LiL4J6ZT.js";
import { r as t } from "./ownership-base-BWe2lfB1.js";
// src/dom/lifetime.ts
function n(n, r) {
	let i = e(r);
	return i.active && i.add(t(n, i.stop)), i;
}
export { n as t };
