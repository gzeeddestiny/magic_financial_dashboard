import test from "node:test";
import assert from "node:assert/strict";
import { buildSystemReadiness, canSignIn, cronAuthorized, expenseAttachmentBlockReason, readinessAvailable, reminderBlockReason } from "./readiness";

const core = {
  GOOGLE_SPREADSHEET_ID: "sheet",
  GOOGLE_SERVICE_ACCOUNT_EMAIL: "service@example.com",
  GOOGLE_PRIVATE_KEY: "key",
};

test("core dashboard works while optional integrations stay disabled", () => {
  const result = buildSystemReadiness(core);
  assert.equal(result.coreDashboard.status, "READY");
  assert.equal(result.expenseImage.status, "DISABLED");
  assert.equal(result.manualReminder.status, "DISABLED");
  assert.equal(result.productionAuth.status, "DEGRADED");
});

test("restricted accounting Drive enables image upload without enabling OCR", () => {
  const result = buildSystemReadiness({ ...core, GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID: "folder" });
  assert.equal(result.expenseImage.status, "READY");
  assert.equal(result.expenseOcr.status, "DISABLED");
});

test("reminders stay disabled until Chat DM is explicitly enabled", () => {
  const result = buildSystemReadiness({ ...core, GOOGLE_CALENDAR_ID: "calendar", REMINDER_EMAILS: "team@example.com" });
  assert.equal(result.manualReminder.status, "DISABLED");
  assert.equal(readinessAvailable(result.manualReminder), false);
  assert.equal(result.reminderCron.status, "DISABLED");
  assert.equal(buildSystemReadiness({ ...core, GOOGLE_CALENDAR_ID: "calendar", REMINDER_EMAILS: "team@example.com", GOOGLE_CHAT_DM_ENABLED: "false" }).manualReminder.status, "DISABLED");
});

test("all integrations are ready when every setting exists", () => {
  const result = buildSystemReadiness({ ...core, NODE_ENV: "production", GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", NEXTAUTH_SECRET: "auth", NEXTAUTH_URL: "https://dashboard.example", ALLOWED_EMAILS: "boss@example.com", FINANCE_EMAILS: "finance@example.com", ACCOUNTANT_EMAILS: "books@example.com", GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID: "folder", OPENROUTER_API_KEY: "openrouter", OPENROUTER_MODEL: "google/gemini-2.5-flash", GOOGLE_CALENDAR_ID: "calendar", REMINDER_EMAILS: "team@example.com", CRON_SECRET: "secret", GOOGLE_CHAT_DM_ENABLED: "true" });
  assert.ok(Object.values(result).every((value) => value.status === "READY"));
});

test("production login fails closed without an allowlist", () => {
  assert.equal(canSignIn("boss@example.com", {}, "production"), false);
  assert.equal(canSignIn("boss@example.com", { ALLOWED_EMAILS: "boss@example.com" }, "production"), true);
  assert.equal(canSignIn("dev@example.com", {}, "development"), true);
});

test("disabled and previously-sent reminders are blocked before requests", () => {
  const disabled = buildSystemReadiness(core).manualReminder;
  const ready = buildSystemReadiness({ ...core, GOOGLE_CALENDAR_ID: "calendar", REMINDER_EMAILS: "team@example.com", GOOGLE_CHAT_DM_ENABLED: "true" }).manualReminder;
  assert.equal(reminderBlockReason(false, disabled), disabled.message);
  assert.equal(reminderBlockReason(true, ready), "แจ้งทีมแล้ว");
  assert.equal(reminderBlockReason(false, ready), null);
});

test("Vercel cron accepts only the Bearer secret", () => {
  assert.equal(cronAuthorized("Bearer secret", "secret"), true);
  assert.equal(cronAuthorized("secret", "secret"), false);
  assert.equal(cronAuthorized("Bearer secret", undefined), false);
});

test("manual expense without an image stays available when Drive is disabled", () => {
  const image = buildSystemReadiness(core).expenseImage;
  assert.equal(expenseAttachmentBlockReason(false, image), null);
  assert.equal(expenseAttachmentBlockReason(true, image), image.message);
});
