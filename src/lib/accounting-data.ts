import { randomUUID } from "node:crypto";
import { appendRow, getSheetData, updateRow } from "@/lib/google/sheets";
import {
  computeAccountingSummary,
  legacyExpenseId,
  retentionUntil,
  thirdBusinessDayOfNextMonth,
} from "@/lib/accounting";
import { loadFinancialSnapshot } from "@/lib/financial-data";
import { parseDateStrict, parseNumber, toIsoDate } from "@/lib/financial";
import type {
  AccountingActivity,
  AccountingCompliance,
  AccountingDashboardData,
  AccountingDocument,
  AccountingRole,
} from "@/types";

export const DOCUMENTS_TAB = "Accounting_Documents";
export const COMPLIANCE_TAB = "Accounting_Compliance";
export const ACTIVITY_TAB = "Accounting_Activity_Log";

export const ACCOUNTING_TAB_HEADERS = {
  [DOCUMENTS_TAB]: [
    "Accounting_Key", "Direction", "Source_Type", "Source_ID", "Source_Row",
    "Accounting_Period", "Transaction_Date", "Payment_Date", "Tax_Point_Date",
    "Counterparty_Name", "Tax_ID", "Branch", "Counterparty_Type", "Project", "Description",
    "Tax_Base", "VAT_Amount", "Gross_Amount", "WHT_Form", "WHT_Rate", "WHT_Amount", "Net_Cash",
    "Tax_Document_Type", "Tax_Document_Action", "Tax_Document_Status", "Tax_Document_No",
    "Tax_Document_Date", "Tax_Document_URL", "WHT_Action", "WHT_Status", "WHT_Cert_No",
    "WHT_Cert_Date", "WHT_Cert_URL", "Payment_Proof_URL", "VAT_Credit_Eligible",
    "MAGIC_Identity_Verified", "Foreign_Tax_Review", "Responsible_Email", "Internal_Cutoff",
    "Submitted_At", "Review_Status", "Reviewed_At", "Reviewed_By", "Notes", "Retention_Until", "Updated_At",
  ],
  [COMPLIANCE_TAB]: [
    "Compliance_Key", "Period", "Obligation", "Applicability", "Internal_Due_Date", "Legal_Due_Date",
    "Due_Source_URL", "Status", "Responsible_Email", "Submitted_At", "Filed_At", "Paid_At",
    "Evidence_URL", "Confirmed_By", "Confirmed_At", "Notes", "Updated_At",
  ],
  [ACTIVITY_TAB]: [
    "Event_ID", "Entity_Type", "Entity_ID", "Action", "From_Status", "To_Status", "Actor_Email", "Created_At", "Note",
  ],
} as const;

function normalizedDate(value: string | undefined) {
  const raw = value?.trim() || "";
  return toIsoDate(parseDateStrict(raw)) || raw;
}

function bool(value: string | undefined) {
  return ["TRUE", "YES", "1"].includes((value || "").trim().toUpperCase());
}

function nullableNumber(value: string | undefined) {
  return value?.trim() ? parseNumber(value) : null;
}

function enumValue<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? value as T : fallback;
}

function ownerEmail() {
  return (process.env.FINANCE_EMAILS || "").split(",")[0]?.trim().toLowerCase() || "";
}

