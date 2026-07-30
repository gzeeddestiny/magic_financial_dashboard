import { google } from "googleapis";
import { getAuthClient } from "./auth";
import type { Installment } from "@/types";
import { createHash } from "node:crypto";

const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID!;

function getCalendarClient() {
  return google.calendar({ version: "v3", auth: getAuthClient() });
}

export async function inspectReminderCalendar(calendarId = CALENDAR_ID) {
  if (!calendarId) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_CALENDAR_ID");
  const response = await getCalendarClient().calendarList.get({ calendarId });
  return {
    id: response.data.id || "",
    timeZone: response.data.timeZone || "",
    canWrite: ["writer", "owner"].includes(response.data.accessRole || ""),
  };
}

function responseStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("response" in error)) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

function eventId(blNumber: string) {
  return `magic${createHash("sha256").update(blNumber).digest("hex").slice(0, 40)}`;
}

export async function createReminderEvent(
  installment: Installment,
  projectName: string,
  attendeeEmails: string[]
): Promise<{ eventId: string }> {
  const calendar = getCalendarClient();

  // Keep the wall-clock time explicit. Vercel runs in UTC, so converting a
  // date-only value through Date would move the event away from 09:00 Bangkok.
  const startTime = `${installment.dueDate}T09:00:00+07:00`;
  const endTime = `${installment.dueDate}T09:30:00+07:00`;

  const id = eventId(installment.blNumber || installment.invoiceNo);
  try {
    const event = await calendar.events.insert({
      calendarId: CALENDAR_ID,
      sendUpdates: attendeeEmails.length ? "all" : "none",
      requestBody: {
        id,
        summary: `[แจ้งเก็บเงิน] งวด ${installment.installmentNo} — ${projectName}`,
        description: [
          `โปรเจกต์: ${projectName}`,
          `ลูกค้า: ${installment.clientName || "-"}`,
          `เลขที่ BL: ${installment.blNumber || installment.invoiceNo}`,
          `งวดที่: ${installment.installmentNo}`,
          `ยอดเงิน: ฿${installment.amountDue.toLocaleString()}`,
          `วันครบกำหนด: ${installment.dueDate}`,
          "",
          "กรุณาติดตามการเก็บเงินตามรายละเอียดข้างต้น",
        ].join("\n"),
        start: { dateTime: startTime, timeZone: "Asia/Bangkok" },
        end: { dateTime: endTime, timeZone: "Asia/Bangkok" },
        reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 30 }] },
        attendees: attendeeEmails.map((email) => ({ email })),
      },
    });
    if (!event.data.id) throw new Error("Google Calendar ไม่คืน event ID");
    return { eventId: event.data.id };
  } catch (error) {
    if (responseStatus(error) === 409) return { eventId: id };
    throw error;
  }
}
