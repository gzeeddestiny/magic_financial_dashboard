"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Bell, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { sendInstallmentReminder } from "@/actions/installments";
import type { IntegrationReadiness, ReceivableRow } from "@/types";

function StatusBadge({ row }: { row: ReceivableRow }) {
  if (row.status === "Paid") return <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3 w-3" />รับเงินแล้ว{row.manualPaid ? " (manual)" : ""}</span>;
  if (row.status === "Overdue") return <span className="inline-flex items-center gap-1 text-red-700"><AlertTriangle className="h-3 w-3" />เกินกำหนด</span>;
  return <span className="inline-flex items-center gap-1 text-amber-700"><Clock className="h-3 w-3" />รอรับเงิน</span>;
}

function ReminderButton({ row, readiness }: { row: ReceivableRow; readiness: IntegrationReadiness }) {
  const [pending, startTransition] = useTransition();
  if (row.status === "Paid" || !row.dueDateISO || row.source === "missing_bl") return null;
  const blocked = readiness.status === "DISABLED" ? readiness.message : null;
  if (row.reminderSent) return <span className="text-xs font-medium text-emerald-700">แจ้งแล้ว</span>;
  return <button disabled={pending || Boolean(blocked)} title={blocked || undefined} onClick={() => startTransition(async () => { const result = await sendInstallmentReminder(row.blNumber); if (result.success) toast.success(result.message); else toast.error(result.message); })} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs text-purple-700 disabled:cursor-not-allowed disabled:opacity-50">{pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />}{blocked ? "ยังไม่พร้อม" : "แจ้งทีม"}</button>;
}

export function ArInstallmentTable({ data, reminderReadiness }: { data: ReceivableRow[]; reminderReadiness: IntegrationReadiness }) {
  const [showPaid, setShowPaid] = useState(false);
  const visible = showPaid ? data : data.filter((row) => row.status !== "Paid");
  return <div className="overflow-hidden rounded-xl border border-border bg-card/60">
    <div className="flex items-center justify-between border-b px-5 py-4"><div><h3 className="font-semibold">ลูกหนี้หนึ่งรายการต่อ BL</h3><p className="text-xs text-muted-foreground">ยอดรวม VAT หักยอดรวม VAT ที่อ้าง BL ตรงกัน</p></div><button className="text-xs text-muted-foreground" onClick={() => setShowPaid((value) => !value)}>{showPaid ? "ซ่อนรายการรับแล้ว" : "แสดงรายการรับแล้ว"}</button></div>
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="px-4 py-3 text-left">โปรเจกต์</th><th className="px-4 py-3 text-left">BL</th><th className="px-4 py-3 text-right">ยอด BL</th><th className="px-4 py-3 text-right">รับแล้ว</th><th className="px-4 py-3 text-right">ค้างรับ</th><th className="px-4 py-3 text-center">ครบกำหนด</th><th className="px-4 py-3 text-center">สถานะ</th><th className="px-4 py-3 text-center">แจ้งเตือน</th></tr></thead>
      <tbody className="divide-y">{visible.map((row) => <tr key={row.blNumber} className={row.status === "Paid" ? "opacity-50" : ""}><td className="px-4 py-3"><p className="font-medium">{row.projectName}</p><p className="text-xs text-muted-foreground">{row.clientName}</p></td><td className="px-4 py-3 font-mono text-xs">{row.blNumber}{row.source === "missing_bl" && <p className="font-sans text-amber-700">ไม่มีใน BL_Master</p>}</td><td className="px-4 py-3 text-right">฿{row.amountDue.toLocaleString()}</td><td className="px-4 py-3 text-right">฿{row.paidAmount.toLocaleString()}</td><td className="px-4 py-3 text-right font-semibold">฿{row.outstandingAmount.toLocaleString()}</td><td className="px-4 py-3 text-center text-xs">{row.dueDateISO || "ไม่ทราบ"}{row.daysOverdue !== null && row.daysOverdue > 0 && <p className="text-red-700">เกิน {row.daysOverdue} วัน</p>}</td><td className="px-4 py-3 text-center"><StatusBadge row={row} /></td><td className="px-4 py-3 text-center"><ReminderButton row={row} readiness={reminderReadiness} /></td></tr>)}</tbody>
    </table></div>
    <div className="border-t px-5 py-3 text-xs text-muted-foreground">การแจ้งทีมเป็นการเขียนสถานะเตือนเฉพาะ BL นี้ และต้องผ่านสิทธิ์ผู้ใช้</div>
  </div>;
}
