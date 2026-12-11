import test from "node:test";
import assert from "node:assert/strict";
import { recordAccess } from "../server/access.js";

const student = { user_id: 10, academic_sv_id: 20, internship_sv_id: 30 };
for (const [role, user_id, expected] of [
  ["student", 10, "edit"],
  ["student", 11, "none"],
  ["sv_academic", 20, "read"],
  ["sv_academic", 21, "none"],
  ["sv_internship", 30, "read"],
  ["sv_internship", 31, "none"],
]) {
  test(role + " " + user_id + " has " + expected + " record access", () => {
    assert.equal(recordAccess({ role, user_id }, student), expected);
    assert.equal(
      recordAccess({ role, user_id, deactivated_at: new Date() }, student),
      "none",
    );
  });
}
