import assert from "node:assert/strict";
import { buildAvatarPath, extensionFromMime, validateProfilePhoto, validateProfileUpdate } from "./profile";

assert.deepEqual(validateProfileUpdate({ name: " Ana ", phone: " (11) 99999-0000 " }), {
  name: "Ana",
  phone: "(11) 99999-0000",
});

assert.throws(() => validateProfileUpdate({ name: "", phone: "" }), /name_required/);

assert.equal(validateProfilePhoto({ size: 1_000_000, type: "image/webp" }).ok, true);
assert.deepEqual(validateProfilePhoto({ size: 3_000_000, type: "image/png" }), {
  ok: false,
  error: "file_too_large",
});
assert.deepEqual(validateProfilePhoto({ size: 1000, type: "image/gif" }), {
  ok: false,
  error: "invalid_file_type",
});
assert.deepEqual(validateProfilePhoto({ size: 0, type: "image/png" }), {
  ok: false,
  error: "invalid_file_size",
});
assert.deepEqual(validateProfilePhoto({ size: Number.POSITIVE_INFINITY, type: "image/png" }), {
  ok: false,
  error: "invalid_file_size",
});

assert.equal(extensionFromMime("image/png"), "png");
assert.throws(() => extensionFromMime("image/gif"), /invalid_file_type/);

assert.equal(
  buildAvatarPath({ salonId: "salon-a", employeeId: "emp-b", extension: "png" }),
  "salon-a/employees/emp-b/avatar.png"
);
assert.throws(
  () => buildAvatarPath({ salonId: "salon/a", employeeId: "emp-b", extension: "png" }),
  /invalid_avatar_path/
);
assert.throws(
  () => buildAvatarPath({ salonId: "salon-a", employeeId: "emp-b", extension: "" }),
  /invalid_avatar_path/
);

console.log("profile helpers ok");
