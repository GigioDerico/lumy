import assert from "node:assert/strict";
import { parseTurnstileResult } from "./turnstile";

assert.equal(parseTurnstileResult({ success: true }), true);
assert.equal(parseTurnstileResult({ success: false }), false);
assert.equal(parseTurnstileResult(null), false);
console.log("turnstile.test ok");
