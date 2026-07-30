import { type NextRequest, NextResponse } from "next/server";
import { loadFinancialSnapshot } from "@/lib/financial-data";
import { buildSystemReadiness, cronAuthorized, readinessAvailable } from "@/lib/readiness";
import { deliverReminder, reminderIsDue } from "@/lib/reminders";
import { deliverAccountingDigest } from "@/lib/accounting-notifications";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Cron ยังไม่พร้อม", missing: ["CRON_SECRET"] }, { status: 503 });
  if (!cronAuthorized(request.headers.get("authorization"), secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const readiness = buildSystemReadiness();
  const collectionsReady = readinessAvailable(readiness.reminderCron);
  const accountingReady = readinessAvailable(readiness.accountingNotifications);
  if (!collectionsReady && !accountingReady) return NextResponse.json({ error: "ระบบแจ้งเตือนยังไม่พร้อม", missing: [...new Set([...readiness.reminderCron.missing, ...readiness.accountingNotifications.missing])] }, { status: 503 });
  try {
    const today = new Date();
    let remindersCreated = 0;
    const failures: { blNumber: string; error: string }[] = [];
    if (collectionsReady) {
      const snapshot = await loadFinancialSnapshot();
      for (const row of snapshot.receivables) {
        if (!reminderIsDue(row, today)) continue;
        try { await deliverReminder(row); remindersCreated += 1; }
        catch (error) {
          failures.push({ blNumber: row.blNumber, error: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    let accounting = { sent: 0, items: 0 };
    if (accountingReady) {
      try { accounting = await deliverAccountingDigest(today); }
      catch (error) { failures.push({ blNumber: "ACCOUNTING_DIGEST", error: error instanceof Error ? error.message : String(error) }); }
    }
    return NextResponse.json(
      { success: failures.length === 0, remindersCreated, accounting, skipped: { collections: !collectionsReady, accounting: !accountingReady }, failures, checkedAt: new Date().toISOString() },
      { status: failures.length === 0 ? 200 : 500 },
    );
  } catch (error) {
    console.error("Cron reminder error:", error);
    return NextResponse.json({ error: "Failed to process reminders" }, { status: 500 });
  }
}
