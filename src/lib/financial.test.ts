import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFinancialSnapshot,
  computeBudgetVsActual,
  computeKpis,
  computeProjects,
  normalizeExpenseCategory,
  parseDateStrict,
  type RawFinancialData,
} from "./financial";

function raw(overrides: Partial<RawFinancialData> = {}): RawFinancialData {
  return { income: [], expenses: [], bl: [], blStatus: [], cash: [], budget: [], fixedCosts: [], projects: [], ...overrides };
}

function income({ date = "2026-01-10", project = "P1", preVat = "100", gross = "107", status = "เก็บเงินแล้ว", bl = "BL1", remark = "" } = {}) {
  const row = Array(20).fill("");
  row[1] = date; row[3] = "Client"; row[4] = project; row[11] = preVat; row[13] = gross; row[14] = bl; row[17] = status; row[19] = remark;
  return row;
}

function bl({ number = "BL1", project = "P1", gross = "107", due = "2026-01-31", remark = "" } = {}) {
  const row = Array(16).fill("");
  row[1] = number; row[3] = "2026-01-01"; row[4] = "Client"; row[5] = project; row[7] = due; row[9] = "100"; row[11] = gross; row[12] = remark;
  return row;
}

test("status mapping separates billed and collected and excludes drafts", () => {
  const snapshot = buildFinancialSnapshot(raw({ income: [
    income({ preVat: "100", status: "เก็บเงินแล้ว" }),
    income({ preVat: "200", status: "เปิดใบเสร็จแล้ว" }),
    income({ preVat: "300", status: "รอเก็บเงิน" }),
    income({ preVat: "400", status: "รอดำเนินการ" }),
    income({ preVat: "500", status: "ยกเลิก" }),
  ] }), new Date("2026-02-01"));
  const kpi = computeKpis(snapshot, { from: "2026-01", to: "2026-01" });
  assert.equal(kpi.billedRevenue, 600);
  assert.equal(kpi.collectedRevenue, 300);
});

test("draft credit note does not change revenue or BL collection", () => {
  const snapshot = buildFinancialSnapshot(raw({ bl: [bl()], income: [income({ preVat: "-35", gross: "-37.45", status: "รอดำเนินการ", bl: "BL1" })] }), new Date("2026-02-01"));
  const kpi = computeKpis(snapshot, { from: "2026-01", to: "2026-01" });
  assert.equal(kpi.billedRevenue, 0);
  assert.equal(snapshot.receivables[0].outstandingAmount, 107);
});

test("A/R reconciles exact BL gross and ignores installment remarks", () => {
  const snapshot = buildFinancialSnapshot(raw({ bl: [bl({ gross: "1070", remark: "งวด 1 500 งวด 2 570" })], income: [income({ gross: "535", preVat: "500", bl: "BL1", remark: "ข้อความใดก็ได้" })] }), new Date("2026-02-01"));
  assert.equal(snapshot.receivables.length, 1);
  assert.equal(snapshot.receivables[0].outstandingAmount, 535);
});

test("waiting income missing BL remains in unknown-due A/R", () => {
  const snapshot = buildFinancialSnapshot(raw({ income: [income({ status: "รอเก็บเงิน", bl: "MISSING", gross: "214" })] }), new Date("2026-02-01"));
  assert.equal(snapshot.receivables[0].source, "missing_bl");
  assert.equal(snapshot.receivables[0].dueDateISO, null);
  assert.equal(snapshot.receivables[0].outstandingAmount, 214);
});

test("manual Paid override requires same BL and matching gross", () => {
  const mismatch = buildFinancialSnapshot(raw({ bl: [bl()], blStatus: [["BL1", "1", "Paid", "FALSE", "", "", "", "", "100"]] }));
  assert.equal(mismatch.receivables[0].outstandingAmount, 107);
  const match = buildFinancialSnapshot(raw({ bl: [bl()], blStatus: [["BL1", "1", "Paid", "FALSE", "", "", "", "", "107"]] }));
  assert.equal(match.receivables[0].outstandingAmount, 0);
});

test("budget aliases normalize and three months multiply monthly budget", () => {
  assert.equal(normalizeExpenseCategory("Office & Admin"), "Office");
  assert.equal(normalizeExpenseCategory("Media Buying"), "Media");
  assert.equal(normalizeExpenseCategory("Software Subscriptions"), "Software");
  const snapshot = buildFinancialSnapshot(raw({ budget: [["Office & Admin", "Admin", "1000"]] }));
  assert.equal(computeBudgetVsActual(snapshot, { from: "2026-01", to: "2026-03" })[0].budget, 3000);
});

test("strict dates reject ranges and stale cash is warned", () => {
  assert.equal(parseDateStrict("11-14 Jan 2026"), null);
  const snapshot = buildFinancialSnapshot(raw({ cash: [["2026-03-31", "598990"]] }), new Date("2026-07-29"));
  assert.ok(snapshot.health.issues.some((issue) => issue.code === "stale_cash"));
});

test("unallocated expenses count for company but not project margin", () => {
  const snapshot = buildFinancialSnapshot(raw({
    income: [income()],
    expenses: [["2026-01-15", "", "Office", "20", "admin", ""]],
    projects: [["P1", "Client", "Active", "100"]],
  }), new Date("2026-02-01"));
  assert.equal(computeKpis(snapshot, { from: "2026-01", to: "2026-01" }).totalExpenses, 20);
  const project = computeProjects(snapshot, { from: "2026-01", to: "2026-01" }).find((row) => row.projectName === "P1");
  assert.equal(project?.margin, null);
  assert.equal(project?.status, "unverified");
});
