import assert from "node:assert/strict";
import {
  buildEarningsSummary,
  getMobilePeriodRange,
  parseMobileGanhosQuery,
} from "./earnings";

const fixedNow = new Date("2026-04-30T15:00:00.000Z");

assert.deepEqual(parseMobileGanhosQuery(new URLSearchParams("period=today")), {
  period: "today",
  start: null,
  end: null,
});

assert.deepEqual(parseMobileGanhosQuery(new URLSearchParams("period=custom&start=2026-04-01&end=2026-04-10")), {
  period: "custom",
  start: "2026-04-01",
  end: "2026-04-10",
});

assert.throws(
  () => parseMobileGanhosQuery(new URLSearchParams("period=custom&start=2026-04-10&end=2026-04-01")),
  /invalid_period/
);

assert.throws(
  () => parseMobileGanhosQuery(new URLSearchParams("period=custom&start=2026-02-31&end=2026-03-01")),
  /invalid_period/
);

const week = getMobilePeriodRange({ period: "week", start: null, end: null }, fixedNow);
assert.equal(week.from.toISOString(), "2026-04-27T03:00:00.000Z");
assert.equal(week.to.toISOString(), "2026-05-04T03:00:00.000Z");

const summary = buildEarningsSummary({
  commissions: [
    { amount: 1000, created_at: "2026-04-28T13:00:00.000Z", serviceName: "Corte" },
    { amount: 2500, created_at: "2026-04-28T14:00:00.000Z", serviceName: "Cor" },
  ],
  forecastItems: [
    { estimatedAmount: 1500, start_time: "2026-05-01T13:00:00.000Z", serviceName: "Escova" },
  ],
});

assert.equal(summary.realizedTotal, 3500);
assert.equal(summary.forecastTotal, 5000);
assert.equal(summary.attendances, 2);
assert.equal(summary.byDay[0]?.date, "2026-04-28");
assert.equal(summary.topServico?.name, "Corte");

console.log("earnings helpers ok");
