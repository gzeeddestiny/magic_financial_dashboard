import { appendRow, getSheetData, updateCell } from "@/lib/google/sheets";

const TAB = "BL_Installment_Status";

export async function markBlReminderSent(blNumber: string) {
  const rows = await getSheetData(TAB, "A2:I");
  const index = rows.findIndex((row) => (row[0] || "").trim() === blNumber);
  const now = new Date().toISOString();
  if (index >= 0) {
    await Promise.all([updateCell(TAB, `D${index + 2}`, "TRUE"), updateCell(TAB, `E${index + 2}`, now)]);
    return;
  }
  await appendRow(TAB, [blNumber, 1, "Pending", "TRUE", now, "", "", "", 0]);
}
