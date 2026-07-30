import { redirect } from "next/navigation";
import Link from "next/link";
import { getAccountingDashboard, updateAccountingCompliance, updateAccountingDocument } from "@/actions/accounting";
import { accountingDocumentIssues, complianceIssues } from "@/lib/accounting";
import { buildSystemReadiness } from "@/lib/readiness";
import { formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, CalendarClock, FileCheck2, FileWarning, ReceiptText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AccountingCompliance, AccountingDocument, AccountingRole } from "@/types";

function message(error: unknown) {
  return encodeURIComponent((error instanceof Error ? error.message : "บันทึกไม่สำเร็จ").slice(0, 300));
}

async function saveDocument(formData: FormData) {
  "use server";
  const key = encodeURIComponent(String(formData.get("accountingKey") || ""));
  try { await updateAccountingDocument(formData); }
  catch (error) { redirect(`/accounting?key=${key}&error=${message(error)}`); }
  redirect(`/accounting?key=${key}&saved=document`);
}

async function saveCompliance(formData: FormData) {
  "use server";
  const key = encodeURIComponent(String(formData.get("complianceKey") || ""));
  try { await updateAccountingCompliance(formData); }
  catch (error) { redirect(`/accounting?compliance=${key}&error=${message(error)}`); }
  redirect(`/accounting?compliance=${key}&saved=compliance`);
}

const field = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const label = "space-y-1 text-xs font-medium text-muted-foreground";
const fileTypes = "application/pdf,image/jpeg,image/png,image/webp";

function FileLink({ url, children }: { url: string; children: React.ReactNode }) {
  return url ? <Link className="block text-xs text-primary underline" href={url} target="_blank">{children}</Link> : null;
}

function StatusBadge({ value }: { value: string }) {
  const bad = value.includes("OVERDUE") || value.includes("FIX") || value === "NEEDS_REVIEW";
  const good = ["CLOSED", "VERIFIED", "PAID", "ACCEPTED_EXCEPTION", "READY_TO_SUBMIT"].includes(value);
  return <Badge variant={bad ? "destructive" : good ? "default" : "secondary"}>{value}</Badge>;
}

function Money({ name, value, title }: { name: string; value: number; title: string }) {
  return <label className={label}>{title}<input className={field} name={name} type="number" min="0" step="0.01" defaultValue={value} required /></label>;
}

