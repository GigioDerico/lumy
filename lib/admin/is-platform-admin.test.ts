import assert from "node:assert/strict";
import { isPlatformAdmin } from "./is-platform-admin";

assert.equal(typeof isPlatformAdmin, "function");
const result = isPlatformAdmin();
assert.equal(result instanceof Promise, true);
result.then((value) => {
  assert.equal(typeof value, "boolean");
});
