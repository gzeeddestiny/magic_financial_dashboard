"use server";

import { revalidatePath } from "next/cache";
import {
  accountingDocumentCanEnterStatus,
  accountingDocumentUpdateSchema,
  complianceCanEnterStatus,
  complianceUpdateSchema,
  isAccountingDocumentMimeType,
  MAX_ACCOUNTING_DOCUMENT_BYTES,
  retentionUntil,
} from "@/lib/accounting";
import {
  appendAccountingActivity,
  loadAccountingDashboard,
  saveAccountingCompliance,
  saveAccountingDocument,
} from "@/lib/accounting-data";
import { requireAccountingViewer, requireUser } from "@/lib/auth";
import { deleteDriveFile, uploadAccountingDocument } from "@/lib/google/drive";
import { buildSystemReadiness, readinessAvailable } from "@/lib/readiness";
import type { AccountingSummary } from "@/types";

function value(formData: FormData, key: string) {
  return String(formData.get(key) || "").trim();
}

function selected(formData: FormData, key: string) {
  return ["true", "on", "1", "yes"].includes(value(formData, key).toLowerCase());
}

async function uploadFromForm(formData: FormData, key: string, folders: string[]) {
  const file = formData.get(key);
  if (!(file instanceof File) || file.size === 0) return null;
  const readiness = buildSystemReadiness().accountingDocuments;
  if (!readinessAvailable(readiness)) throw new Error(`อัปโหลดเอกสารยังปิดอยู่: ${readiness.missing.join(", ")}`);
  if (!isAccountingDocumentMimeType(file.type)) throw new Error("รองรับเฉพาะ PDF, JPG, PNG และ WEBP");
  if (file.size > MAX_ACCOUNTING_DOCUMENT_BYTES) throw new Error("ไฟล์เอกสารต้องมีขนาดไม่เกิน 4 MB");
  return uploadAccountingDocument(Buffer.from(await file.arrayBuffer()), file.type, file.name, folders);
}

async function rollback(files: Array<{ fileId: string } | null>) {
  await Promise.all(files.filter((file): file is { fileId: string } => Boolean(file)).map((file) => deleteDriveFile(file.fileId).catch(() => undefined)));
}

export async function getAccountingDashboard() {
  const viewer = await requireAccountingViewer();
  return loadAccountingDashboard(viewer.role);
}

export async function getAccountingSummary(): Promise<AccountingSummary | null> {
  const session = await requireUser();
  if (!readinessAvailable(buildSystemReadiness().accountingControl)) return null;
  try {
    const email = session.user?.email?.toLowerCase() || "";
    const role = (process.env.ACCOUNTANT_EMAILS || "").toLowerCase().split(",").map((item) => item.trim()).includes(email) ? "accountant" : "finance";
    return (await loadAccountingDashboard(role)).summary;
  } catch (error) {
    console.error("Accounting summary unavailable:", error);
    return null;
  }
}

