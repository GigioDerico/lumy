import assert from "node:assert/strict";

import { calculatePackageEditTotals } from "./packages-page";

const fallback = {
  duration_minutes: 150,
  original_price: 32000,
  price: 25600,
};

const totals = calculatePackageEditTotals({
  availableServices: [],
  selectedServiceIds: [2, 3, 4, 6],
  discount: 20,
  fallback,
});

assert.equal(totals.hasMissingSelectedServices, true);
assert.equal(totals.totalDuration, fallback.duration_minutes);
assert.equal(totals.originalPrice, fallback.original_price);
assert.equal(totals.finalPrice, fallback.price);
