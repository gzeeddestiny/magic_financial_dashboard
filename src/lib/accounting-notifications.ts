import { accountingDocumentIssues, bangkokIsoDate, complianceIssues } from "@/lib/accounting";
import { loadAccountingDashboard } from "@/lib/accounting-data";
import { sendChatText } from "@/lib/google/chat";
import { activeChatRecipients, recordNotification, successfulNotificationKeys } from "@/lib/notification-log";
import type { AccountingCompliance, AccountingDocument } from "@/types";

export interface AccountingReminderItem {
  reference: string;
  responsibleEmail: string;
  dueDate: string;
  label: string;
  overdue: boolean;
}

function daysBetween(left: string, right: string) {
  return Math.round((Date.parse(`${left}T00:00:00Z`) - Date.parse(`${right}T00:00:00Z`)) / 86_400_000);
}

export function accountingReminderItems(documents: AccountingDocument[], compliance: AccountingCompliance[], today = new Date()) {
  const todayIso = bangkokIsoDate(today);
  const result: AccountingReminderItem[] = [];
  for (const row of documents) {
    if (["CLOSED", "ACCEPTED_EXCEPTION"].includes(row.reviewStatus) || accountingDocumentIssues(row, today).length === 0) continue;
    const remaining = daysBetween(row.internalCutoff, todayIso);
    if (![3, 1, 0].includes(remaining) && remaining >= 0) continue;
    result.push({ reference: row.accountingKey, responsibleEmail: row.responsibleEmail, dueDate: row.internalCutoff, label: `${row.direction} ${row.counterpartyName || row.description || row.sourceId}: เอกสาร/WHT ยังไม่ครบ`, overdue: remaining < 0 });
  }
  for (const row of compliance) {
    if (["FILED", "PAID", "VERIFIED", "NOT_REQUIRED"].includes(row.status) || row.applicability === "NOT_REQUIRED") continue;
    const dueDate = row.obligation === "DOC_CUTOFF" ? row.internalDueDate : row.legalDueDate;
    if (!dueDate || complianceIssues(row, today).some((issue) => issue.code === "unconfirmed_legal_due")) continue;
    const remaining = daysBetween(dueDate, todayIso);
    if (![3, 1, 0].includes(remaining) && remaining >= 0) continue;
    result.push({ reference: row.complianceKey, responsibleEmail: row.responsibleEmail, dueDate, label: `${row.obligation} งวด ${row.period}: ${row.status}`, overdue: remaining < 0 });
  }
  return result;
}

function emails(value: string) {
  return [...new Set(value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean))];
}

export async function deliverAccountingDigest(today = new Date()) {
  const data = await loadAccountingDashboard("finance");
  if (!data.canEdit) throw new Error("Accounting tabs ยังไม่ผ่าน migration");
  const items = accountingReminderItems(data.documents, data.compliance, today);
  const managers = emails(process.env.FINANCE_EMAILS || "");
  const fallback = managers[0] || "";
  const perRecipient = new Map<string, AccountingReminderItem[]>();
  for (const item of items) {
    const recipient = item.responsibleEmail.trim().toLowerCase() || fallback;
    if (recipient) perRecipient.set(recipient, [...(perRecipient.get(recipient) || []), item]);
  }
  const overdue = items.filter((item) => item.overdue);
  for (const manager of managers) {
    const own = perRecipient.get(manager) || [];
    const merged = new Map([...own, ...overdue].map((item) => [item.reference, item]));
    if (merged.size) perRecipient.set(manager, [...merged.values()]);
  }
  const recipientSpaces = await activeChatRecipients([...perRecipient.keys()]);
  const date = bangkokIsoDate(today);
  const failures: string[] = [];
  let sent = 0;
  for (const [email, rows] of perRecipient) {
    const referenceKey = `${date}:${email}`;
    const key = `ACCOUNTING_DIGEST:${referenceKey}`;
    if ((await successfulNotificationKeys("ACCOUNTING_DIGEST", referenceKey)).has(key)) continue;
    const space = recipientSpaces.get(email);
    if (!space) {
      const error = "ยังไม่ได้ลงทะเบียน Chat DM";
      await recordNotification(key, "ACCOUNTING_DIGEST", referenceKey, email, "CHAT_DM", "FAILED", "", error);
      failures.push(`${email}: ${error}`);
      continue;
    }
    const text = [
      `สรุปงานบัญชี MAGIC — ${date}`,
      ...rows.map((row, index) => `${index + 1}. ${row.overdue ? "เกินกำหนด" : `ครบ ${row.dueDate}`} · ${row.label}`),
      "กรุณาเปิด Dashboard > Accounting เพื่อตรวจและแนบหลักฐาน",
    ].join("\n");
    try {
      const externalId = await sendChatText(space, email, key, text);
      await recordNotification(key, "ACCOUNTING_DIGEST", referenceKey, email, "CHAT_DM", "SUCCESS", externalId);
      sent += 1;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      await recordNotification(key, "ACCOUNTING_DIGEST", referenceKey, email, "CHAT_DM", "FAILED", "", detail);
      failures.push(`${email}: ${detail}`);
    }
  }
  if (failures.length) throw new Error(failures.join("; "));
  return { sent, items: items.length };
}