export function parseAccountingDocument(row: string[]): AccountingDocument {
  return {
    accountingKey: row[0] || "", direction: enumValue(row[1], ["IN", "OUT"] as const, "OUT"),
    sourceType: enumValue(row[2], ["INCOME", "BL", "EXPENSE", "MANUAL"] as const, "MANUAL"),
    sourceId: row[3] || "", sourceRow: Number(row[4]) || 0, accountingPeriod: row[5] || "",
    transactionDate: normalizedDate(row[6]), paymentDate: normalizedDate(row[7]), taxPointDate: normalizedDate(row[8]),
    counterpartyName: row[9] || "", taxId: row[10] || "", branch: row[11] || "",
    counterpartyType: enumValue(row[12], ["JURISTIC", "INDIVIDUAL", "FOREIGN", "GOVERNMENT", "UNKNOWN"] as const, "UNKNOWN"),
    project: row[13] || "", description: row[14] || "", taxBase: parseNumber(row[15]), vatAmount: parseNumber(row[16]),
    grossAmount: parseNumber(row[17]), whtForm: enumValue(row[18], ["NONE", "PND1", "PND3", "PND53", "PND54", "REVIEW"] as const, "REVIEW"),
    whtRate: nullableNumber(row[19]), whtAmount: parseNumber(row[20]), netCash: parseNumber(row[21]),
    taxDocumentType: enumValue(row[22], ["RECEIPT_TAX_INVOICE", "TAX_INVOICE", "RECEIPT", "INVOICE", "OTHER", "NONE"] as const, "NONE"),
    taxDocumentAction: enumValue(row[23], ["ISSUE", "RECEIVE", "NOT_REQUIRED"] as const, "RECEIVE"),
    taxDocumentStatus: enumValue(row[24], ["PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED"] as const, "PENDING"),
    taxDocumentNo: row[25] || "", taxDocumentDate: normalizedDate(row[26]), taxDocumentUrl: row[27] || "",
    whtAction: enumValue(row[28], ["ISSUE", "RECEIVE", "NOT_REQUIRED", "REVIEW"] as const, "REVIEW"),
    whtStatus: enumValue(row[29], ["PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED", "REVIEW"] as const, "REVIEW"),
    whtCertificateNo: row[30] || "", whtCertificateDate: normalizedDate(row[31]), whtCertificateUrl: row[32] || "",
    paymentProofUrl: row[33] || "", vatCreditEligible: enumValue(row[34], ["YES", "NO", "REVIEW", "NOT_APPLICABLE"] as const, "REVIEW"),
    magicIdentityVerified: bool(row[35]), foreignTaxReview: bool(row[36]), responsibleEmail: row[37] || "",
    internalCutoff: normalizedDate(row[38]), submittedAt: row[39] || "",
    reviewStatus: enumValue(row[40], ["NEW", "NEEDS_REVIEW", "READY_TO_SUBMIT", "SUBMITTED", "NEEDS_FIX", "CLOSED", "ACCEPTED_EXCEPTION"] as const, "NEEDS_REVIEW"),
    reviewedAt: row[41] || "", reviewedBy: row[42] || "", notes: row[43] || "", retentionUntil: normalizedDate(row[44]), updatedAt: row[45] || "",
  };
}

export function toAccountingDocumentRow(row: AccountingDocument) {
  return [
    row.accountingKey, row.direction, row.sourceType, row.sourceId, row.sourceRow, row.accountingPeriod,
    row.transactionDate, row.paymentDate, row.taxPointDate, row.counterpartyName, row.taxId, row.branch,
    row.counterpartyType, row.project, row.description, row.taxBase, row.vatAmount, row.grossAmount,
    row.whtForm, row.whtRate ?? "", row.whtAmount, row.netCash, row.taxDocumentType, row.taxDocumentAction,
    row.taxDocumentStatus, row.taxDocumentNo, row.taxDocumentDate, row.taxDocumentUrl, row.whtAction,
    row.whtStatus, row.whtCertificateNo, row.whtCertificateDate, row.whtCertificateUrl, row.paymentProofUrl,
    row.vatCreditEligible, row.magicIdentityVerified, row.foreignTaxReview, row.responsibleEmail,
    row.internalCutoff, row.submittedAt, row.reviewStatus, row.reviewedAt, row.reviewedBy, row.notes,
    row.retentionUntil, row.updatedAt,
  ];
}

export function parseAccountingCompliance(row: string[]): AccountingCompliance {
  return {
    complianceKey: row[0] || "", period: row[1] || "",
    obligation: enumValue(row[2], ["DOC_CUTOFF", "PP30", "PND1", "PND3", "PND53", "SSO", "PP36", "PND54", "OTHER"] as const, "OTHER"),
    applicability: enumValue(row[3], ["REQUIRED", "NOT_REQUIRED", "REVIEW"] as const, "REVIEW"),
    internalDueDate: normalizedDate(row[4]), legalDueDate: normalizedDate(row[5]), dueSourceUrl: row[6] || "",
    status: enumValue(row[7], ["NOT_STARTED", "PREPARING", "HANDED_OFF", "FILED", "PAID", "VERIFIED", "OVERDUE", "NOT_REQUIRED"] as const, "NOT_STARTED"),
    responsibleEmail: row[8] || "", submittedAt: row[9] || "", filedAt: row[10] || "", paidAt: row[11] || "",
    evidenceUrl: row[12] || "", confirmedBy: row[13] || "", confirmedAt: row[14] || "", notes: row[15] || "", updatedAt: row[16] || "",
  };
}

