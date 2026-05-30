import assert from "node:assert/strict";

import { buildPayClosureOptions, normalizePaymentMethod } from "./payment-options";

assert.deepEqual(
  buildPayClosureOptions({
    createExpense: true,
    registerCashOutflow: false,
    paymentMethod: "",
  }),
  {
    createExpense: true,
    registerCashOutflow: false,
    paymentMethod: null,
  }
);

assert.deepEqual(
  buildPayClosureOptions({
    createExpense: true,
    registerCashOutflow: true,
    paymentMethod: "PIX",
  }),
  {
    createExpense: true,
    registerCashOutflow: true,
    paymentMethod: "PIX",
  }
);

assert.throws(
  () =>
    buildPayClosureOptions({
      createExpense: false,
      registerCashOutflow: true,
      paymentMethod: "",
    }),
  /payment_method_required/
);

assert.equal(normalizePaymentMethod("Cartão"), "Cartão");
assert.equal(normalizePaymentMethod("Cartao"), "Cartão");

assert.throws(() => normalizePaymentMethod("Boleto"), /invalid_payment_method/);

console.log("employee payment options ok");
