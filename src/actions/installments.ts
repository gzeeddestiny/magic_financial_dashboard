"use server";

import { requireUser } from "@/lib/auth";
import { getFinancialSnapshot } from "@/lib/financial-data";
import { buildSystemReadiness, readinessAvailable, reminderBlockReason } from "@/lib/readiness";
import { deliverReminder } from "@/lib/reminders";

export async function sendInstallmentReminder(blNumber: string): Promise<{ success: boolean; message: string }> {
  try {
    await requireUser();
    const readiness = buildSystemReadiness().manualReminder;
    if (!readinessAvailable(readiness)) return { success: false, message: readiness.message };
    const row = (await getFinancialSnapshot()).receivables.find((item) => item.blNumber === blNumber && item.status !== "Paid");
    if (!row || !row.dueDateISO) return { success: false, message: `ไม่พบ BL หรือวันครบกำหนดของ ${blNumber}` };
    const blocked = reminderBlockReason(row.reminderSent, readiness);
    if (blocked) return { success: false, message: `${blNumber}: ${blocked}` };
    const result = await deliverReminder(row);
    return { success: true, message: `ส่งแจ้งเตือน ${blNumber} สำเร็จ ${result.recipients} คน` };
  } catch (error) {
    console.error("sendInstallmentReminder error:", error);
    return { success: false, message: error instanceof Error ? error.message : "เกิดข้อผิดพลาด" };
  }
}
