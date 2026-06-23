import assert from "node:assert/strict";
import { createRateLimiter } from "./rate-limit";

const rl = createRateLimiter({ limit: 2, windowMs: 1000 });
assert.equal(rl.check("k"), true);
assert.equal(rl.check("k"), true);
assert.equal(rl.check("k"), false); // estourou
assert.equal(rl.check("outro"), true); // chave diferente
console.log("rate-limit.test ok");
