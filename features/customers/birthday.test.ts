import assert from "node:assert/strict";

import {
  formatBirthday,
  getBirthdayOccurrence,
  parseBirthdayInput,
} from "./birthday";

assert.deepEqual(parseBirthdayInput("10/05/1990"), {
  birth_day: 10,
  birth_month: 5,
  birth_year: 1990,
});

assert.deepEqual(parseBirthdayInput("25/12"), {
  birth_day: 25,
  birth_month: 12,
  birth_year: null,
});

assert.deepEqual(parseBirthdayInput("29/02"), {
  birth_day: 29,
  birth_month: 2,
  birth_year: null,
});

assert.equal(parseBirthdayInput("31/02"), null);
assert.equal(parseBirthdayInput("15/13/1990"), null);

assert.equal(formatBirthday({ birth_day: 10, birth_month: 5, birth_year: 1990 }), "10/05/1990");
assert.equal(formatBirthday({ birth_day: 25, birth_month: 12, birth_year: null }), "25/12");
assert.equal(formatBirthday({ birth_day: null, birth_month: null, birth_year: null }), null);

assert.equal(
  getBirthdayOccurrence({ birth_day: 29, birth_month: 2 }, 2025).toISOString().slice(0, 10),
  "2025-02-28"
);
assert.equal(
  getBirthdayOccurrence({ birth_day: 29, birth_month: 2 }, 2024).toISOString().slice(0, 10),
  "2024-02-29"
);

console.log("birthday ok");
