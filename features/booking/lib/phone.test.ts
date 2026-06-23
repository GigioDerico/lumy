import assert from "node:assert/strict";
import { normalizePhone, maskPhone, isValidMobile } from "./phone";

assert.equal(normalizePhone("(11) 98765-4321"), "11987654321");
assert.equal(normalizePhone("+55 11 98765-4321"), "5511987654321");
assert.equal(maskPhone("11987654321"), "(11) 98765-4321");
assert.equal(maskPhone("119876"), "(11) 9876");
assert.equal(isValidMobile("(11) 98765-4321"), true);
assert.equal(isValidMobile("(11) 8765-4321"), false); // sem 9º dígito
assert.equal(isValidMobile("1198765"), false);
console.log("phone.test ok");
