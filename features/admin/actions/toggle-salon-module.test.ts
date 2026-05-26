import assert from "node:assert/strict";
import { ToggleSalonModuleSchema } from "../schemas/toggle-salon-module.schema";

const valid = ToggleSalonModuleSchema.safeParse({
  salonId: "550e8400-e29b-41d4-a716-446655440000",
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
