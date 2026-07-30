import test from "node:test";
import assert from "node:assert/strict";
import { accountingReminderItems } from "./accounting-notifications";
import type { AccountingCompliance, AccountingDocument } from "@/types";

const baseDocument: AccountingDocument = {
  accountingKey: "OUT-EXP-1", direction: "OUT", sourceType: "EXPENSE", sourceId: "EXP-1", sourceRow: 2,
  accountingPeriod: "2026-07", transactionDate: "2026-07-20", paymentDate: "2026-07-20", taxPointDate: "",
  counterpartyName: "Vendor", taxId: "", branch: "", counterpartyType: "UNKNOWN", project: "P", description: "Expense",
  taxBase: 100, vatAmount: 0, grossAmount: 100, whtForm: "REVIEW", whtRate: null, whtAmount: 0, netCash: 100,
  taxDocumentType: "NONE", taxDocumentAction: "RECEIVE", taxDocumentStatus: "PENDING", taxDocumentNo: "", taxDocumentDate: "", taxDocumentUrl: "",
  whtAction: "REVIEW", whtStatus: "REVIEW", whtCertificateNo: "", whtCertificateDate: "", whtCertificateUrl: "",
  paymentProofUrl: "", vatCreditEligible: "REVIEW", magicIdentityVerified: false, foreignTaxReview: false,
  responsibleEmail: "finance@example.com", internalCutoff: "2026-08-05", submittedAt: "", reviewStatus: "NEEDS_REVIEW",
  reviewedAt: "", reviewedBy: "", notes: "", retentionUntil: "2031-12-31", updatedAt: "",
};

const noCompliance: AccountingCompliance[] = [];

test("accounting digest is due at T-3, T-1, due date and every overdue day", () => {
  assert.equal(accountingReminderItems([baseDocument], noCompliance, new Date("2026-08-02T00:00:00Z")).length, 1);
  assert.equal(accountingReminderItems([baseDocument], noCompliance, new Date("2026-08-03T00:00:00Z")).length, 0);
  assert.equal(accountingReminderItems([baseDocument], noCompliance, new Date("2026-08-04T00:00:00Z")).length, 1);
  assert.equal(accountingReminderItems([baseDocument], noCompliance, new Date("2026-08-05T00:00:00Z")).length, 1);
  assert.equal(accountingReminderItems([baseDocument], noCompliance, new Date("2026-08-06T00:00:00Z"))[0]?.overdue, true);
});

test("closed and accepted-exception documents do not notify", () => {
  assert.equal(accountingReminderItems([{ ...baseDocument, reviewStatus: "CLOSED" }], noCompliance, new Date("2026-08-06T00:00:00Z")).length, 0);
  assert.equal(accountingReminderItems([{ ...baseDocument, reviewStatus: "ACCEPTED_EXCEPTION", notes: "approved", reviewedAt: "2026-08-01T00:00:00Z", reviewedBy: "books@example.com" }], noCompliance, new Date("2026-08-06T00:00:00Z")).length, 0);
});
