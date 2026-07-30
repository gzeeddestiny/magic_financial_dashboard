import assert from "node:assert/strict";
import test from "node:test";
import { expenseSchema, isExpenseImageMimeType, toExpenseRow } from "./expenses";

const valid = {
  date: "2026-07-29",
  projectName: "MAGIC x Test",
  category: "Media" as const,
  amount: 1234.5,
  description: "ค่าโฆษณา",
};

test("creates the shared Expenses A:F row", () => {
  assert.deepEqual(toExpenseRow(expenseSchema.parse(valid), "https://drive.test/file"), [
    "2026-07-29",
    "MAGIC x Test",
    "Media",
    1234.5,
    "ค่าโฆษณา",
    "https://drive.test/file",
  ]);
});

test("rejects invalid date, category and amount", () => {
  assert.equal(expenseSchema.safeParse({ ...valid, date: "2026-02-30" }).success, false);
  assert.equal(expenseSchema.safeParse({ ...valid, category: "Ads" }).success, false);
  assert.equal(expenseSchema.safeParse({ ...valid, amount: 0 }).success, false);
});

test("accepts only supported expense image types", () => {
  assert.equal(isExpenseImageMimeType("image/jpeg"), true);
  assert.equal(isExpenseImageMimeType("application/pdf"), false);
});