export async function updateAccountingDocument(formData: FormData) {
  const viewer = await requireAccountingViewer();
  const parsed = accountingDocumentUpdateSchema.parse({
    accountingKey: value(formData, "accountingKey"), accountingPeriod: value(formData, "accountingPeriod"),
    transactionDate: value(formData, "transactionDate"), paymentDate: value(formData, "paymentDate"), taxPointDate: value(formData, "taxPointDate"),
    counterpartyName: value(formData, "counterpartyName"), taxId: value(formData, "taxId"), branch: value(formData, "branch"),
    counterpartyType: value(formData, "counterpartyType"), project: value(formData, "project"), description: value(formData, "description"),
    taxBase: value(formData, "taxBase"), vatAmount: value(formData, "vatAmount"), grossAmount: value(formData, "grossAmount"),
    whtForm: value(formData, "whtForm"), whtRate: value(formData, "whtRate"), whtAmount: value(formData, "whtAmount"), netCash: value(formData, "netCash"),
    taxDocumentType: value(formData, "taxDocumentType"), taxDocumentAction: value(formData, "taxDocumentAction"), taxDocumentStatus: value(formData, "taxDocumentStatus"),
    taxDocumentNo: value(formData, "taxDocumentNo"), taxDocumentDate: value(formData, "taxDocumentDate"),
    whtAction: value(formData, "whtAction"), whtStatus: value(formData, "whtStatus"), whtCertificateNo: value(formData, "whtCertificateNo"),
    whtCertificateDate: value(formData, "whtCertificateDate"), vatCreditEligible: value(formData, "vatCreditEligible"),
    magicIdentityVerified: selected(formData, "magicIdentityVerified"), foreignTaxReview: selected(formData, "foreignTaxReview"),
    responsibleEmail: value(formData, "responsibleEmail"), internalCutoff: value(formData, "internalCutoff"), submittedAt: value(formData, "submittedAt"),
    reviewStatus: value(formData, "reviewStatus"), notes: value(formData, "notes"),
  });
  const current = (await loadAccountingDashboard(viewer.role)).documents.find((row) => row.accountingKey === parsed.accountingKey);
  if (!current) throw new Error("ไม่พบ Accounting Key");
  const [year, month] = parsed.accountingPeriod.split("-");
  const folders = ["Accounting", year, month, current.direction, current.accountingKey];
  const uploaded = await Promise.all([
    uploadFromForm(formData, "taxDocument", folders),
    uploadFromForm(formData, "whtCertificate", folders),
    uploadFromForm(formData, "paymentProof", folders),
  ]);
  const now = new Date().toISOString();
  const needsAccountantApproval = ["CLOSED", "ACCEPTED_EXCEPTION"].includes(parsed.reviewStatus);
  const next = {
    ...current, ...parsed,
    taxDocumentUrl: uploaded[0]?.url || current.taxDocumentUrl,
    whtCertificateUrl: uploaded[1]?.url || current.whtCertificateUrl,
    paymentProofUrl: uploaded[2]?.url || current.paymentProofUrl,
    submittedAt: ["SUBMITTED", "CLOSED"].includes(parsed.reviewStatus) ? (parsed.submittedAt || current.submittedAt || now) : parsed.submittedAt,
    reviewedAt: needsAccountantApproval && viewer.role === "accountant" ? (current.reviewedAt || now) : current.reviewedAt,
    reviewedBy: needsAccountantApproval && viewer.role === "accountant" ? viewer.email : current.reviewedBy,
    retentionUntil: retentionUntil(parsed.accountingPeriod), updatedAt: now,
  };
  if (!accountingDocumentCanEnterStatus(next, parsed.reviewStatus, viewer.role)) {
    await rollback(uploaded);
    throw new Error("ยังเปลี่ยนเป็นสถานะนี้ไม่ได้: เอกสาร/ยอด/ผู้อนุมัติยังไม่ครบ หรือมีรายการภาษีต่างประเทศรอตรวจ");
  }
  try { await saveAccountingDocument(next); }
  catch (error) { await rollback(uploaded); throw error; }
  await appendAccountingActivity({ entityType: "DOCUMENT", entityId: next.accountingKey, action: "UPDATE", fromStatus: current.reviewStatus, toStatus: next.reviewStatus, actorEmail: viewer.email, note: next.notes });
  revalidatePath("/accounting"); revalidatePath("/executive"); revalidatePath("/projects");
  return { success: true };
}

export async function updateAccountingCompliance(formData: FormData) {
  const viewer = await requireAccountingViewer();
  const parsed = complianceUpdateSchema.parse({
    complianceKey: value(formData, "complianceKey"), period: value(formData, "period"), obligation: value(formData, "obligation"),
    applicability: value(formData, "applicability"), internalDueDate: value(formData, "internalDueDate"), legalDueDate: value(formData, "legalDueDate"),
    dueSourceUrl: value(formData, "dueSourceUrl"), status: value(formData, "status"), responsibleEmail: value(formData, "responsibleEmail"),
    submittedAt: value(formData, "submittedAt"), filedAt: value(formData, "filedAt"), paidAt: value(formData, "paidAt"),
    evidenceUrl: value(formData, "evidenceUrl"), notes: value(formData, "notes"),
  });
  const current = (await loadAccountingDashboard(viewer.role)).compliance.find((row) => row.complianceKey === parsed.complianceKey);
  if (!current) throw new Error("ไม่พบ Compliance Key — กรุณารัน migration เพื่อสร้างงวดก่อน");
  const evidence = await uploadFromForm(formData, "evidence", ["Accounting", parsed.period.slice(0, 4), parsed.period.slice(5, 7), "COMPLIANCE", parsed.complianceKey]);
  const now = new Date().toISOString();
  const next = {
    ...current, ...parsed, evidenceUrl: evidence?.url || parsed.evidenceUrl || current.evidenceUrl,
    confirmedBy: viewer.role === "accountant" ? viewer.email : current.confirmedBy,
    confirmedAt: viewer.role === "accountant" ? now : current.confirmedAt, updatedAt: now,
  };
  if (!complianceCanEnterStatus(next, parsed.status, viewer.role)) {
    await rollback([evidence]);
    throw new Error("สถานะ Compliance นี้ยังขาดวันกฎหมาย แหล่งอ้างอิง วันที่ยื่น/จ่าย หรือหลักฐาน");
  }
  try { await saveAccountingCompliance(next); }
  catch (error) { await rollback([evidence]); throw error; }
  await appendAccountingActivity({ entityType: "COMPLIANCE", entityId: next.complianceKey, action: "UPDATE", fromStatus: current.status, toStatus: next.status, actorEmail: viewer.email, note: next.notes });
  revalidatePath("/accounting");
  return { success: true };
}
