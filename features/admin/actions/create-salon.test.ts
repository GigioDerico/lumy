import assert from "node:assert/strict";
import { createSalonWithAdmin } from "./create-salon";

assert.equal(typeof createSalonWithAdmin, "function");
