import { appendRow, getSheetData } from "@/lib/google/sheets";

const LOG_TAB = "Notification_Log";
const RECIPIENTS_TAB = "Notification_Recipients";

export async function successfulNotificationKeys(referenceType: string, referenceKey: string): Promise<Set<string>> {
  const rows = await getSheetData(LOG_TAB, "A2:I");
  return new Set(
    rows
      .filter((row) => row[1]?.trim() === referenceType && row[2]?.trim() === referenceKey && row[5]?.trim() === "SUCCESS")
      .map((row) => row[0]?.trim())
      .filter(Boolean),
  );
}

export async function activeChatRecipients(emails: string[]): Promise<Map<string, string>> {
  const rows = await getSheetData(RECIPIENTS_TAB, "A2:C");
  const requested = new Set(emails.map((email) => email.toLowerCase()));
  return new Map(
    rows
      .map((row) => [row[0]?.trim().toLowerCase(), row[1]?.trim(), row[2]?.trim().toUpperCase()] as const)
      .filter(([email, space, active]) => requested.has(email) && Boolean(space) && ["TRUE", "ACTIVE", "YES"].includes(active))
      .map(([email, space]) => [email, space] as const),
  );
}

export async function recordNotification(
  key: string,
  referenceType: string,
  referenceKey: string,
  recipientEmail: string,
  channel: "CALENDAR" | "CHAT_DM",
  status: "SUCCESS" | "FAILED",
  externalId = "",
  error = "",
): Promise<void> {
  await appendRow(LOG_TAB, [
    key,
    referenceType,
    referenceKey,
    recipientEmail,
    channel,
    status,
    externalId,
    new Date().toISOString(),
    error.slice(0, 500),
  ]);
}
