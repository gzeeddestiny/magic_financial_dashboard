import test from "node:test";
import assert from "node:assert/strict";
import {
  accountingDocumentCanEnterStatus,
  accountingDocumentIssues,
  accountingRoleForEmail,
  complianceCanEnterStatus,
  complianceIssues,
  computeAccountingSummary,
  legacyExpenseId,
  newExpenseId,
  thirdBusinessDayOfNextMonth,
} from "./accounting";
import type { AccountingCompliance, AccountingDocument } from "@/types";

function document(overrides: Partial<AccountingDocument> = {}): AccountingDocument {
  return {
    accountingKey: "IN-BL-001", direction: "IN", sourceType: "BL", sourceId: "BL-001", sourceRow: 2,
    accountingPeriod: "2026-07", transactionDate: "2026-07-10", paymentDate: "2026-07-10", taxPointDate: "2026-07-10",
    counterpartyName: "Customer", taxId: "0105555555555", branch: "สำนักงานใหญ่", counterpartyType: "JURISTIC",
    project: "Project A", description: "Service", taxBase: 10_000, vatAmount: 700, grossAmount: 10_700,
    whtForm: "PND53", whtRate: 3, whtAmount: 300, netCash: 10_400,
    taxDocumentType: "RECEIPT_TAX_INVOICE", taxDocumentAction: "ISSUE", taxDocumentStatus: "SENT",
    taxDocumentNo: "RE-001", taxDocumentDate: "2026-07-10", taxDocumentUrl: "/api/accounting/files/tax-document-001",
    whtAction: "RECEIVE", whtStatus: "VERIFIED", whtCertificateNo: "WHT-001", whtCertificateDate: "2026-07-10",
    whtCertificateUrl: "/api/accounting/files/wht-document-001", paymentProofUrl: "/api/accounting/files/payment-proof-001",
    vatCreditEligible: "NOT_APPLICABLE", magicIdentityVerified: true, foreignTaxReview: false,
    responsibleEmail: "finance@example.com", internalCutoff: "2026-08-05", submittedAt: "2026-08-01T00:00:00Z",
    reviewStatus: "SUBMITTED", reviewedAt: "", reviewedBy: "", notes: "", retentionUntil: "2031-12-31", updatedAt: "2026-07-10T00:00:00Z",
    ...overrides,
  };
}

function compliance(overrides: Partial<AccountingCompliance> = {}): AccountingCompliance {
  return {
    complianceKey: "2026-07:PP30", period: "2026-07", obligation: "PP30", applicability: "REQUIRED",
    internalDueDate: "2026-08-05", legalDueDate: "2026-08-23", dueSourceUrl: "https://www.rd.go.th/62348.html",
    status: "PREPARING", responsibleEmail: "finance@example.com", submittedAt: "", filedAt: "", paidAt: "", evidenceUrl: "",
    confirmedBy: "accountant@example.com", confirmedAt: "2026-08-01T00:00:00Z", notes: "", updatedAt: "2026-08-01T00:00:00Z",
    ...overrides,
  };
}

test("Expense ID is stable after it has been assigned", () => {
  assert.match(newExpenseId("2026-07-10", "12345678-1234-1234-1234-123456789abc"), /^EXP-20260710-/);
  assert.equal(legacyExpenseId(2, ["2026-07-10", "P", "Media", "100", "x", ""]), legacyExpenseId(2, ["2026-07-10", "P", "Media", "100", "x", ""]));
});

test("roles are explicit and local development remains usable", () => {
  const env = { FINANCE_EMAILS: "finance@example.com", ACCOUNTANT_EMAILS: "books@example.com" };
  assert.equal(accountingRoleForEmail("finance@example.com", env, "production"), "finance");
  assert.equal(accountingRoleForEmail("books@example.com", env, "production"), "accountant");
  assert.equal(accountingRoleForEmail("other@example.com", env, "production"), null);
  assert.equal(accountingRoleForEmail("local-dev@localhost", {}, "development"), "finance");
});

test("internal cutoff is the third business day and supports holiday override", () => {
  assert.equal(thirdBusinessDayOfNextMonth("2026-07"), "2026-08-05");
  assert.equal(thirdBusinessDayOfNextMonth("2026-07", ["2026-08-04"]), "2026-08-06");
});

test("IN arithmetic 10,000 + 700 - 300 = 10,400 passes", () => {
  assert.deepEqual(accountingDocumentIssues(document(), new Date("2026-08-01T00:00:00Z")), []);
});