function DocumentForm({ row, role, documentsReady }: { row: AccountingDocument; role: AccountingRole; documentsReady: boolean }) {
  const reviewStatuses = role === "accountant"
    ? ["NEW", "NEEDS_REVIEW", "READY_TO_SUBMIT", "SUBMITTED", "NEEDS_FIX", "CLOSED", "ACCEPTED_EXCEPTION"]
    : ["NEW", "NEEDS_REVIEW", "READY_TO_SUBMIT", "SUBMITTED", "NEEDS_FIX"];
  return <form action={saveDocument} className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
    <input type="hidden" name="accountingKey" value={row.accountingKey} />
    <label className={label}>งวดบัญชี<input className={field} name="accountingPeriod" pattern="\d{4}-\d{2}" defaultValue={row.accountingPeriod} required /></label>
    <label className={label}>วันที่รายการ<input className={field} name="transactionDate" type="date" defaultValue={row.transactionDate} required /></label>
    <label className={label}>{row.direction === "IN" ? "วันที่รับเงินจริง" : "วันที่จ่ายเงินจริง"}<input className={field} name="paymentDate" type="date" defaultValue={row.paymentDate} /></label>
    <label className={label}>วันที่เกิดภาษี<input className={field} name="taxPointDate" type="date" defaultValue={row.taxPointDate} /></label>
    <label className={label}>{row.direction === "IN" ? "ชื่อลูกค้า" : "ชื่อผู้ขาย"}<input className={field} name="counterpartyName" defaultValue={row.counterpartyName} /></label>
    <label className={label}>เลขผู้เสียภาษี<input className={field} name="taxId" inputMode="numeric" defaultValue={row.taxId} /></label>
    <label className={label}>สาขา<input className={field} name="branch" defaultValue={row.branch} placeholder="สำนักงานใหญ่ / 00000" /></label>
    <label className={label}>ประเภทคู่ค้า<select className={field} name="counterpartyType" defaultValue={row.counterpartyType}>{["UNKNOWN", "JURISTIC", "INDIVIDUAL", "GOVERNMENT", "FOREIGN"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>โปรเจกต์<input className={field} name="project" defaultValue={row.project} /></label>
    <label className={label}>รายละเอียด<input className={field} name="description" defaultValue={row.description} /></label>
    <Money name="taxBase" value={row.taxBase} title="ฐานก่อน VAT" />
    <Money name="vatAmount" value={row.vatAmount} title="VAT" />
    <Money name="grossAmount" value={row.grossAmount} title="ยอดรวม Gross" />
    <Money name="whtAmount" value={row.whtAmount} title="ยอด WHT" />
    <Money name="netCash" value={row.netCash} title="ยอดรับ/จ่ายสุทธิ" />
    <label className={label}>แบบ WHT (บัญชียืนยัน)<select className={field} name="whtForm" defaultValue={row.whtForm}>{["REVIEW", "NONE", "PND1", "PND3", "PND53", "PND54"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>อัตรา WHT (%)<input className={field} name="whtRate" type="number" min="0" max="100" step="0.01" defaultValue={row.whtRate ?? ""} /></label>
    <label className={label}>การทำใบหัก<select className={field} name="whtAction" defaultValue={row.whtAction}>{["REVIEW", "RECEIVE", "ISSUE", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>สถานะใบหัก<select className={field} name="whtStatus" defaultValue={row.whtStatus}>{["REVIEW", "PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>เลขใบหัก<input className={field} name="whtCertificateNo" defaultValue={row.whtCertificateNo} /></label>
    <label className={label}>วันที่ใบหัก<input className={field} name="whtCertificateDate" type="date" defaultValue={row.whtCertificateDate} /></label>
    <label className={label}>ไฟล์ใบหัก<input className={field} type="file" name="whtCertificate" accept={fileTypes} disabled={!documentsReady} /><FileLink url={row.whtCertificateUrl}>เปิดไฟล์ใบหักเดิม</FileLink></label>
    <label className={label}>ประเภทเอกสารภาษี<select className={field} name="taxDocumentType" defaultValue={row.taxDocumentType}>{["NONE", "RECEIPT_TAX_INVOICE", "TAX_INVOICE", "RECEIPT", "INVOICE", "OTHER"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>การทำเอกสารภาษี<select className={field} name="taxDocumentAction" defaultValue={row.taxDocumentAction}>{["ISSUE", "RECEIVE", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>สถานะเอกสารภาษี<select className={field} name="taxDocumentStatus" defaultValue={row.taxDocumentStatus}>{["PENDING", "REQUESTED", "ISSUED", "SENT", "RECEIVED", "VERIFIED", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>เลขเอกสารภาษี<input className={field} name="taxDocumentNo" defaultValue={row.taxDocumentNo} /></label>
    <label className={label}>วันที่เอกสารภาษี<input className={field} name="taxDocumentDate" type="date" defaultValue={row.taxDocumentDate} /></label>
    <label className={label}>ไฟล์ใบเสร็จ/ใบกำกับ<input className={field} type="file" name="taxDocument" accept={fileTypes} disabled={!documentsReady} /><FileLink url={row.taxDocumentUrl}>เปิดเอกสารเดิม</FileLink></label>
    <label className={label}>หลักฐานรับ/จ่าย<input className={field} type="file" name="paymentProof" accept={fileTypes} disabled={!documentsReady} /><FileLink url={row.paymentProofUrl}>เปิดหลักฐานเดิม</FileLink></label>
    <label className={label}>สิทธิภาษีซื้อ<select className={field} name="vatCreditEligible" defaultValue={row.vatCreditEligible}>{["REVIEW", "YES", "NO", "NOT_APPLICABLE"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="magicIdentityVerified" defaultChecked={row.magicIdentityVerified} /> ตรวจชื่อ/Tax ID/สำนักงานใหญ่ MAGIC แล้ว</label>
    <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="foreignTaxReview" defaultChecked={row.foreignTaxReview} /> รายการต่างประเทศยังรอตรวจ</label>
    <label className={label}>ผู้รับผิดชอบ<input className={field} name="responsibleEmail" type="email" defaultValue={row.responsibleEmail} /></label>
    <label className={label}>วันตัดรอบภายใน<input className={field} name="internalCutoff" type="date" defaultValue={row.internalCutoff} required /></label>
    <label className={label}>ส่งบัญชีเมื่อ<input className={field} name="submittedAt" type="datetime-local" defaultValue={row.submittedAt.slice(0, 16)} /></label>
    <label className={label}>สถานะตรวจ<select className={field} name="reviewStatus" defaultValue={row.reviewStatus}>{reviewStatuses.map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={`${label} sm:col-span-2`}>หมายเหตุ / เหตุผลข้อยกเว้น<textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" name="notes" defaultValue={row.notes} /></label>
    <div className="flex items-end"><Button className="w-full" type="submit">บันทึกทะเบียนเอกสาร</Button></div>
  </form>;
}

function ComplianceForm({ row, documentsReady }: { row: AccountingCompliance; documentsReady: boolean }) {
  return <form action={saveCompliance} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <input type="hidden" name="complianceKey" value={row.complianceKey} />
    <label className={label}>งวด<input className={field} name="period" value={row.period} readOnly /></label>
    <label className={label}>รายการ<input className={field} name="obligation" value={row.obligation} readOnly /></label>
    <label className={label}>ต้องทำหรือไม่<select className={field} name="applicability" defaultValue={row.applicability}>{["REVIEW", "REQUIRED", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={label}>วันภายใน<input className={field} name="internalDueDate" type="date" defaultValue={row.internalDueDate} required /></label>
    <label className={label}>วันครบกำหนดกฎหมาย<input className={field} name="legalDueDate" type="date" defaultValue={row.legalDueDate} required /></label>
    <label className={label}>URL แหล่งทางการ<input className={field} name="dueSourceUrl" type="url" defaultValue={row.dueSourceUrl} required /></label>
    <label className={label}>ผู้รับผิดชอบ<input className={field} name="responsibleEmail" type="email" defaultValue={row.responsibleEmail} /></label>
    <label className={label}>ส่งสำนักงานบัญชีเมื่อ<input className={field} name="submittedAt" type="datetime-local" defaultValue={row.submittedAt.slice(0, 16)} /></label>
    <label className={label}>ยื่นเมื่อ<input className={field} name="filedAt" type="datetime-local" defaultValue={row.filedAt.slice(0, 16)} /></label>
    <label className={label}>ชำระเมื่อ<input className={field} name="paidAt" type="datetime-local" defaultValue={row.paidAt.slice(0, 16)} /></label>
    <label className={label}>หลักฐาน<input className={field} type="file" name="evidence" accept={fileTypes} disabled={!documentsReady} /><input type="hidden" name="evidenceUrl" value={row.evidenceUrl} /><FileLink url={row.evidenceUrl}>เปิดหลักฐานเดิม</FileLink></label>
    <label className={label}>สถานะ<select className={field} name="status" defaultValue={row.status}>{["NOT_STARTED", "PREPARING", "HANDED_OFF", "FILED", "PAID", "VERIFIED", "OVERDUE", "NOT_REQUIRED"].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label className={`${label} sm:col-span-2`}>หมายเหตุ<textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" name="notes" defaultValue={row.notes} /></label>
    <div className="flex items-end"><Button className="w-full" type="submit">บันทึก Compliance</Button></div>
  </form>;
}

export default async function AccountingPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; key?: string; compliance?: string; page?: string }> }) {
  const params = await searchParams;
  let data;
  try { data = await getAccountingDashboard(); }
  catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (text.startsWith("Forbidden")) redirect("/executive");
    return <Card><CardHeader><CardTitle>Accounting Control ยังเริ่มไม่ได้</CardTitle></CardHeader><CardContent className="space-y-2 text-sm"><p>ต้องสร้างแท็บทะเบียนกลางก่อน โดยรัน <code>npm run migrate:accounting</code> เพื่อตรวจแบบ dry-run แล้วจึงรันคำสั่ง apply ตามคู่มือ</p><p className="text-muted-foreground">รายละเอียด: {text}</p></CardContent></Card>;
  }
  const documentReadiness = buildSystemReadiness().accountingDocuments;
  const documentsReady = documentReadiness.status === "READY";
  const cards: Array<[string, string | number, LucideIcon]> = [
    ["เอกสารขาด", data.summary.missingDocuments, FileWarning], ["ใบหักค้าง", data.summary.pendingWhtCertificates, ReceiptText],
    ["พร้อมส่งบัญชี", data.summary.readyToSubmit, FileCheck2], ["เกินวันตัดรอบ", data.summary.overdueDocuments, AlertTriangle],
    ["ภาษีใกล้/เกินกำหนด", `${data.summary.complianceDueSoon}/${data.summary.overdueCompliance}`, CalendarClock],
  ];
  const sorted = [...data.documents].sort((a, b) => accountingDocumentIssues(b).length - accountingDocumentIssues(a).length || b.transactionDate.localeCompare(a.transactionDate));
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(pageCount, Math.max(1, Number(params.page) || 1));
  const selectedDocument = params.key ? sorted.find((row) => row.accountingKey === params.key) : undefined;
  const visibleDocuments = selectedDocument ? [selectedDocument] : sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  return <div className="min-w-0 space-y-8">
    <div><h1 className="text-3xl font-bold tracking-tight">MAGIC Accounting Control</h1><p className="mt-1 text-muted-foreground">ทะเบียนเอกสารรับ–จ่าย เชื่อม FlowAccount/สำนักงานบัญชี · Google Sheet ยังเป็นข้อมูล Final</p></div>
    {params.error && <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{decodeURIComponent(params.error)}</div>}
    {params.saved && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700">บันทึกแล้ว</div>}
    {!documentsReady && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">อัปโหลดไฟล์ยังปิดอยู่: {documentReadiness.missing.join(", ")} แต่ยังแก้ข้อมูลทะเบียนได้</div>}
    {!data.canEdit && <div className="rounded-lg border border-blue-500/40 bg-blue-500/10 p-3 text-sm text-blue-800">โหมด Preview: ยังไม่มีแท็บทะเบียนกลาง ระบบอ่าน Expenses/BL ให้ตรวจได้แต่ไม่แสดงฟอร์มบันทึก รัน migration แบบ apply หลังตรวจ dry-run และได้รับอนุมัติแล้วเท่านั้น</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([title, value, Icon]) => <Card key={title}><CardContent className="flex items-center gap-3 p-4"><Icon className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">{title}</p><p className="text-xl font-bold">{value}</p></div></CardContent></Card>)}</div>
    <Card><CardContent className="p-4 text-sm"><strong>กติกาสำคัญ:</strong> Gross = Base + VAT, Net = Gross − WHT; ระบบไม่เดาอัตรา WHT; ใบเสร็จและใบหักทำคู่ขนาน; VAT ซื้อใช้ได้เมื่อเอกสาร VERIFIED และตรวจข้อมูล MAGIC แล้วเท่านั้น; ปิดงวด/ยอมรับข้อยกเว้นได้เฉพาะสำนักงานบัญชี</CardContent></Card>
    <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-2xl font-semibold">ทะเบียนเอกสารกลาง</h2><p className="text-sm text-muted-foreground">{sorted.length} รายการ · IN = เงินรับ, OUT = เงินจ่าย · เก็บไฟล์อย่างน้อย 5 ปี</p></div>{selectedDocument && <Link className="text-sm text-primary underline" href="/accounting">กลับรายการทั้งหมด</Link>}</div>
      {visibleDocuments.map((row) => { const issues = accountingDocumentIssues(row); const selected = params.key === row.accountingKey; return <details key={row.accountingKey} open={selected} className="rounded-lg border bg-card p-4"><summary className="cursor-pointer list-none"><div className="flex flex-wrap items-center gap-3"><Badge variant="outline">{row.direction}</Badge><StatusBadge value={row.reviewStatus} /><strong>{row.accountingKey}</strong><span>{row.transactionDate || "ยังไม่มีวันที่"}</span><span>{row.counterpartyName || row.description || "ยังไม่ระบุคู่ค้า"}</span><span className="ml-auto">฿{formatCurrency(row.grossAmount)}</span>{issues.length > 0 && <Badge variant="destructive">พบ {issues.length} จุด</Badge>}{data.canEdit && <Link className="text-sm text-primary underline" href={`/accounting?key=${encodeURIComponent(row.accountingKey)}`}>แก้ไข</Link>}</div>{issues.length > 0 && <p className="mt-2 text-xs text-destructive">{issues.map((item) => item.message).join(" · ")}</p>}</summary>{selected && data.canEdit && <DocumentForm row={row} role={data.role} documentsReady={documentsReady} />}</details>; })}
      {!selectedDocument && pageCount > 1 && <nav className="flex flex-wrap gap-2" aria-label="หน้าทะเบียน">{Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => <Link key={page} className={`rounded border px-3 py-1 text-sm ${page === currentPage ? "bg-primary text-primary-foreground" : "bg-background"}`} href={`/accounting?page=${page}`}>{page}</Link>)}</nav>}
    </section>
    <section className="space-y-3"><div><h2 className="text-2xl font-semibold">กำหนดส่งเอกสารและภาษี</h2><p className="text-sm text-muted-foreground">วันที่ 3 ทำการเป็นกำหนดภายใน; วันกฎหมายต้องให้สำนักงานบัญชียืนยันจากแหล่งทางการทุกเดือน</p></div>
      {data.compliance.map((row) => { const issues = complianceIssues(row); const selected = params.compliance === row.complianceKey; return <Card key={row.complianceKey}><CardHeader className="flex flex-row items-center justify-between"><div><CardTitle>{row.period} · {row.obligation}</CardTitle>{issues.length > 0 && <p className="mt-1 text-xs text-destructive">{issues.map((item) => item.message).join(" · ")}</p>}</div><div className="flex items-center gap-2"><StatusBadge value={row.status} />{data.canEdit && <Link className="text-sm text-primary underline" href={`/accounting?compliance=${encodeURIComponent(row.complianceKey)}`}>แก้ไข</Link>}</div></CardHeader>{selected && data.canEdit && <CardContent><ComplianceForm row={row} documentsReady={documentsReady} /></CardContent>}</Card>; })}
    </section>
  </div>;
}