export function toAccountingComplianceRow(row: AccountingCompliance) {
  return [row.complianceKey, row.period, row.obligation, row.applicability, row.internalDueDate, row.legalDueDate,
    row.dueSourceUrl, row.status, row.responsibleEmail, row.submittedAt, row.filedAt, row.paidAt, row.evidenceUrl,
    row.confirmedBy, row.confirmedAt, row.notes, row.updatedAt];
}

export function defaultOutgoingAccountingDocument(expenseRow: number, values: string[], expenseId: string, responsibleEmail = ownerEmail()): AccountingDocument {
  const transactionDate = normalizedDate(values[0]);
  const gross = parseNumber(values[3]);
  const period = /^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ? transactionDate.slice(0, 7) : "";
  return {
    accountingKey: `OUT-${expenseId}`, direction: "OUT", sourceType: "EXPENSE", sourceId: expenseId, sourceRow: expenseRow,
    accountingPeriod: period, transactionDate, paymentDate: transactionDate, taxPointDate: "", counterpartyName: "", taxId: "", branch: "",
    counterpartyType: "UNKNOWN", project: values[1] || "", description: values[4] || "", taxBase: gross, vatAmount: 0,
    grossAmount: gross, whtForm: "REVIEW", whtRate: null, whtAmount: 0, netCash: gross,
    taxDocumentType: "NONE", taxDocumentAction: "RECEIVE", taxDocumentStatus: "PENDING", taxDocumentNo: "", taxDocumentDate: "", taxDocumentUrl: "",
    whtAction: "REVIEW", whtStatus: "REVIEW", whtCertificateNo: "", whtCertificateDate: "", whtCertificateUrl: "",
    paymentProofUrl: values[5] || "", vatCreditEligible: "REVIEW", magicIdentityVerified: false, foreignTaxReview: false,
    responsibleEmail, internalCutoff: period ? thirdBusinessDayOfNextMonth(period) : "", submittedAt: "", reviewStatus: "NEEDS_REVIEW",
    reviewedAt: "", reviewedBy: "", notes: "", retentionUntil: retentionUntil(period), updatedAt: new Date().toISOString(),
  };
}

export function defaultIncomingAccountingDocument(source: { blNumber: string; clientName: string; projectName: string; amountDue: number; status: string }, bl: { row: number; date: Date | null; baseAmount: number; gross: number; status: string } | undefined): AccountingDocument {
  const transactionDate = toIsoDate(bl?.date || null) || "";
  const period = /^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ? transactionDate.slice(0, 7) : "";
  const base = bl?.baseAmount || source.amountDue;
  const gross = bl?.gross || source.amountDue;
  const paid = source.status === "Paid" || ["เก็บเงินแล้ว", "เปิดใบเสร็จแล้ว"].includes(bl?.status || "");
  return {
    accountingKey: `IN-BL-${source.blNumber}`, direction: "IN", sourceType: "BL", sourceId: source.blNumber,
    sourceRow: bl?.row || 0, accountingPeriod: period, transactionDate, paymentDate: "", taxPointDate: "",
    counterpartyName: source.clientName, taxId: "", branch: "", counterpartyType: "JURISTIC", project: source.projectName,
    description: `รับเงินตาม ${source.blNumber}`, taxBase: base, vatAmount: Math.max(0, gross - base), grossAmount: gross,
    whtForm: "REVIEW", whtRate: null, whtAmount: 0, netCash: paid ? gross : 0,
    taxDocumentType: "RECEIPT_TAX_INVOICE", taxDocumentAction: "ISSUE", taxDocumentStatus: paid ? "PENDING" : "PENDING",
    taxDocumentNo: "", taxDocumentDate: "", taxDocumentUrl: "", whtAction: "REVIEW", whtStatus: "REVIEW",
    whtCertificateNo: "", whtCertificateDate: "", whtCertificateUrl: "", paymentProofUrl: "",
    vatCreditEligible: "NOT_APPLICABLE", magicIdentityVerified: true, foreignTaxReview: false, responsibleEmail: ownerEmail(),
    internalCutoff: period ? thirdBusinessDayOfNextMonth(period) : "", submittedAt: "", reviewStatus: "NEEDS_REVIEW",
    reviewedAt: "", reviewedBy: "", notes: "", retentionUntil: retentionUntil(period), updatedAt: new Date().toISOString(),
  };
}

