import { createReminderEvent } from "@/lib/google/calendar";
import { sendChatDirectMessage } from "@/lib/google/chat";
import { activeChatRecipients, recordNotification, successfulNotificationKeys } from "@/lib/notification-log";
import { markBlReminderSent } from "@/lib/bl-reminder-status";
import type { Installment, ReceivableRow } from "@/types";

export function reminderFrom(row: ReceivableRow): Installment | null {
  if (!row.dueDateISO) return null;
  return {
    invoiceNo: row.blNumber,
    installmentNo: "1/1",
    amountDue: row.outstandingAmount,
    dueDate: row.dueDateISO,
    status: row.status,
    reminderSent: row.reminderSent,
    blNumber: row.blNumber,
    projectName: row.projectName,
    clientName: row.clientName,
  };
}

export function parseReminderEmails(value: string) {
  return [...new Set(value.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean))];
}

export function notificationKey(blNumber: string, channel: "CALENDAR" | "CHAT_DM", recipient: string) {
  return `${blNumber}:${channel}:${recipient}`;
}

export function reminderIsDue(row: Pick<ReceivableRow, "dueDateISO" | "status" | "reminderSent">, today = new Date()) {
  if (!row.dueDateISO || row.status !== "Pending" || row.reminderSent) return false;
  const start = new Date(today); start.setHours(0, 0, 0, 0);
  const cutoff = new Date(start); cutoff.setDate(cutoff.getDate() + 1);
  return new Date(`${row.dueDateISO}T00:00:00`) <= cutoff;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function deliverReminder(row: ReceivableRow) {
  const reminder = reminderFrom(row);
  if (!reminder) throw new Error(`ไม่พบวันครบกำหนดของ ${row.blNumber}`);

  const emails = parseReminderEmails(process.env.REMINDER_EMAILS || "");
  if (emails.length === 0) throw new Error("ยังไม่ได้ตั้งค่า REMINDER_EMAILS");
  const [successful, recipients] = await Promise.all([
    successfulNotificationKeys("BL", row.blNumber),
    activeChatRecipients(emails),
  ]);
  const failures: string[] = [];

  const missingCalendarRecipients = emails.filter(
    (email) => !successful.has(notificationKey(row.blNumber, "CALENDAR", email)),
  );
  if (missingCalendarRecipients.length > 0) {
    try {
      const { eventId } = await createReminderEvent(reminder, row.projectName, emails);
      for (const email of missingCalendarRecipients) {
        const key = notificationKey(row.blNumber, "CALENDAR", email);
        await recordNotification(key, "BL", row.blNumber, email, "CALENDAR", "SUCCESS", eventId);
      }
    } catch (error) {
      const message = errorMessage(error);
      failures.push(`Calendar: ${message}`);
      for (const email of missingCalendarRecipients) {
        const key = notificationKey(row.blNumber, "CALENDAR", email);
        await recordNotification(key, "BL", row.blNumber, email, "CALENDAR", "FAILED", "", message);
      }
    }
  }

  for (const email of emails) {
    const key = notificationKey(row.blNumber, "CHAT_DM", email);
    if (successful.has(key)) continue;
    const space = recipients.get(email);
    if (!space) {
      const message = "ยังไม่ได้ลงทะเบียน Chat DM";
      failures.push(`${email}: ${message}`);
      await recordNotification(key, "BL", row.blNumber, email, "CHAT_DM", "FAILED", "", message);
      continue;
    }
    try {
      const messageId = await sendChatDirectMessage(space, email, reminder, row.projectName);
      await recordNotification(key, "BL", row.blNumber, email, "CHAT_DM", "SUCCESS", messageId);
    } catch (error) {
      const message = errorMessage(error);
      failures.push(`${email}: ${message}`);
      await recordNotification(key, "BL", row.blNumber, email, "CHAT_DM", "FAILED", "", message);
    }
  }

  if (failures.length > 0) throw new Error(failures.join("; "));
  await markBlReminderSent(row.blNumber);
  return { recipients: emails.length };
}
