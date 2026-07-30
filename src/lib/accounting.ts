import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type {
  AccountingCompliance,
  AccountingDocument,
  AccountingReviewStatus,
  AccountingRole,
  AccountingSummary,
  ComplianceStatus,
} from "@/types";

type Environment = Record<string, string | undefined>;

export interface AccountingIssue {
  code: string;
  severity: "warning" | "critical";
  message: string;
}

function emailSet(value: string | undefined) {
  return new Set((value || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
}

export function accountingRoleForEmail(
  email: string | null | undefined,
  env: Environment = process.env,
  nodeEnv = env.NODE_ENV,
): AccountingRole | null {
  if (!email) return null;
  const normalized = email.toLowerCase();
  if (nodeEnv === "development" && normalized === "local-dev@localhost") return "finance";
  if (emailSet(env.FINANCE_EMAILS).has(normalized)) return "finance";
  if (emailSet(env.ACCOUNTANT_EMAILS).has(normalized)) return "accountant";
  return null;
}

export const accountingDocumentMimeTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_ACCOUNTING_DOCUMENT_BYTES = 4 * 1024 * 1024;

export function isAccountingDocumentMimeType(value: string) {
  return accountingDocumentMimeTypes.some((mime) => mime === value);
}

export function isIsoAccountingDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isThaiTaxId(value: string) {
  return /^\d{13}$/.test(value.trim());
}

export function newExpenseId(date: string, uuid = randomUUID()) {
  return `EXP-${date.replaceAll("-", "")}-${uuid.replaceAll("-", "").slice(0, 10).toUpperCase()}`;
}

export function legacyExpenseId(row: number, values: readonly string[]) {
  const date = (values[0] || "LEGACY").replaceAll(/[^0-9]/g, "").slice(0, 8) || "LEGACY";
  const hash = createHash("sha256").update(`${row}|${values.join("|")}`).digest("hex").slice(0, 10).toUpperCase();
  return `EXP-${date}-${hash}`;
}

export function bangkokIsoDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function previousAccountingPeriod(date = new Date()) {
  const [year, month] = bangkokIsoDate(date).slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

function dateAt(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function thirdBusinessDayOfNextMonth(period: string, holidays: string[] = []) {
  const match = period.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match) throw new Error("period ต้องเป็น YYYY-MM");
  const holidaySet = new Set(holidays);
  const cursor = new Date(Date.UTC(Number(match[1]), Number(match[2]), 1));
  let businessDays = 0;
  while (businessDays < 3) {
    const iso = cursor.toISOString().slice(0, 10);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6 && !holidaySet.has(iso)) businessDays += 1;
    if (businessDays < 3) cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return cursor.toISOString().slice(0, 10);
}

export function accountingSchedule(period: string, holidays: string[] = []) {
  const cutoff = thirdBusinessDayOfNextMonth(period, holidays);
  const due = new Date(`${cutoff}T00:00:00Z`);
  const year = due.getUTCFullYear();
  const month = due.getUTCMonth() + 1;
  return {
    internalCutoff: cutoff,
    whtOnlineTarget: dateAt(year, month, 15),
    vatOnlineTarget: dateAt(year, month, 23),
    socialSecurityTarget: dateAt(year, month, 15),
  };
}

export function retentionUntil(accountingPeriod: string) {
  const year = Number(accountingPeriod.slice(0, 4));
  return Number.isInteger(year) ? `${year + 5}-12-31` : "";
}

function moneyDifference(left: number, right: number) {
  return Math.round((left - right) * 100) / 100;
}

function taxDocumentComplete(row: AccountingDocument) {
  if (row.taxDocumentAction === "NOT_REQUIRED") return row.taxDocumentStatus === "NOT_REQUIRED";
  if (!row.taxDocumentNo || !row.taxDocumentDate || !row.taxDocumentUrl) return false;
  return row.direction === "IN"
    ? ["SENT", "VERIFIED"].includes(row.taxDocumentStatus)
    : ["RECEIVED", "VERIFIED"].includes(row.taxDocumentStatus);
}

function whtComplete(row: AccountingDocument) {
  if (row.whtAction === "NOT_REQUIRED") return row.whtStatus === "NOT_REQUIRED" && row.whtForm === "NONE" && row.whtAmount === 0 && (row.whtRate === null || row.whtRate === 0);
  if (row.whtAction === "REVIEW" || row.whtStatus === "REVIEW") return false;
  if (row.whtAmount <= 0 || !row.whtRate || ["NONE", "REVIEW"].includes(row.whtForm)) return false;
  if (!row.whtCertificateNo || !row.whtCertificateDate || !row.whtCertificateUrl) return false;
  return row.direction === "IN"
    ? ["RECEIVED", "VERIFIED"].includes(row.whtStatus)
    : ["SENT", "VERIFIED"].includes(row.whtStatus);
}

export function accountingDocumentIssues(row: AccountingDocument, today = new Date()): AccountingIssue[] {
  if (row.reviewStatus === "ACCEPTED_EXCEPTION") {
    return row.notes && row.reviewedAt && row.reviewedBy
      ? []
      : [{ code: "invalid_exception", severity: "critical", message: "ข้อยกเว้นต้องมีเหตุผล ผู้ตรวจ และเวลาอนุมัติ" }];
  }
  const issues: AccountingIssue[] = [];
  const paid = Boolean(row.paymentDate || row.netCash > 0);
  if (!row.accountingKey || !row.sourceId) issues.push({ code: "missing_source", severity: "critical", message: "ไม่พบ key เชื่อมรายการต้นทาง" });
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.accountingPeriod)) issues.push({ code: "invalid_period", severity: "critical", message: "งวดบัญชีต้องเป็น YYYY-MM" });
  if (!isIsoAccountingDate(row.transactionDate)) issues.push({ code: "invalid_transaction_date", severity: "critical", message: "วันที่รายการไม่ถูกต้อง" });
  if (!isIsoAccountingDate(row.internalCutoff)) issues.push({ code: "invalid_internal_cutoff", severity: "critical", message: "วันตัดรอบภายในไม่ถูกต้อง" });
  if (row.paymentDate && !isIsoAccountingDate(row.paymentDate)) issues.push({ code: "invalid_payment_date", severity: "critical", message: "วันที่รับ/จ่ายไม่ถูกต้อง" });
  if (row.taxPointDate && !isIsoAccountingDate(row.taxPointDate)) issues.push({ code: "invalid_tax_point", severity: "critical", message: "วันที่เกิดภาษีไม่ถูกต้อง" });
  if (row.taxId && row.counterpartyType !== "FOREIGN" && !isThaiTaxId(row.taxId)) issues.push({ code: "invalid_tax_id", severity: "critical", message: "เลขผู้เสียภาษีไทยต้องมี 13 หลัก" });
  if (!row.counterpartyName) issues.push({ code: "missing_counterparty", severity: "critical", message: "ยังไม่ระบุชื่อคู่ค้า" });
  if (["JURISTIC", "INDIVIDUAL"].includes(row.counterpartyType) && !row.taxId) issues.push({ code: "missing_tax_id", severity: "critical", message: "ยังไม่ระบุเลขผู้เสียภาษีคู่ค้า" });
  if (row.counterpartyType === "JURISTIC" && !row.branch) issues.push({ code: "missing_branch", severity: "critical", message: "ยังไม่ระบุสำนักงานใหญ่/สาขา" });
  if (!row.project) issues.push({ code: "missing_project", severity: "critical", message: "ยังไม่ระบุโปรเจกต์หรือส่วนกลาง" });
  if (row.grossAmount <= 0) issues.push({ code: "invalid_gross", severity: "critical", message: "ยอด Gross ต้องมากกว่า 0" });
  if (row.grossAmount > 0 && Math.abs(moneyDifference(row.grossAmount, row.taxBase + row.vatAmount)) > 0.01) issues.push({ code: "gross_mismatch", severity: "critical", message: "Gross ต้องเท่ากับฐานภาษี + VAT" });
  if (paid && Math.abs(moneyDifference(row.netCash, row.grossAmount - row.whtAmount)) > 0.01) issues.push({ code: "net_cash_mismatch", severity: "critical", message: "ยอดเงินสุทธิต้องเท่ากับ Gross - WHT" });
  if (row.whtRate !== null && row.whtRate > 0 && row.taxBase > 0 && Math.abs(moneyDifference(row.whtAmount, row.taxBase * row.whtRate / 100)) > 0.01) issues.push({ code: "wht_mismatch", severity: "critical", message: "ยอด WHT ไม่ตรงฐานและอัตราที่บัญชียืนยัน" });
  if (paid && !row.paymentProofUrl) issues.push({ code: "missing_payment_proof", severity: "critical", message: "ยังไม่มีหลักฐานรับ/จ่ายเงิน" });
  if (paid && !taxDocumentComplete(row)) issues.push({ code: "missing_tax_document", severity: "critical", message: row.direction === "IN" ? "ยังออกหรือส่งใบเสร็จ/ใบกำกับภาษีไม่ครบ" : "ยังรับหรือตรวจเอกสารผู้ขายไม่ครบ" });
  if (!whtComplete(row)) issues.push({ code: row.whtAction === "REVIEW" ? "wht_review" : "missing_wht", severity: paid && row.whtAction !== "REVIEW" ? "critical" : "warning", message: row.whtAction === "REVIEW" ? "รอบัญชียืนยันแบบและอัตรา WHT" : "เอกสาร WHT ยังไม่ครบ" });
  if (row.vatCreditEligible === "YES") {
    if (row.direction !== "OUT" || !["TAX_INVOICE", "RECEIPT_TAX_INVOICE"].includes(row.taxDocumentType) || row.taxDocumentStatus !== "VERIFIED" || !row.magicIdentityVerified) {
      issues.push({ code: "unverified_input_vat", severity: "critical", message: "ห้ามใช้ภาษีซื้อก่อนตรวจใบกำกับภาษีและข้อมูล MAGIC ครบ" });
    }
  } else if (row.direction === "OUT" && row.vatAmount > 0 && row.vatCreditEligible === "REVIEW") {
    issues.push({ code: "input_vat_review", severity: "warning", message: "VAT รายการนี้ยังรอตรวจสิทธิภาษีซื้อ" });
  }
  if (row.foreignTaxReview && ["CLOSED"].includes(row.reviewStatus)) issues.push({ code: "foreign_tax_review", severity: "critical", message: "รายการต่างประเทศยังปิดไม่ได้จนบัญชียืนยัน" });
  if (row.taxPointDate && row.taxDocumentDate && row.taxDocumentDate > row.taxPointDate) issues.push({ code: "late_tax_document", severity: "critical", message: "วันที่เอกสารภาษีช้ากว่าวันเกิดภาษี" });
  const todayIso = bangkokIsoDate(today);
  if (row.internalCutoff && row.internalCutoff < todayIso && ["NEW", "NEEDS_REVIEW", "NEEDS_FIX"].includes(row.reviewStatus)) issues.push({ code: "document_cutoff_overdue", severity: "critical", message: "เลยวันส่งเอกสารภายใน" });
  return issues;
}

export function accountingDocumentCanEnterStatus(row: AccountingDocument, status: AccountingReviewStatus, role: AccountingRole) {
  if (["CLOSED", "ACCEPTED_EXCEPTION"].includes(status) && role !== "accountant") return false;
  if (status === "ACCEPTED_EXCEPTION") return Boolean(row.notes && row.reviewedAt && row.reviewedBy);
  if (["READY_TO_SUBMIT", "SUBMITTED", "CLOSED"].includes(status) && accountingDocumentIssues({ ...row, reviewStatus: status }).some((issue) => issue.severity === "critical")) return false;
  if (["SUBMITTED", "CLOSED"].includes(status) && !row.submittedAt) return false;
  if (status === "CLOSED" && (!row.reviewedAt || !row.reviewedBy)) return false;
  return true;
}

export function complianceIssues(row: AccountingCompliance, today = new Date()): AccountingIssue[] {
  if (row.applicability === "NOT_REQUIRED" || row.status === "NOT_REQUIRED") return [];
  const issues: AccountingIssue[] = [];
  if (!row.internalDueDate || !isIsoAccountingDate(row.internalDueDate)) issues.push({ code: "invalid_internal_due", severity: "critical", message: "วันส่งภายในไม่ถูกต้อง" });
  if (row.obligation !== "DOC_CUTOFF" && (!row.legalDueDate || !isIsoAccountingDate(row.legalDueDate) || !row.dueSourceUrl)) issues.push({ code: "unconfirmed_legal_due", severity: "critical", message: "ต้องมีวันกฎหมายและ URL แหล่งทางการ" });
  if (row.obligation !== "DOC_CUTOFF" && (!row.confirmedBy || !row.confirmedAt)) issues.push({ code: "deadline_not_confirmed", severity: "warning", message: "วันกฎหมายยังไม่ได้รับการยืนยันจากบัญชี" });
  if (["FILED", "PAID", "VERIFIED"].includes(row.status) && (!row.filedAt || !row.evidenceUrl)) issues.push({ code: "missing_filing_evidence", severity: "critical", message: "สถานะยื่นแล้วต้องมีวันที่และหลักฐาน" });
  if (row.status === "PAID" && !row.paidAt) issues.push({ code: "missing_paid_date", severity: "critical", message: "สถานะชำระแล้วต้องมีวันที่ชำระ" });
  const settled = ["FILED", "PAID", "VERIFIED", "NOT_REQUIRED"].includes(row.status);
  if (!settled && row.legalDueDate && row.legalDueDate < bangkokIsoDate(today)) issues.push({ code: "compliance_overdue", severity: "critical", message: "เลยกำหนดยื่น/ชำระ" });
  return issues;
}

export function complianceCanEnterStatus(row: AccountingCompliance, status: ComplianceStatus, role: AccountingRole) {
  if (status === "NOT_REQUIRED") return row.applicability === "NOT_REQUIRED" || role === "accountant";
  if (status === "VERIFIED" && role !== "accountant") return false;
  return !complianceIssues({ ...row, status }).some((issue) => issue.severity === "critical");
}

export function computeAccountingSummary(documents: AccountingDocument[], compliance: AccountingCompliance[], today = new Date()): AccountingSummary {
  const active = documents.filter((row) => !["CLOSED", "ACCEPTED_EXCEPTION"].includes(row.reviewStatus));
  const allIssues = documents.flatMap((row) => accountingDocumentIssues(row, today));
  const complianceAll = compliance.flatMap((row) => complianceIssues(row, today));
  const todayIso = bangkokIsoDate(today);
  const soon = new Date(`${todayIso}T00:00:00Z`); soon.setUTCDate(soon.getUTCDate() + 7);
  const soonIso = soon.toISOString().slice(0, 10);
  return {
    missingDocuments: active.filter((row) => accountingDocumentIssues(row, today).some((issue) => ["missing_payment_proof", "missing_tax_document"].includes(issue.code))).length,
    pendingWhtCertificates: active.filter((row) => !whtComplete(row)).length,
    pendingWhtAmount: active.filter((row) => !whtComplete(row)).reduce((sum, row) => sum + row.whtAmount, 0),
    readyToSubmit: documents.filter((row) => row.reviewStatus === "READY_TO_SUBMIT").length,
    overdueDocuments: allIssues.filter((issue) => issue.code === "document_cutoff_overdue").length,
    unverifiedInputVat: allIssues.filter((issue) => ["unverified_input_vat", "input_vat_review"].includes(issue.code)).length,
    foreignTaxReviews: active.filter((row) => row.foreignTaxReview).length,
    complianceDueSoon: compliance.filter((row) => row.legalDueDate >= todayIso && row.legalDueDate <= soonIso && !["FILED", "PAID", "VERIFIED", "NOT_REQUIRED"].includes(row.status)).length,
    overdueCompliance: complianceAll.filter((issue) => issue.code === "compliance_overdue").length,
    criticalIssues: [...allIssues, ...complianceAll].filter((issue) => issue.severity === "critical").length,
    asOf: today.toISOString(),
  };
}

const optionalDate = z.string().trim().refine((value) => !value || isIsoAccountingDate(value), "วันที่ต้องเป็น YYYY-MM-DD");
const requiredDate = z.string().trim().refine(isIsoAccountingDate, "วันที่ต้องเป็น YYYY-MM-DD");
const optionalDateTime = z.string().trim().max(35).refine((value) => !value || Number.isFinite(Date.parse(value)), "วันเวลาไม่ถูกต้อง");
const optionalUrl = z.string().trim().max(500).refine((value) => !value || URL.canParse(value, "https://dashboard.invalid"), "URL ไม่ถูกต้อง");

export const accountingDocumentUpdateSchema = z.object({
  accountingKey: z.string().trim().min(1).max(120),
  accountingPeriod: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  transactionDate: requiredDate,
  paymentDate: optionalDate,
  taxPointDate: optionalDate,
  counterpartyName: z.string().trim().max(200),
  taxId: z.string().trim().max(20),
  branch: z.string().trim().max(100),
  counterpartyType: z.enum(["JURISTIC", "INDIVIDUAL", "FOREIGN", "GOVERNMENT", "UNKNOWN"]),
  project: z.string().trim().max(250),
  description: z.string().trim().max(500),
  taxBase: z.coerce.number().finite().min(0),
  vatAmount: z.coerce.number().finite().min(0),
  grossAmount: z.coerce.number().finite().min(0),
  whtForm: z.enum(["NONE", "PND1", "PND3", "PND53", "PND54", "REVIEW"]),
  whtRate: z.preprocess((value) => value === "" ? null : value, z.coerce.number().finite().min(0).max(100).nullable()),
  whtAmount: z.coerce.number().finite().min(0),
  netCash: z.coerce.number().finite().min(0),
  taxDocumentType: z.enum(["RECEIPT_TAX_INVOICE", "TAX_INVOICE", "RECEIPT", "INVOICE", "OTHER", "NONE"]),
  taxDocumentAction: z.enum(["ISSUE", "RECEIVE", "NOT_REQUIRED"]),
  taxDocumentStatus: z.enum(["PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED"]),
  taxDocumentNo: z.string().trim().max(100),
  taxDocumentDate: optionalDate,
  whtAction: z.enum(["ISSUE", "RECEIVE", "NOT_REQUIRED", "REVIEW"]),
  whtStatus: z.enum(["PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED", "REVIEW"]),
  whtCertificateNo: z.string().trim().max(100),
  whtCertificateDate: optionalDate,
  vatCreditEligible: z.enum(["YES", "NO", "REVIEW", "NOT_APPLICABLE"]),
  magicIdentityVerified: z.boolean(),
  foreignTaxReview: z.boolean(),
  responsibleEmail: z.string().trim().email().or(z.literal("")),
  internalCutoff: requiredDate,
  submittedAt: optionalDateTime,
  reviewStatus: z.enum(["NEW", "NEEDS_REVIEW", "READY_TO_SUBMIT", "SUBMITTED", "NEEDS_FIX", "CLOSED", "ACCEPTED_EXCEPTION"]),
  notes: z.string().trim().max(1000),
});

export const complianceUpdateSchema = z.object({
  complianceKey: z.string().trim().min(1).max(120),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  obligation: z.enum(["DOC_CUTOFF", "PP30", "PND1", "PND3", "PND53", "SSO", "PP36", "PND54", "OTHER"]),
  applicability: z.enum(["REQUIRED", "NOT_REQUIRED", "REVIEW"]),
  internalDueDate: requiredDate,
  legalDueDate: optionalDate,
  dueSourceUrl: z.string().trim().max(500).refine((value) => !value || URL.canParse(value), "URL ไม่ถูกต้อง"),
  status: z.enum(["NOT_STARTED", "PREPARING", "HANDED_OFF", "FILED", "PAID", "VERIFIED", "OVERDUE", "NOT_REQUIRED"]),
  responsibleEmail: z.string().trim().email().or(z.literal("")),
  submittedAt: optionalDateTime,
  filedAt: optionalDateTime,
  paidAt: optionalDateTime,
  evidenceUrl: optionalUrl,
  notes: z.string().trim().max(1000),
}).superRefine((value, context) => {
  if (value.obligation !== "DOC_CUTOFF" && (!value.legalDueDate || !value.dueSourceUrl)) {
    context.addIssue({ code: "custom", message: "รายการภาษีต้องมีวันกฎหมายและ URL แหล่งทางการ", path: ["legalDueDate"] });
  }
});