function mergeExpenseSource(row: AccountingDocument, rowNumber: number, values: string[]) {
  return { ...row, sourceRow: rowNumber, transactionDate: normalizedDate(values[0]) || row.transactionDate,
    accountingPeriod: (normalizedDate(values[0]) || row.transactionDate).slice(0, 7), project: values[1] || row.project,
    description: values[4] || row.description, paymentProofUrl: values[5] || row.paymentProofUrl };
}

export async function loadAccountingDashboard(role: AccountingRole): Promise<AccountingDashboardData> {
  const [documentRows, complianceRows, expenseRows, financial] = await Promise.all([
    getSheetData(DOCUMENTS_TAB, "A2:AT").catch(() => null),
    getSheetData(COMPLIANCE_TAB, "A2:Q").catch(() => null),
    getSheetData("Expenses", "A2:G"),
    loadFinancialSnapshot(),
  ]);
  const initialized = documentRows !== null && complianceRows !== null;
  const stored = (documentRows || []).map(parseAccountingDocument).filter((row) => row.accountingKey);
  const bySource = new Map(stored.map((row) => [`${row.sourceType}:${row.sourceId}`, row]));
  const expenses = expenseRows.filter((row) => row.some(Boolean)).map((row, index) => {
    const rowNumber = index + 2;
    const id = (row[6] || "").trim() || legacyExpenseId(rowNumber, row.slice(0, 6));
    const current = bySource.get(`EXPENSE:${id}`);
    return current ? mergeExpenseSource(current, rowNumber, row) : defaultOutgoingAccountingDocument(rowNumber, row, id);
  });
  const expenseKeys = new Set(expenses.map((row) => row.accountingKey));
  const income = financial.receivables.filter((row) => row.source === "bl").map((source) => {
    const current = bySource.get(`BL:${source.blNumber}`);
    if (current) return { ...current, counterpartyName: source.clientName || current.counterpartyName, project: source.projectName || current.project };
    const bl = financial.bl.find((row) => row.blNumber === source.blNumber);
    return defaultIncomingAccountingDocument(source, bl);
  });
  const incomeKeys = new Set(income.map((row) => row.accountingKey));
  const manual = stored.filter((row) => !expenseKeys.has(row.accountingKey) && !incomeKeys.has(row.accountingKey));
  const documents = [...expenses, ...income, ...manual];
  const compliance = (complianceRows || []).map(parseAccountingCompliance).filter((row) => row.complianceKey);
  return { summary: computeAccountingSummary(documents, compliance), documents, compliance, canEdit: initialized, role };
}

async function findRow(tab: string, key: string) {
  const rows = await getSheetData(tab, "A2:A");
  const index = rows.findIndex((row) => row[0]?.trim() === key);
  return index < 0 ? null : index + 2;
}

export async function saveAccountingDocument(row: AccountingDocument) {
  const rowNumber = await findRow(DOCUMENTS_TAB, row.accountingKey);
  if (rowNumber) await updateRow(DOCUMENTS_TAB, rowNumber, toAccountingDocumentRow(row));
  else await appendRow(`${DOCUMENTS_TAB}!A:AT`, toAccountingDocumentRow(row));
}

export async function saveAccountingCompliance(row: AccountingCompliance) {
  const rowNumber = await findRow(COMPLIANCE_TAB, row.complianceKey);
  if (rowNumber) await updateRow(COMPLIANCE_TAB, rowNumber, toAccountingComplianceRow(row));
  else await appendRow(`${COMPLIANCE_TAB}!A:Q`, toAccountingComplianceRow(row));
}

export async function appendAccountingActivity(activity: Omit<AccountingActivity, "eventId" | "createdAt">) {
  const row: AccountingActivity = { ...activity, eventId: randomUUID(), createdAt: new Date().toISOString() };
  await appendRow(`${ACTIVITY_TAB}!A:I`, [row.eventId, row.entityType, row.entityId, row.action, row.fromStatus, row.toStatus, row.actorEmail, row.createdAt, row.note]);
}
