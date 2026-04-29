import assert from "node:assert/strict";

import { canConfirmSession, toCents } from "./confirm-session";

assert.equal(canConfirmSession({ status: "validated", error_count: 0 }), true);
assert.equal(canConfirmSession({ status: "failed_validation", error_count: 1 }), false);
assert.equal(canConfirmSession({ status: "confirmed", error_count: 0 }), false);
assert.equal(toCents(49.9), 4990);
assert.equal(toCents(120), 12000);

console.log("confirm-session ok");
