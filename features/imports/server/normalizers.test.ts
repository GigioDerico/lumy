import assert from "node:assert/strict";

import {
  isForbiddenTenantColumn,
  normalizeBoolean,
  normalizeEmail,
  normalizeMoney,
  normalizeNameKey,
  normalizePercent,
  normalizePhone,
  normalizeText,
  splitServiceNames,
} from "./normalizers";

assert.equal(normalizeText("  Maria  "), "Maria");
assert.equal(normalizeText(""), null);
assert.equal(normalizeText(null), null);
assert.equal(normalizeEmail(" TESTE@EMAIL.COM "), "teste@email.com");
assert.equal(normalizePhone("(11) 98888-7777"), "11988887777");
assert.equal(normalizeMoney("R$ 1.234,56"), 1234.56);
assert.equal(normalizeMoney("49.90"), 49.9);
assert.equal(normalizePercent("12,5%"), 12.5);
assert.equal(normalizeBoolean("sim", false), true);
assert.equal(normalizeBoolean("não", true), false);
assert.equal(normalizeBoolean("", true), true);
assert.equal(normalizeNameKey("  Corte Feminino  "), "corte feminino");
assert.deepEqual(splitServiceNames("Corte; Escova ;Hidratação"), ["Corte", "Escova", "Hidratação"]);
assert.equal(isForbiddenTenantColumn("salon_id"), true);
assert.equal(isForbiddenTenantColumn("salao"), true);
assert.equal(isForbiddenTenantColumn("unidade"), true);
assert.equal(isForbiddenTenantColumn("nome"), false);

console.log("normalizers ok");