test("receipt sent while WHT is missing remains incomplete", () => {
  const row = document({ whtStatus: "REQUESTED", whtCertificateNo: "", whtCertificateDate: "", whtCertificateUrl: "", reviewStatus: "READY_TO_SUBMIT" });
  assert.ok(accountingDocumentIssues(row, new Date("2026-08-01T00:00:00Z")).some((issue) => issue.code === "missing_wht"));
  assert.equal(accountingDocumentCanEnterStatus(row, "READY_TO_SUBMIT", "finance"), false);
});

test("OUT cannot claim input VAT until invoice and MAGIC identity are verified", () => {
  const row = document({ direction: "OUT", taxDocumentAction: "RECEIVE", taxDocumentStatus: "RECEIVED", vatCreditEligible: "YES", magicIdentityVerified: false });
  assert.ok(accountingDocumentIssues(row).some((issue) => issue.code === "unverified_input_vat"));
});

test("Thai Tax ID and amount equations are audited", () => {
  const issues = accountingDocumentIssues(document({ taxId: "123", grossAmount: 10_701, netCash: 10_399 }));
  assert.ok(issues.some((issue) => issue.code === "invalid_tax_id"));
  assert.ok(issues.some((issue) => issue.code === "gross_mismatch"));
  assert.ok(issues.some((issue) => issue.code === "net_cash_mismatch"));
});

test("foreign review blocks close and WHT is never inferred", () => {
  const row = document({ counterpartyType: "FOREIGN", foreignTaxReview: true, reviewStatus: "CLOSED", reviewedAt: "2026-08-01T00:00:00Z", reviewedBy: "books@example.com" });
  assert.ok(accountingDocumentIssues(row).some((issue) => issue.code === "foreign_tax_review"));
  assert.equal(accountingDocumentCanEnterStatus(row, "CLOSED", "accountant"), false);
});

test("only accountant can close or accept a documented exception", () => {
  const closed = document({ reviewStatus: "CLOSED", reviewedAt: "2026-08-01T00:00:00Z", reviewedBy: "books@example.com" });
  assert.equal(accountingDocumentCanEnterStatus(closed, "CLOSED", "finance"), false);
  assert.equal(accountingDocumentCanEnterStatus(closed, "CLOSED", "accountant"), true);
  const exception = document({ reviewStatus: "ACCEPTED_EXCEPTION", notes: "เอกสารสูญหายและผู้บริหารอนุมัติ", reviewedAt: "2026-08-01T00:00:00Z", reviewedBy: "books@example.com" });
  assert.equal(accountingDocumentCanEnterStatus(exception, "ACCEPTED_EXCEPTION", "accountant"), true);
  assert.equal(accountingDocumentCanEnterStatus({ ...exception, notes: "" }, "ACCEPTED_EXCEPTION", "accountant"), false);
});

test("filed compliance requires filed date and evidence", () => {
  assert.equal(complianceCanEnterStatus(compliance({ status: "FILED" }), "FILED", "finance"), false);
  const filed = compliance({ status: "FILED", filedAt: "2026-08-10T00:00:00Z", evidenceUrl: "/api/accounting/files/filing-evidence-001" });
  assert.equal(complianceCanEnterStatus(filed, "FILED", "finance"), true);
});

test("DOC_CUTOFF is internal and does not pretend to have a legal due date", () => {
  const row = compliance({ obligation: "DOC_CUTOFF", legalDueDate: "", dueSourceUrl: "", confirmedBy: "", confirmedAt: "" });
  assert.deepEqual(complianceIssues(row, new Date("2026-08-01T00:00:00Z")), []);
});

test("summary counts missing documents, WHT, foreign review and overdue compliance", () => {
  const incomplete = document({ reviewStatus: "NEEDS_REVIEW", paymentProofUrl: "", whtStatus: "REQUESTED", whtCertificateUrl: "", foreignTaxReview: true });
  const late = compliance({ status: "PREPARING", legalDueDate: "2026-07-23" });
  const summary = computeAccountingSummary([incomplete], [late], new Date("2026-08-01T00:00:00Z"));
  assert.equal(summary.missingDocuments, 1);
  assert.equal(summary.pendingWhtCertificates, 1);
  assert.equal(summary.foreignTaxReviews, 1);
  assert.equal(summary.overdueCompliance, 1);
});
