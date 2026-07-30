import { getSheetData } from "../src/lib/google/sheets";
import { buildSystemReadiness } from "../src/lib/readiness";
import { inspectDriveRoot } from "../src/lib/google/drive";
import { inspectReminderCalendar } from "../src/lib/google/calendar";
import { ACCOUNTING_TAB_HEADERS } from "../src/lib/accounting-data";

const EXPECTED_SPREADSHEET_ID = process.env.EXPECTED_GOOGLE_SPREADSHEET_ID || "1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI";
const EXPECTED_EXPENSE_HEADERS = ["วันที่", "โปรเจค", "หมวดหมู่", "จำนวนเงิน", "รายละเอียด", "รูปสลิป", "Expense_ID"];
const GOOGLE_AUTH_KEYS = ["GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"];
const PRODUCTION_KEYS = [...GOOGLE_AUTH_KEYS, "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "NEXTAUTH_SECRET", "NEXTAUTH_URL", "ALLOWED_EMAILS", "FINANCE_EMAILS", "ACCOUNTANT_EMAILS", "GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID"];
const SYSTEM_HEADERS = {
  Notification_Log: ["Notification_Key", "Reference_Type", "Reference_Key", "Recipient_Email", "Channel", "Status", "External_ID", "Attempted_At", "Error"],
  Notification_Recipients: ["Email", "Chat_Space", "Active"],
  Expense_Event_Log: ["Event_ID", "Source", "Status", "Expense_Row", "File_ID", "Created_At", "Error"],
};

async function main() {
  const production = process.argv.includes("--prod");
  const errors: string[] = [];
  const warnings: string[] = [];

  if (process.env.GOOGLE_SPREADSHEET_ID !== EXPECTED_SPREADSHEET_ID) errors.push("GOOGLE_SPREADSHEET_ID ไม่ใช่ Spreadsheet หลัก");
  if (production) {
    for (const key of PRODUCTION_KEYS) if (!process.env[key]?.trim()) errors.push(`ยังไม่ได้ตั้งค่า ${key}`);
    if (GOOGLE_AUTH_KEYS.some((key) => !process.env[key]?.trim())) {
      const readiness = buildSystemReadiness();
      for (const [name, value] of Object.entries(readiness)) {
        if (value.status === "READY") continue;
        errors.push(`${name}: ${value.status} — ${value.message}${value.missing.length ? ` (${value.missing.join(", ")})` : ""}`);
      }
      for (const error of errors) console.error(`✗ ${error}`);
      process.exitCode = 1;
      return;
    }
  }

  const [expenseRows, projectRows] = await Promise.all([
    getSheetData("Expenses", "A1:G1"),
    getSheetData("Project_Master", "A2:D"),
  ]);
  if ((expenseRows[0] || []).slice(0, 6).join("|") !== EXPECTED_EXPENSE_HEADERS.slice(0, 6).join("|")) errors.push("หัวตาราง Expenses A:F ไม่ตรง contract");
  if (expenseRows[0]?.[6] !== "Expense_ID") {
    const issue = "Expenses G ยังไม่มี Expense_ID; รัน npm run migrate:accounting:apply";
    if (production) errors.push(issue); else warnings.push(issue);
  }

  const projects = new Set(projectRows.map((row) => (row[0] || "").trim()).filter(Boolean));
  if (projects.size === 0) errors.push("ไม่พบโปรเจกต์ใน Project_Master");

  const readiness = buildSystemReadiness();
  for (const [name, value] of Object.entries(readiness)) {
    if (value.status === "READY") continue;
    const message = `${name}: ${value.status} — ${value.message}${value.missing.length ? ` (${value.missing.join(", ")})` : ""}`;
    if (production) errors.push(message);
    else warnings.push(message);
  }

  if (process.env.GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID) {
    try {
      const drive = await inspectDriveRoot();
      if (!drive.isFolder) errors.push("GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID ไม่ใช่โฟลเดอร์");
      if (!drive.canAddChildren) errors.push("Service account ไม่มีสิทธิ์เพิ่มไฟล์ใน Drive root");
      if (drive.publiclyShared) errors.push("Drive root เปิดสิทธิ์ anyone ต้องเปลี่ยนเป็น private");
    } catch {
      errors.push("Service account เปิด Drive root ไม่ได้; แชร์โฟลเดอร์ให้ GOOGLE_SERVICE_ACCOUNT_EMAIL เป็น Editor");
    }
  }
  if (process.env.GOOGLE_CALENDAR_ID) {
    try {
      const calendar = await inspectReminderCalendar();
      if (!calendar.canWrite) errors.push("Service account ไม่มีสิทธิ์ Make changes to events ใน Calendar");
    } catch {
      errors.push("Service account เปิด Calendar ไม่ได้; แชร์ Calendar ให้ GOOGLE_SERVICE_ACCOUNT_EMAIL ด้วยสิทธิ์ Make changes to events");
    }
  }
  for (const [tab, expected] of Object.entries(ACCOUNTING_TAB_HEADERS)) {
    try {
      const lastColumn = (() => {
        let value: number = expected.length, name = "";
        while (value > 0) { value -= 1; name = String.fromCharCode(65 + value % 26) + name; value = Math.floor(value / 26); }
        return name;
      })();
      const rows = await getSheetData(tab, `A1:${lastColumn}1`);
      if ((rows[0] || []).join("|") !== expected.join("|")) throw new Error("contract mismatch");
    } catch {
      const issue = `${tab} ยังไม่พร้อม; รัน npm run migrate:accounting:apply`;
      if (production) errors.push(issue); else warnings.push(issue);
    }
  }
  if (process.env.GOOGLE_CHAT_DM_ENABLED === "true") {
    for (const [tab, expected] of Object.entries(SYSTEM_HEADERS)) {
      try {
        const rows = await getSheetData(tab, `A1:${String.fromCharCode(64 + expected.length)}1`);
        if ((rows[0] || []).join("|") !== expected.join("|")) errors.push(`${tab} ไม่ตรง contract`);
      } catch {
        errors.push(`ไม่พบ ${tab}; รัน npm run bootstrap:system-tabs`);
      }
    }
    try {
      const expectedRecipients = new Set(
        [process.env.REMINDER_EMAILS, process.env.FINANCE_EMAILS]
          .filter(Boolean).join(",")
          .split(",")
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      );
      const rows = await getSheetData("Notification_Recipients", "A2:C");
      const registered = new Set(
        rows
          .filter((row) => ["TRUE", "ACTIVE", "YES"].includes(row[2]?.trim().toUpperCase()))
          .filter((row) => row[1]?.trim().startsWith("spaces/"))
          .map((row) => row[0]?.trim().toLowerCase())
          .filter(Boolean),
      );
      for (const email of expectedRecipients) {
        if (!registered.has(email)) errors.push(`ผู้รับ ${email} ยังไม่มี Chat_Space ที่ active ใน Notification_Recipients`);
      }
    } catch {
      // The missing/malformed tab is already reported by the contract check above.
    }
  }
  for (const warning of warnings) console.warn(`! ${warning}`);
  if (errors.length) {
    for (const error of errors) console.error(`✗ ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`✓ Spreadsheet, Expenses A:G และ Project_Master พร้อม (${projects.size} โปรเจกต์)`);
  console.log(production ? "✓ Production core configuration พร้อม" : "✓ Local core configuration พร้อม");
}

main().catch((error) => {
  console.error("✗ ติดต่อ Google Sheet ไม่สำเร็จ", error);
  process.exitCode = 1;
});
