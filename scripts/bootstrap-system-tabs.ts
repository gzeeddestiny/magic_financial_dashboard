import { google } from "googleapis";
import { getAuthClient } from "../src/lib/google/auth";

const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
const tabs = {
  Notification_Log: ["Notification_Key", "Reference_Type", "Reference_Key", "Recipient_Email", "Channel", "Status", "External_ID", "Attempted_At", "Error"],
  Notification_Recipients: ["Email", "Chat_Space", "Active"],
  Expense_Event_Log: ["Event_ID", "Source", "Status", "Expense_Row", "File_ID", "Created_At", "Error"],
} as const;

async function main() {
  if (!spreadsheetId) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_SPREADSHEET_ID");
  const sheets = google.sheets({ version: "v4", auth: getAuthClient() });
  const metadata = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties.title" });
  const existing = new Set(metadata.data.sheets?.map((sheet) => sheet.properties?.title).filter(Boolean));

  const missing = Object.keys(tabs).filter((title) => !existing.has(title));
  if (missing.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: missing.map((title) => ({ addSheet: { properties: { title } } })) },
    });
  }

  for (const [title, headers] of Object.entries(tabs)) {
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${title}!A1:${String.fromCharCode(64 + headers.length)}1` });
    const current = (response.data.values?.[0] || []) as string[];
    if (title === "Notification_Log" && current.join("|") === ["Notification_Key", "BL_Number", "Recipient_Email", "Channel", "Status", "External_ID", "Attempted_At", "Error"].join("|")) {
      const legacy = (await sheets.spreadsheets.values.get({ spreadsheetId, range: "Notification_Log!A2:H" })).data.values || [];
      await sheets.spreadsheets.values.update({ spreadsheetId, range: "Notification_Log!A1:I", valueInputOption: "RAW", requestBody: { values: [[...headers], ...legacy.map((row) => [row[0] || "", "BL", row[1] || "", row[2] || "", row[3] || "", row[4] || "", row[5] || "", row[6] || "", row[7] || ""])] } });
      continue;
    }
    if (current.length > 0 && current.join("|") !== headers.join("|")) {
      throw new Error(`${title} มีหัวตารางอยู่แล้วแต่ไม่ตรง contract และไม่ใช่ schema เก่าที่รองรับการย้าย`);
    }
    if (current.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${title}!A1`,
        valueInputOption: "RAW",
        requestBody: { values: [[...headers]] },
      });
    }
  }

  console.log(`✓ System tabs พร้อม: ${Object.keys(tabs).join(", ")}`);
}

main().catch((error) => {
  console.error("✗ สร้าง system tabs ไม่สำเร็จ", error);
  process.exitCode = 1;
});
