import assert from "node:assert/strict";
import { ToggleSalonModuleSchema } from "../schemas/toggle-salon-module.schema";

const valid = ToggleSalonModuleSchema.safeParse({
  salonId: "11111111-1111-1111-1111-111111111111",
  moduleKey: "pacotes",
  enabled: false,
});
assert.equal(valid.success, true);

const bad = ToggleSalonModuleSchema.safeParse({
  salonId: "not-uuid",
  moduleKey: "",
  enabled: "false",
});
assert.equal(bad.success, false);
