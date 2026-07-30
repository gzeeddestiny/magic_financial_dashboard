import { createHash } from "node:crypto";
import { google } from "googleapis";
import { getAuthClient } from "./auth";
import type { Installment } from "@/types";

function getChatClient() {
  return google.chat({ version: "v1", auth: getAuthClient() });
}

function responseStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("response" in error)) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

function messageId(blNumber: string, email: string) {
  const hash = createHash("sha256").update(`${blNumber}:${email}`).digest("hex").slice(0, 40);
  return `client-reminder-${hash}`;
}

export async function sendChatText(spaceName: string, recipientEmail: string, dedupeKey: string, text: string): Promise<string> {
  if (!/^spaces\/[A-Za-z0-9_-]+$/.test(spaceName)) throw new Error(`Chat space ของ ${recipientEmail} ไม่ถูกต้อง`);
  const hash = createHash("sha256").update(`${dedupeKey}:${recipientEmail}`).digest("hex").slice(0, 40);
  const id = `client-accounting-${hash}`;
  try {
    const response = await getChatClient().spaces.messages.create({ parent: spaceName, messageId: id, requestBody: { text } });
    if (!response.data.name) throw new Error(`Google Chat ไม่คืน message ID สำหรับ ${recipientEmail}`);
    return response.data.name;
  } catch (error) {
    if (responseStatus(error) === 409) return `${spaceName}/messages/${id}`;
    throw error;
  }
}

export async function sendChatDirectMessage(
  spaceName: string,
  recipientEmail: string,
  installment: Installment,
  projectName: string,
): Promise<string> {
  if (!/^spaces\/[A-Za-z0-9_-]+$/.test(spaceName)) {
    throw new Error(`Chat space ของ ${recipientEmail} ไม่ถูกต้อง`);
  }

  const id = messageId(installment.blNumber || installment.invoiceNo, recipientEmail);
  try {
    const response = await getChatClient().spaces.messages.create({
      parent: spaceName,
      messageId: id,
      requestBody: {
        text: [
          "แจ้งเก็บเงิน",
          `โปรเจกต์: ${projectName}`,
          `ลูกค้า: ${installment.clientName || "-"}`,
          `เลขที่ BL: ${installment.blNumber || installment.invoiceNo}`,
          `ยอดค้างรับ: ฿${installment.amountDue.toLocaleString()}`,
          `วันครบกำหนด: ${installment.dueDate}`,
        ].join("\n"),
      },
    });
    if (!response.data.name) throw new Error(`Google Chat ไม่คืน message ID สำหรับ ${recipientEmail}`);
    return response.data.name;
  } catch (error) {
    if (responseStatus(error) === 409) return `${spaceName}/messages/${id}`;
    throw error;
  }
}
