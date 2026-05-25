import assert from "node:assert/strict";

import { rethrowNextNavigationError } from "./rethrow-next-navigation-error";

const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
  digest: "NEXT_REDIRECT;push;/dashboard;303;",
});

assert.throws(() => rethrowNextNavigationError(redirectError), redirectError);
assert.doesNotThrow(() => rethrowNextNavigationError(new Error("regular failure")));
