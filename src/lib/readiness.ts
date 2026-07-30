import type { IntegrationReadiness, SystemReadiness } from "@/types";

type Environment = Record<string, string | undefined>;

const CORE_KEYS = [
  "GOOGLE_SPREADSHEET_ID",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
] as const;

const AUTH_KEYS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "NEXTAUTH_SECRET",
  "NEXTAUTH_URL",
  "ALLOWED_EMAILS",
] as const;

function missing(env: Environment, keys: readonly string[]) {
  return keys.filter((key) => !env[key]?.trim());
}

function readiness(status: IntegrationReadiness["status"], message: string, absent: string[] = []): IntegrationReadiness {
  return { status, message, missing: absent };
}

export function buildSystemReadiness(env: Environment = process.env): SystemReadiness {
  const coreMissing = missing(env, CORE_KEYS);
  const coreReady = coreMissing.length === 0;
  const authMissing = missing(env, AUTH_KEYS);
  const driveMissing = missing(env, ["GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID"]);
  const imageReady = coreReady && driveMissing.length === 0;
  const ocrMissing = missing(env, ["OPENROUTER_API_KEY"]);
  const chatReady = env.GOOGLE_CHAT_DM_ENABLED === "true";
  const chatMissing = chatReady ? [] : ["GOOGLE_CHAT_DM_ENABLED"];
  const reminderMissing = [
    ...missing(env, ["GOOGLE_CALENDAR_ID", "REMINDER_EMAILS"]),
    ...chatMissing,
  ];
  const reminderReady = coreReady && reminderMissing.length === 0;
  const cronMissing = missing(env, ["CRON_SECRET"]);
  const financeMissing = missing(env, ["FINANCE_EMAILS"]);
  const accountantMissing = missing(env, ["ACCOUNTANT_EMAILS"]);
  const accountingCoreMissing = [...coreMissing, ...financeMissing];
  const accountingReady = accountingCoreMissing.length === 0;

  return {
    coreDashboard: coreReady
      ? readiness("READY", "Dashboard เชื่อม Google Sheet พร้อม")
      : readiness("DISABLED", "Dashboard ขาดการตั้งค่า Google Sheet", coreMissing),
    productionAuth: authMissing.length === 0
      ? readiness("READY", "Production login พร้อม")
      : readiness(env.NODE_ENV === "production" ? "DISABLED" : "DEGRADED", "Production login ยังตั้งค่าไม่ครบ", authMissing),
    expenseImage: imageReady
      ? readiness("READY", "อัปโหลดรูปสลิปพร้อม")
      : readiness("DISABLED", "ยังเก็บรูปสลิปไม่ได้", [...coreMissing, ...driveMissing]),
    expenseOcr: imageReady && ocrMissing.length === 0
      ? readiness("READY", "OCR พร้อมอ่านสลิป")
      : readiness("DISABLED", "OCR ยังไม่พร้อม กรุณากรอกข้อมูลเอง", [...coreMissing, ...driveMissing, ...ocrMissing]),
    manualReminder: reminderReady
      ? readiness("READY", "Calendar และ Chat DM พร้อม")
      : readiness("DISABLED", "ยังส่งแจ้งเตือนเก็บเงินไม่ได้", [...coreMissing, ...reminderMissing]),
    reminderCron: reminderReady && cronMissing.length === 0
      ? readiness("READY", "Cron แจ้งเตือนพร้อม")
      : readiness("DISABLED", "Cron แจ้งเตือนยังไม่พร้อม", [...coreMissing, ...reminderMissing, ...cronMissing]),
    googleChat: chatReady
      ? readiness("READY", "Google Chat DM เปิดใช้งานแล้ว")
      : readiness("DISABLED", "Google Chat DM ยังไม่เปิดใช้งาน", chatMissing),
    accountingControl: !accountingReady
      ? readiness("DISABLED", "Accounting Control ยังไม่พร้อม", accountingCoreMissing)
      : accountantMissing.length
        ? readiness("DEGRADED", "Finance ใช้งานได้ แต่ยังไม่ได้กำหนดผู้ใช้สำนักงานบัญชี", accountantMissing)
        : readiness("READY", "Accounting Control พร้อม"),
    accountingDocuments: accountingReady && driveMissing.length === 0 && accountantMissing.length === 0
      ? readiness("READY", "Restricted accounting documents พร้อม")
      : readiness("DISABLED", "พื้นที่เอกสารบัญชีแบบ restricted ยังไม่พร้อม", [...accountingCoreMissing, ...accountantMissing, ...driveMissing]),
    accountingNotifications: accountingReady && chatReady
      ? readiness("READY", "สรุปงานบัญชีรายวันผ่าน Chat DM พร้อม")
      : readiness("DISABLED", "สรุปงานบัญชีรายวันยังไม่พร้อม", [...accountingCoreMissing, ...chatMissing]),
  };
}

export function canSignIn(email: string | null | undefined, env: Environment = process.env, nodeEnv = env.NODE_ENV) {
  if (!email) return false;
  const allowed = (env.ALLOWED_EMAILS || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (allowed.length === 0) return nodeEnv !== "production";
  return allowed.includes(email.toLowerCase());
}

export function readinessAvailable(value: IntegrationReadiness) {
  return value.status !== "DISABLED";
}

export function reminderBlockReason(reminderSent: boolean, value: IntegrationReadiness) {
  if (reminderSent) return "แจ้งทีมแล้ว";
  return readinessAvailable(value) ? null : value.message;
}

export function expenseAttachmentBlockReason(hasImage: boolean, value: IntegrationReadiness) {
  return hasImage && !readinessAvailable(value) ? value.message : null;
}

export function cronAuthorized(authorization: string | null, secret: string | undefined) {
  return Boolean(secret) && authorization === `Bearer ${secret}`;
}
