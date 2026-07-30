import assert from "node:assert/strict";
import test from "node:test";
import { notificationKey, parseReminderEmails, reminderIsDue } from "./reminders";

test("reminder recipients are normalized and de-duplicated", () => {
  assert.deepEqual(parseReminderEmails(" A@Example.com, b@example.com,a@example.com "), ["a@example.com", "b@example.com"]);
});

test("notification keys are stable per BL, channel and recipient", () => {
  assert.equal(notificationKey("BL-1", "CHAT_DM", "a@example.com"), "BL-1:CHAT_DM:a@example.com");
  assert.notEqual(notificationKey("BL-1", "CALENDAR", "a@example.com"), notificationKey("BL-1", "CHAT_DM", "a@example.com"));
});

test("reminders include overdue and tomorrow, but not later dates", () => {
  const today = new Date("2026-07-29T12:00:00+07:00");
  const base = { status: "Pending" as const, reminderSent: false };
  assert.equal(reminderIsDue({ ...base, dueDateISO: "2026-07-01" }, today), true);
  assert.equal(reminderIsDue({ ...base, dueDateISO: "2026-07-30" }, today), true);
  assert.equal(reminderIsDue({ ...base, dueDateISO: "2026-07-31" }, today), false);
  assert.equal(reminderIsDue({ ...base, dueDateISO: "2026-07-29", reminderSent: true }, today), false);
});
