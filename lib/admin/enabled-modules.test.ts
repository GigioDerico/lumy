import assert from "node:assert/strict";
import {
  getEnabledModules,
  assertModuleEnabled,
  ModuleDisabledError,
} from "./enabled-modules";

assert.equal(typeof getEnabledModules, "function");
assert.equal(typeof assertModuleEnabled, "function");
assert.equal(typeof ModuleDisabledError, "function");

const err = new ModuleDisabledError("pacotes");
assert.equal(err.moduleKey, "pacotes");
assert.equal(err instanceof Error, true);
